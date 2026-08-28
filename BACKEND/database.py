# database.py
import contextlib
import logging
import queue
import threading
from datetime import datetime, date
from typing import Any, Optional, Set

import bcrypt
import pymysql
import pymysql.cursors

from config import settings

logger = logging.getLogger("nlf.database")


class BcryptPwdContext:
    def hash(self, password: str) -> str:
        pw_bytes = str(password).encode('utf-8')[:72]
        salt = bcrypt.gensalt(rounds=12)
        hashed = bcrypt.hashpw(pw_bytes, salt)
        return hashed.decode('utf-8')

    def verify(self, password: str, hashed_password: str) -> bool:
        if not password or not hashed_password:
            return False
        try:
            pw_bytes = str(password).encode('utf-8')[:72]
            hashed_bytes = str(hashed_password).encode('utf-8')
            return bcrypt.checkpw(pw_bytes, hashed_bytes)
        except Exception as e:
            logger.warning(f"Password verification error: {e}")
            return False


pwd_context = BcryptPwdContext()


def serialize_row(row: Any, bool_keys: Optional[Set[str]] = None) -> Any:
    """Recursively serializes MySQL rows into JSON-safe dictionaries."""
    if row is None:
        return None
    if isinstance(row, list):
        return [serialize_row(r, bool_keys) for r in row]
    if isinstance(row, dict):
        cleaned = {}
        for key, val in row.items():
            if key in ("id", "member_id") and val is not None:
                cleaned[key] = str(val)
            elif bool_keys and key in bool_keys and val is not None:
                cleaned[key] = bool(val)
            elif isinstance(val, (datetime, date)):
                cleaned[key] = val.isoformat()
            elif isinstance(val, (bytes, bytearray)):
                cleaned[key] = val.decode('utf-8', errors='ignore')
            elif isinstance(val, dict) or isinstance(val, list):
                cleaned[key] = serialize_row(val, bool_keys)
            else:
                cleaned[key] = val
        return cleaned
    return row


_pool: "queue.Queue[pymysql.connections.Connection]" = queue.Queue(maxsize=settings.MYSQL_POOL_SIZE)
_pool_lock = threading.Lock()
_connections_created = 0


def _create_connection() -> pymysql.connections.Connection:
    kwargs = dict(
        host=settings.MYSQL_HOST,
        port=settings.MYSQL_PORT,
        user=settings.MYSQL_USER,
        password=settings.MYSQL_PASSWORD,
        database=settings.MYSQL_DB,
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=True,
        connect_timeout=settings.MYSQL_CONNECT_TIMEOUT,
        charset="utf8mb4",
    )
    if settings.MYSQL_SSL:
        kwargs["ssl"] = {"ssl": {}}
    return pymysql.connect(**kwargs)


@contextlib.contextmanager
def get_conn():
    """Borrows a pooled MySQL connection with autocommit on, verifying liveness."""
    global _connections_created
    conn: Optional[pymysql.connections.Connection] = None
    try:
        conn = _pool.get_nowait()
        try:
            conn.ping(reconnect=True)
        except Exception:
            try:
                conn.close()
            except Exception:
                pass
            conn = _create_connection()
    except queue.Empty:
        with _pool_lock:
            _connections_created += 1
        conn = _create_connection()

    try:
        yield conn
    finally:
        if conn and conn.open:
            try:
                _pool.put_nowait(conn)
            except queue.Full:
                try:
                    conn.close()
                except Exception:
                    pass


@contextlib.contextmanager
def transaction():
    """Borrows a pooled connection with autocommit disabled, committing on success and rolling back on error."""
    with get_conn() as conn:
        conn.autocommit(False)
        try:
            yield conn
            conn.commit()
        except Exception:
            conn.rollback()
            raise
        finally:
            conn.autocommit(True)


def check_db_health() -> bool:
    """Verifies active connectivity to MySQL."""
    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT 1 AS alive")
                row = cur.fetchone()
                return bool(row and row.get("alive") == 1)
    except Exception as e:
        logger.error(f"Database health check failed: {e}")
        return False


_SCHEMA_STATEMENTS = [
    """
    CREATE TABLE IF NOT EXISTS admins (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """,
    """
    CREATE TABLE IF NOT EXISTS members (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        preferred_name VARCHAR(255) NULL,
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        contact VARCHAR(20) NOT NULL UNIQUE,
        phone_2 VARCHAR(20) NULL,
        whatsapp VARCHAR(20) NULL,
        dob DATE NOT NULL,
        gender VARCHAR(20) NOT NULL,
        occupation VARCHAR(255) NULL,
        address TEXT NOT NULL,
        address_door_no VARCHAR(50) NULL,
        address_house_no VARCHAR(50) NULL,
        address_flat_name VARCHAR(100) NULL,
        address_street_1 VARCHAR(255) NULL,
        address_street_2 VARCHAR(255) NULL,
        address_area_1 VARCHAR(255) NULL,
        address_area_2 VARCHAR(255) NULL,
        address_pin VARCHAR(20) NULL,
        emergency_name VARCHAR(255) NULL,
        emergency_phone VARCHAR(20) NULL,
        family_worship_willing VARCHAR(50) NULL,
        is_married BOOLEAN NOT NULL DEFAULT FALSE,
        created_at DATETIME NOT NULL,
        spiritual_accepted_jesus BOOLEAN NOT NULL DEFAULT FALSE,
        spiritual_salvation_year INT NULL,
        spiritual_salvation_place VARCHAR(255) NULL,
        spiritual_testimony TEXT NULL,
        spiritual_baptized BOOLEAN NOT NULL DEFAULT FALSE,
        spiritual_baptism_date DATE NULL,
        spiritual_baptism_church VARCHAR(255) NULL,
        spiritual_baptism_pastor VARCHAR(255) NULL,
        spiritual_previous_church VARCHAR(255) NULL,
        spiritual_faith_journey TEXT NULL,
        ministry_gifts_talents TEXT NULL,
        ministry_worship_team BOOLEAN NOT NULL DEFAULT FALSE,
        ministry_youth_ministry BOOLEAN NOT NULL DEFAULT FALSE,
        ministry_outreach_programs BOOLEAN NOT NULL DEFAULT FALSE,
        ministry_hospitality_service BOOLEAN NOT NULL DEFAULT FALSE,
        ministry_childrens_ministry BOOLEAN NOT NULL DEFAULT FALSE,
        ministry_preaching_teaching BOOLEAN NOT NULL DEFAULT FALSE,
        ministry_leadership_contact BOOLEAN NOT NULL DEFAULT FALSE,
        comm_receive_announcements BOOLEAN NOT NULL DEFAULT FALSE,
        comm_contact_sms BOOLEAN NOT NULL DEFAULT FALSE,
        comm_event_reminders BOOLEAN NOT NULL DEFAULT FALSE,
        comm_preferred_channel VARCHAR(50) NULL,
        commit_agree_guidelines BOOLEAN NOT NULL DEFAULT FALSE,
        commit_reviewed_values BOOLEAN NOT NULL DEFAULT FALSE,
        commit_code_conduct BOOLEAN NOT NULL DEFAULT FALSE,
        commit_speak_leaders BOOLEAN NOT NULL DEFAULT FALSE,
        commit_ready_active BOOLEAN NOT NULL DEFAULT FALSE,
        INDEX idx_members_created_at (created_at),
        INDEX idx_members_dob (dob)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """,
    """
    CREATE TABLE IF NOT EXISTS member_spouse (
        member_id INT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        dob DATE NOT NULL,
        anniversary DATE NOT NULL,
        profession VARCHAR(255) NOT NULL,
        profession_other VARCHAR(255) NULL,
        wedding_date DATE NULL,
        accepted_jesus BOOLEAN NOT NULL DEFAULT FALSE,
        salvation_year INT NULL,
        salvation_place VARCHAR(255) NULL,
        testimony TEXT NULL,
        baptized BOOLEAN NOT NULL DEFAULT FALSE,
        baptism_date DATE NULL,
        baptism_church VARCHAR(255) NULL,
        baptism_pastor VARCHAR(255) NULL,
        INDEX idx_spouse_dob (dob),
        CONSTRAINT fk_spouse_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """,
    """
    CREATE TABLE IF NOT EXISTS member_children (
        id INT AUTO_INCREMENT PRIMARY KEY,
        member_id INT NOT NULL,
        name VARCHAR(255) NOT NULL,
        dob DATE NOT NULL,
        gender VARCHAR(20) NOT NULL,
        status VARCHAR(20) NULL,
        school_name VARCHAR(255) NULL,
        school_class VARCHAR(50) NULL,
        college_name VARCHAR(255) NULL,
        college_course VARCHAR(255) NULL,
        college_year VARCHAR(50) NULL,
        company_name VARCHAR(255) NULL,
        accepted_jesus BOOLEAN NOT NULL DEFAULT FALSE,
        salvation_year INT NULL,
        salvation_place VARCHAR(255) NULL,
        testimony TEXT NULL,
        baptized BOOLEAN NOT NULL DEFAULT FALSE,
        baptism_date DATE NULL,
        baptism_church VARCHAR(255) NULL,
        baptism_pastor VARCHAR(255) NULL,
        INDEX idx_children_member (member_id),
        INDEX idx_children_dob (dob),
        CONSTRAINT fk_child_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """,
    """
    CREATE TABLE IF NOT EXISTS fellowship_rsvps (
        id INT AUTO_INCREMENT PRIMARY KEY,
        member_id INT NOT NULL UNIQUE,
        person BOOLEAN NOT NULL DEFAULT FALSE,
        spouse BOOLEAN NOT NULL DEFAULT FALSE,
        child_1 BOOLEAN NOT NULL DEFAULT FALSE,
        child_2 BOOLEAN NOT NULL DEFAULT FALSE,
        child_3 BOOLEAN NOT NULL DEFAULT FALSE,
        guest_1 BOOLEAN NOT NULL DEFAULT FALSE,
        guest_2 BOOLEAN NOT NULL DEFAULT FALSE,
        guest_3 BOOLEAN NOT NULL DEFAULT FALSE,
        guest_4 BOOLEAN NOT NULL DEFAULT FALSE,
        guest_family_count INT NOT NULL DEFAULT 0,
        rsvp_date DATETIME NULL,
        CONSTRAINT fk_rsvp_member FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """,
    """
    CREATE TABLE IF NOT EXISTS calendar_events (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        description TEXT NULL,
        event_type VARCHAR(50) NOT NULL,
        event_date DATE NOT NULL,
        worship_leader VARCHAR(255) NULL,
        preacher VARCHAR(255) NULL,
        guest_preacher VARCHAR(255) NULL,
        guest_testimony TEXT NULL,
        communion BOOLEAN NOT NULL DEFAULT FALSE,
        created_at DATETIME NULL,
        INDEX idx_events_date (event_date),
        INDEX idx_events_type_date (event_type, event_date)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """,
    """
    CREATE TABLE IF NOT EXISTS prayer_requests (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        contact VARCHAR(20) NULL,
        email VARCHAR(255) NULL,
        category VARCHAR(50) NOT NULL DEFAULT 'general',
        request_text TEXT NOT NULL,
        is_confidential BOOLEAN NOT NULL DEFAULT TRUE,
        submitted_at DATETIME NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'active',
        INDEX idx_prayer_submitted (submitted_at),
        INDEX idx_prayer_status (status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """,
    """
    CREATE TABLE IF NOT EXISTS otp_verifications (
        email VARCHAR(255) PRIMARY KEY,
        otp_hash VARCHAR(255) NOT NULL,
        expires_at DATETIME NULL,
        attempts INT NOT NULL DEFAULT 0,
        verified BOOLEAN NOT NULL DEFAULT FALSE,
        created_at DATETIME NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    """,
]


def init_db():
    """
    Initializes database tables and seeds default administrator if missing.
    """
    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                for statement in _SCHEMA_STATEMENTS:
                    cur.execute(statement)
        logger.info("Database tables ensured successfully.")
    except Exception as e:
        logger.warning(f"Table creation check warning: {e}")

    # Seed default admin if none exists
    try:
        with get_conn() as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT COUNT(*) AS c FROM admins")
                count = cur.fetchone()["c"]
                if count == 0:
                    default_pw = pwd_context.hash(settings.DEFAULT_ADMIN_PASSWORD)
                    cur.execute(
                        "INSERT INTO admins (name, email, password_hash) VALUES (%s, %s, %s)",
                        (settings.DEFAULT_ADMIN_NAME, settings.DEFAULT_ADMIN_EMAIL, default_pw),
                    )
                    logger.info(f"Default admin seeded: {settings.DEFAULT_ADMIN_EMAIL}")
    except Exception as e:
        logger.error(f"Error seeding default admin: {e}")


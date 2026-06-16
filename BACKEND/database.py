# Import Necessary Libraries
import pymysql
from pymysql.cursors import DictCursor
import bcrypt
from contextlib import contextmanager
from config import settings

class BcryptPwdContext:
    def hash(self, password: str) -> str:
        pw_bytes = password.encode('utf-8')
        salt = bcrypt.gensalt()
        hashed = bcrypt.hashpw(pw_bytes, salt)
        return hashed.decode('utf-8')

    def verify(self, password: str, hashed_password: str) -> bool:
        try:
            pw_bytes = password.encode('utf-8')
            hashed_bytes = hashed_password.encode('utf-8')
            return bcrypt.checkpw(pw_bytes, hashed_bytes)
        except Exception:
            return False

pwd_context = BcryptPwdContext()

# Get Database Connection
def get_db_connection(include_db=True):
    return pymysql.connect(
        host=settings.DB_HOST,
        user=settings.DB_USER,
        password=settings.DB_PASSWORD,
        database=settings.DB_NAME if include_db else None,
        port=settings.DB_PORT,
        cursorclass=DictCursor,
        autocommit=False
    )

@contextmanager
def get_db():
    conn = get_db_connection()
    try:
        yield conn
        conn.commit()
    except Exception as e:
        conn.rollback()
        raise e
    finally:
        conn.close()

def init_db():
    # First, connect without specifying a DB to create the database if it doesn't exist
    conn = get_db_connection(include_db=False)
    try:
        with conn.cursor() as cursor:
            cursor.execute(f"CREATE DATABASE IF NOT EXISTS {settings.DB_NAME}")
        conn.commit()
    finally:
        conn.close()

    # Now connect with the DB to create tables
    with get_db() as conn:
        with conn.cursor() as cursor:
            # 1. Members Table (Expanded)
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS members (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    name VARCHAR(255) NOT NULL,
                    preferred_name VARCHAR(255),
                    email VARCHAR(255) NOT NULL UNIQUE,
                    password_hash VARCHAR(255) NOT NULL,
                    contact VARCHAR(20) NOT NULL,
                    phone_2 VARCHAR(20),
                    whatsapp VARCHAR(20),
                    dob DATE NOT NULL,
                    gender VARCHAR(20) NOT NULL,
                    occupation VARCHAR(255),
                    address TEXT NOT NULL,
                    address_door_no VARCHAR(50),
                    address_house_no VARCHAR(50),
                    address_flat_name VARCHAR(100),
                    address_street_1 VARCHAR(255),
                    address_street_2 VARCHAR(255),
                    address_area_1 VARCHAR(255),
                    address_area_2 VARCHAR(255),
                    address_pin VARCHAR(10),
                    emergency_name VARCHAR(255),
                    emergency_phone VARCHAR(20),
                    family_worship_willing TEXT,
                    is_married BOOLEAN DEFAULT FALSE,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB;
            """)

            # 1.5 Admins Table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS admins (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    name VARCHAR(255) NOT NULL,
                    email VARCHAR(255) NOT NULL UNIQUE,
                    password_hash VARCHAR(255) NOT NULL,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB;
            """)

            # Insert default admin if not exists
            cursor.execute("SELECT id FROM admins LIMIT 1")
            if not cursor.fetchone():
                default_pw = pwd_context.hash("admin123")
                cursor.execute(
                    "INSERT INTO admins (name, email, password_hash) VALUES (%s, %s, %s)",
                    ("Super Admin", "admin@nlf.com", default_pw)
                )

            # 2. Spouses Table (Expanded)
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS spouses (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    member_id INT UNIQUE NOT NULL,
                    name VARCHAR(255) NOT NULL,
                    dob DATE NOT NULL,
                    anniversary DATE NOT NULL,
                    profession VARCHAR(100) NOT NULL,
                    profession_other VARCHAR(255),
                    wedding_date DATE,
                    accepted_jesus BOOLEAN DEFAULT FALSE,
                    salvation_year INT,
                    salvation_place VARCHAR(255),
                    testimony TEXT,
                    baptized BOOLEAN DEFAULT FALSE,
                    baptism_date DATE,
                    baptism_church VARCHAR(255),
                    baptism_pastor VARCHAR(255),
                    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
                ) ENGINE=InnoDB;
            """)

            # 3. Children Table (Expanded)
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS children (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    member_id INT NOT NULL,
                    name VARCHAR(255) NOT NULL,
                    dob DATE NOT NULL,
                    gender VARCHAR(20) NOT NULL,
                    status VARCHAR(50),
                    school_name VARCHAR(255),
                    school_class VARCHAR(50),
                    college_name VARCHAR(255),
                    college_course VARCHAR(255),
                    college_year VARCHAR(50),
                    company_name VARCHAR(255),
                    accepted_jesus BOOLEAN DEFAULT FALSE,
                    salvation_year INT,
                    salvation_place VARCHAR(255),
                    testimony TEXT,
                    baptized BOOLEAN DEFAULT FALSE,
                    baptism_date DATE,
                    baptism_church VARCHAR(255),
                    baptism_pastor VARCHAR(255),
                    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
                ) ENGINE=InnoDB;
            """)

            # 4. Spiritual Details Table (Expanded)
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS spiritual_details (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    member_id INT UNIQUE NOT NULL,
                    accepted_jesus BOOLEAN DEFAULT FALSE,
                    salvation_year INT,
                    salvation_place VARCHAR(255),
                    testimony TEXT,
                    baptized BOOLEAN DEFAULT FALSE,
                    baptism_date DATE,
                    baptism_church VARCHAR(255),
                    baptism_pastor VARCHAR(255),
                    previous_church VARCHAR(255),
                    faith_journey TEXT,
                    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
                ) ENGINE=InnoDB;
            """)

            # 5. Ministry Interests Table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS ministry_interests (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    member_id INT UNIQUE NOT NULL,
                    gifts_talents TEXT,
                    worship_team BOOLEAN DEFAULT FALSE,
                    youth_ministry BOOLEAN DEFAULT FALSE,
                    outreach_programs BOOLEAN DEFAULT FALSE,
                    hospitality_service BOOLEAN DEFAULT FALSE,
                    childrens_ministry BOOLEAN DEFAULT FALSE,
                    preaching_teaching BOOLEAN DEFAULT FALSE,
                    leadership_contact BOOLEAN DEFAULT FALSE,
                    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
                ) ENGINE=InnoDB;
            """)

            # 6. Communication Preferences Table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS communication_preferences (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    member_id INT UNIQUE NOT NULL,
                    receive_announcements BOOLEAN DEFAULT FALSE,
                    contact_sms BOOLEAN DEFAULT FALSE,
                    event_reminders BOOLEAN DEFAULT FALSE,
                    preferred_channel VARCHAR(50),
                    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
                ) ENGINE=InnoDB;
            """)

            # 7. Membership Commitments Table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS membership_commitments (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    member_id INT UNIQUE NOT NULL,
                    agree_guidelines BOOLEAN DEFAULT FALSE,
                    reviewed_values BOOLEAN DEFAULT FALSE,
                    code_conduct BOOLEAN DEFAULT FALSE,
                    speak_leaders BOOLEAN DEFAULT FALSE,
                    ready_active BOOLEAN DEFAULT FALSE,
                    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
                ) ENGINE=InnoDB;
            """)

            # 8. Fellowship RSVPs Table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS fellowship_rsvps (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    member_id INT UNIQUE NOT NULL,
                    person BOOLEAN DEFAULT FALSE,
                    spouse BOOLEAN DEFAULT FALSE,
                    child_1 BOOLEAN DEFAULT FALSE,
                    child_2 BOOLEAN DEFAULT FALSE,
                    child_3 BOOLEAN DEFAULT FALSE,
                    guest_1 BOOLEAN DEFAULT FALSE,
                    guest_2 BOOLEAN DEFAULT FALSE,
                    guest_3 BOOLEAN DEFAULT FALSE,
                    guest_4 BOOLEAN DEFAULT FALSE,
                    guest_family_count INT DEFAULT 0,
                    rsvp_date DATE,
                    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
                ) ENGINE=InnoDB;
            """)

            # 9. Calendar Events Table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS calendar_events (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    title VARCHAR(255) NOT NULL,
                    description TEXT,
                    event_type VARCHAR(50) NOT NULL, -- 'preaching_schedule' or 'event_schedule'
                    event_date DATE NOT NULL,
                    worship_leader VARCHAR(255),
                    preacher VARCHAR(255),
                    guest_preacher VARCHAR(255),
                    guest_testimony VARCHAR(255),
                    communion BOOLEAN DEFAULT FALSE,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB;
            """)

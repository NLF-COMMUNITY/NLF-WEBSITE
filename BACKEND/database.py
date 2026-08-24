# database.py
import logging
from pymongo import MongoClient
import bcrypt
from config import settings

logger = logging.getLogger("nlf.database")

class BcryptPwdContext:
    def hash(self, password: str) -> str:
        # Truncate to 72 bytes if necessary to prevent bcrypt overflow errors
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

# Singleton MongoClient instance with connection pooling and timeouts
_client = None

def get_client() -> MongoClient:
    global _client
    if _client is None:
        _client = MongoClient(
            settings.MONGO_URI,
            maxPoolSize=settings.MONGO_MAX_POOL_SIZE,
            minPoolSize=settings.MONGO_MIN_POOL_SIZE,
            serverSelectionTimeoutMS=settings.MONGO_TIMEOUT_MS,
            retryWrites=True
        )
    return _client

def get_db():
    client = get_client()
    return client[settings.DB_NAME]

def check_db_health() -> bool:
    """Verifies active connectivity to MongoDB."""
    try:
        client = get_client()
        client.admin.command('ping')
        return True
    except Exception as e:
        logger.error(f"Database health check failed: {e}")
        return False

def init_db():
    """
    Initializes database indexes and seeds default administrator if missing.
    """
    db = get_db()
    
    try:
        # Create indexes for optimal querying and uniqueness
        db.members.create_index("email", unique=True)
        db.members.create_index("contact", unique=True)
        db.members.create_index("created_at")
        db.admins.create_index("email", unique=True)
        db.fellowship_rsvps.create_index("member_id", unique=True)
        db.calendar_events.create_index("event_date")
        db.prayer_requests.create_index("submitted_at")
        db.otp_verifications.create_index("email", unique=True)
        db.otp_verifications.create_index("expires_at", expireAfterSeconds=0)
        logger.info("Database indexes ensured successfully.")
    except Exception as e:
        logger.warning(f"Index creation warning (may already exist): {e}")

    # Seed default admin if none exists
    try:
        if db.admins.count_documents({}) == 0:
            default_pw = pwd_context.hash(settings.DEFAULT_ADMIN_PASSWORD)
            db.admins.insert_one({
                "name": settings.DEFAULT_ADMIN_NAME,
                "email": settings.DEFAULT_ADMIN_EMAIL,
                "password_hash": default_pw
            })
            logger.info(f"Default admin seeded: {settings.DEFAULT_ADMIN_EMAIL}")
    except Exception as e:
        logger.error(f"Error seeding default admin: {e}")

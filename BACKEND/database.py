# database.py
import logging
import re
from datetime import datetime, date
from typing import Any
from urllib.parse import quote_plus, unquote

from pymongo import MongoClient
from bson import ObjectId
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

def serialize_bson_doc(doc: Any) -> Any:
    """Recursively converts BSON / MongoDB document fields (ObjectId, datetime, date) to JSON-serializable types."""
    if doc is None:
        return None
    if isinstance(doc, dict):
        cleaned = {}
        for key, val in doc.items():
            if key == "_id" or key == "id":
                cleaned[key] = str(val)
            else:
                cleaned[key] = serialize_bson_doc(val)
        if "_id" in cleaned and "id" not in cleaned:
            cleaned["id"] = cleaned["_id"]
        return cleaned
    elif isinstance(doc, list):
        return [serialize_bson_doc(item) for item in doc]
    elif isinstance(doc, ObjectId):
        return str(doc)
    elif isinstance(doc, (datetime, date)):
        return doc.isoformat()
    return doc

def sanitize_mongo_uri(uri: str) -> str:
    """Escapes special characters in MONGO_URI credentials as required by RFC 3986."""
    if not uri:
        return uri
    prefix_match = re.match(r"^(mongodb(?:\+srv)?://)(.+)$", uri)
    if not prefix_match:
        return uri
    prefix, body = prefix_match.groups()
    
    # Find the last '@' before '/' or '?'
    split_pos = min([pos for pos in [body.find('/'), body.find('?')] if pos != -1], default=len(body))
    auth_section = body[:split_pos]
    rest_section = body[split_pos:]
    
    at_idx = auth_section.rfind('@')
    if at_idx != -1 and ':' in auth_section[:at_idx]:
        user_pass = auth_section[:at_idx]
        host_part = auth_section[at_idx + 1:]
        colon_idx = user_pass.find(':')
        user = user_pass[:colon_idx]
        password = user_pass[colon_idx + 1:]
        
        clean_user = quote_plus(unquote(user))
        clean_pass = quote_plus(unquote(password))
        return f"{prefix}{clean_user}:{clean_pass}@{host_part}{rest_section}"
    return uri

# Singleton MongoClient instance with connection pooling and timeouts
_client = None

def get_client() -> MongoClient:
    global _client
    if _client is None:
        clean_uri = sanitize_mongo_uri(settings.MONGO_URI)
        _client = MongoClient(
            clean_uri,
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

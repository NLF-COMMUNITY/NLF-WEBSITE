import pymongo
from pymongo import MongoClient
import bcrypt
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

client = MongoClient(settings.MONGO_URI)
db = client[settings.DB_NAME]

def get_db():
    return db

def init_db():
    # Create indexes for collections
    db.members.create_index("email", unique=True)
    db.members.create_index("contact", unique=True)
    db.admins.create_index("email", unique=True)

    # Insert default admin if not exists
    if db.admins.count_documents({}) == 0:
        default_pw = pwd_context.hash("admin123")
        db.admins.insert_one({
            "name": "Super Admin",
            "email": "admin@nlf.com",
            "password_hash": default_pw
        })

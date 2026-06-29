# Import Necessary Libraries
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

class Settings:
    # Database connection settings
    PORT: str = os.getenv("PORT", "8000")
    MONGO_URI: str = os.getenv("MONGO_URI", "mongodb://localhost:27017/")
    DB_NAME: str = os.getenv("DB_NAME", "nlf_community")
    
    # Security Settings
    SECRET_KEY: str = os.getenv("SECRET_KEY", "super-secret-key-please-change-in-prod")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7 # 7 days
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:5173") # Default vite port

settings = Settings()

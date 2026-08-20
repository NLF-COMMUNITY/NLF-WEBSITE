# config.py

import os
from dotenv import load_dotenv

# Load variables from .env when running locally
load_dotenv()

# 
class Settings:

    # Application
    PORT: str = os.getenv("PORT", "8000")

    # MongoDB
    MONGO_URI: str = os.getenv("MONGO_URI")
    DB_NAME: str = os.getenv("DB_NAME", "nlf_community")

    # Security
    SECRET_KEY: str = os.getenv("SECRET_KEY")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7

    # Frontend
    FRONTEND_URL: str = os.getenv(
        "FRONTEND_URL",
        "http://localhost:5173"
    )


settings = Settings()
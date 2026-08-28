# config.py
import os
from typing import List
from dotenv import load_dotenv

# Load variables from .env when running locally
load_dotenv()

class Settings:
    # Environment
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development").strip().lower()
    DEBUG: bool = os.getenv("DEBUG", "False").strip().lower() in ("true", "1", "yes")

    # Application Server
    PORT: int = int(os.getenv("PORT", "8000"))
    HOST: str = os.getenv("HOST", "0.0.0.0")

    # MySQL Configuration
    MYSQL_HOST: str = os.getenv("MYSQL_HOST", "localhost").strip()
    MYSQL_PORT: int = int(os.getenv("MYSQL_PORT", "3306"))
    MYSQL_USER: str = os.getenv("MYSQL_USER", "root").strip()
    MYSQL_PASSWORD: str = os.getenv("MYSQL_PASSWORD", "").strip()
    MYSQL_DB: str = os.getenv("MYSQL_DB", "nlf_chennai").strip()
    MYSQL_POOL_SIZE: int = int(os.getenv("MYSQL_POOL_SIZE", "15"))
    MYSQL_CONNECT_TIMEOUT: int = int(os.getenv("MYSQL_CONNECT_TIMEOUT", "10"))
    MYSQL_SSL: bool = os.getenv("MYSQL_SSL", "False").strip().lower() in ("true", "1", "yes")

    # Security & JWT
    SECRET_KEY: str = os.getenv(
        "SECRET_KEY",
        "nlf-super-secret-key-change-this-in-production-2025"
    ).strip()
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", str(60 * 24 * 7)))  # 7 days

    # Admin Defaults (used on first DB initialization if no admin exists)
    DEFAULT_ADMIN_NAME: str = os.getenv("DEFAULT_ADMIN_NAME", "Super Admin").strip()
    DEFAULT_ADMIN_EMAIL: str = os.getenv("DEFAULT_ADMIN_EMAIL", "7036289320").strip()
    DEFAULT_ADMIN_PASSWORD: str = os.getenv("DEFAULT_ADMIN_PASSWORD", "Raj@123").strip()

    # Email OTP Verification (SMTP)
    SMTP_HOST: str = os.getenv("SMTP_HOST", "smtp.gmail.com").strip()
    SMTP_PORT: int = int(os.getenv("SMTP_PORT", "465"))
    SMTP_USER: str = os.getenv("SMTP_USER", "").strip()
    SMTP_PASSWORD: str = os.getenv("SMTP_PASSWORD", "").strip()
    SMTP_FROM_NAME: str = os.getenv("SMTP_FROM_NAME", "New Life Fellowship Chennai").strip()
    OTP_EXPIRE_MINUTES: int = int(os.getenv("OTP_EXPIRE_MINUTES", "10"))

    # Frontend URL & CORS
    FRONTEND_URL: str = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")

    @property
    def cors_origins(self) -> List[str]:
        default_origins = [
            self.FRONTEND_URL,
            "http://localhost:5173",
            "http://127.0.0.1:5173",
            "http://localhost:3000",
            "http://127.0.0.1:3000",
            "https://nlf-chennai.vercel.app",
            "https://nlf-website-frontend.vercel.app",
            "https://nlf-website.vercel.app"
        ]
        configured = os.getenv("CORS_ORIGINS", "")
        if configured:
            default_origins.extend([o.strip().rstrip("/") for o in configured.split(",") if o.strip()])
        return list(dict.fromkeys(filter(None, default_origins)))


settings = Settings()
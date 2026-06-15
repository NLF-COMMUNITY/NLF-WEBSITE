# Import Necessary Libraries
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

class Settings:
    # Database connection settings
    PORT: str = os.getenv("PORT", "8000")
    DB_HOST: str = os.getenv("DB_HOST", "localhost")
    DB_USER: str = os.getenv("DB_USER", "root")
    DB_PASSWORD: str = os.getenv("DB_PASSWORD", "")
    DB_NAME: str = os.getenv("DB_NAME", "nlf_community")
    DB_PORT: int = int(os.getenv("DB_PORT", "3306"))

settings = Settings()

# Import Necessary Libraries
import pymysql
from pymysql.cursors import DictCursor
from contextlib import contextmanager
from config import settings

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
            # 1. Members Table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS members (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    name VARCHAR(255) NOT NULL,
                    email VARCHAR(255) NOT NULL UNIQUE,
                    contact VARCHAR(20) NOT NULL,
                    whatsapp VARCHAR(20),
                    dob DATE NOT NULL,
                    gender VARCHAR(20) NOT NULL,
                    occupation VARCHAR(255),
                    address TEXT NOT NULL,
                    is_married BOOLEAN DEFAULT FALSE,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                ) ENGINE=InnoDB;
            """)

            # 2. Spouses Table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS spouses (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    member_id INT UNIQUE NOT NULL,
                    name VARCHAR(255) NOT NULL,
                    dob DATE NOT NULL,
                    anniversary DATE NOT NULL,
                    profession VARCHAR(100) NOT NULL,
                    profession_other VARCHAR(255),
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

            # 3. Children Table
            cursor.execute("""
                CREATE TABLE IF NOT EXISTS children (
                    id INT AUTO_INCREMENT PRIMARY KEY,
                    member_id INT NOT NULL,
                    name VARCHAR(255) NOT NULL,
                    dob DATE NOT NULL,
                    gender VARCHAR(20) NOT NULL,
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

            # 4. Spiritual Details Table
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
                    FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE CASCADE
                ) ENGINE=InnoDB;
            """)

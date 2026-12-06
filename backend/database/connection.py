
from sqlalchemy import create_engine
from sqlalchemy.engine import URL
from sqlalchemy.orm import sessionmaker, declarative_base

from backend.utils.config import (
    MYSQL_HOST,
    MYSQL_PORT,
    MYSQL_USER,
    MYSQL_PASSWORD,
    MYSQL_DATABASE,
    CA_PATH
)

# Create MySQL connection URL safely
DATABASE_URL = URL.create(
    drivername="mysql+mysqlconnector",
    username=MYSQL_USER,
    password=MYSQL_PASSWORD,
    host=MYSQL_HOST,
    port=MYSQL_PORT,
    database=MYSQL_DATABASE
)

# Create database engine
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    echo=False,
    connect_args={
        "ssl_ca": CA_PATH,
        "ssl_verify_cert": True,
        "ssl_verify_identity": True
    }
)
# Create database sessions
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

# Base class for database models
Base = declarative_base()


# Database dependency for FastAPI
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# Test database connection
def test_connection():
    try:
        with engine.connect() as connection:
            result = connection.exec_driver_sql("SELECT DATABASE()")
            database_name = result.scalar()

            print("MySQL connection successful!")
            print("Connected database:", database_name)

    except Exception as error:
        print("MySQL connection failed!")
        print("Error:", error)

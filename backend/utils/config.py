
import os
from pathlib import Path
from dotenv import load_dotenv

# Find the main project directory
BASE_DIR = Path(__file__).resolve().parents[2]

# Load environment variables from project root
load_dotenv(BASE_DIR / ".env")

# Application settings
APP_NAME = os.getenv("APP_NAME", "Pedalpredtic")
APP_VERSION = os.getenv("APP_VERSION", "1.0.0")
DEBUG = os.getenv("DEBUG", "True").lower() == "true"

# MySQL database settings
MYSQL_HOST = os.getenv("MYSQL_HOST", "localhost")
MYSQL_PORT = int(os.getenv("MYSQL_PORT", "3306"))
MYSQL_USER = os.getenv("MYSQL_USER", "root")
MYSQL_PASSWORD = os.getenv("MYSQL_PASSWORD", "")
MYSQL_DATABASE = os.getenv("MYSQL_DATABASE", "pedalpredtic")
CA_PATH = os.getenv("CA_PATH")
# Weather settings
WEATHER_CITY = os.getenv("WEATHER_CITY", "Washington")
WEATHER_COUNTRY = os.getenv("WEATHER_COUNTRY", "US")

print("Pedalpredtic configuration loaded successfully.")

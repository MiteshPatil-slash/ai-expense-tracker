import os
from datetime import timedelta
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


def _parse_bool(value: str, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


class Config:
    """Central configuration loaded from environment variables."""

    SECRET_KEY = os.getenv("SECRET_KEY", "dev-flask-secret-key-not-for-prod")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-jwt-secret-key-not-for-prod")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(
        hours=int(os.getenv("JWT_ACCESS_TOKEN_HOURS", "24"))
    )
    JWT_TOKEN_LOCATION = ["headers"]
    JWT_HEADER_NAME = "Authorization"
    JWT_HEADER_TYPE = "Bearer"

    DATA_DIR = Path(os.getenv("DATA_DIR", str(BASE_DIR / "data")))
    USERS_FILE = "users.json"
    EXPENSES_FILE = "expenses.json"
    BUDGETS_FILE = "budgets.json"

    HOST = os.getenv("HOST", "127.0.0.1")
    PORT = int(os.getenv("PORT", "5000"))
    DEBUG = _parse_bool(os.getenv("FLASK_DEBUG", "true"), True)

    _raw_origins = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174",
    )
    CORS_ORIGINS = [
        origin.strip() for origin in _raw_origins.split(",") if origin.strip()
    ]


class TestConfig(Config):
    """Isolated configuration used by automated pytest suite."""

    TESTING = True
    DEBUG = False
    JWT_SECRET_KEY = "test-jwt-secret-key-minimum-32-bytes-long"
    SECRET_KEY = "test-flask-secret-key"
    DISABLE_FEEDBACK_CAPTURE = True

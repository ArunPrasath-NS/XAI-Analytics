import os
from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    PROJECT_NAME: str = "Explainable AI Analytics Framework"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api"
    SECRET_KEY: str = os.getenv("SECRET_KEY", "xai-super-secret-jwt-key-2027-change-in-prod-abc123xyz")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days

    # PostgreSQL Database URL; falls back cleanly to local SQLite if PostgreSQL is not running
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", 
        "sqlite:///./xai_platform.db"
    )

    BASE_DIR: str = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    UPLOAD_DIR: str = os.path.join(BASE_DIR, "uploads")
    TRAINED_MODELS_DIR: str = os.path.join(BASE_DIR, "trained_models")
    REPORTS_DIR: str = os.path.join(BASE_DIR, "generated_reports_dir")
    SAMPLE_DATA_DIR: str = os.path.join(BASE_DIR, "sample_data")

    class Config:
        env_file = ".env"
        extra = "allow"

settings = Settings()

os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
os.makedirs(settings.TRAINED_MODELS_DIR, exist_ok=True)
os.makedirs(settings.REPORTS_DIR, exist_ok=True)
os.makedirs(settings.SAMPLE_DATA_DIR, exist_ok=True)

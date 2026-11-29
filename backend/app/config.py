"""Application configuration loaded from environment variables."""

from functools import lru_cache
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    """Centralized application settings backed by environment variables."""

    def __init__(self) -> None:
        self.app_name: str = "Interview Practice Assistant"
        self.llm_api_key: str = (
            os.getenv("LLM_API_KEY")
            or os.getenv("OPENAI_API_KEY")
            or os.getenv("GEMINI_API_KEY")
            or ""
        ).strip()
        default_base_url = "https://api.openai.com/v1"
        default_model = "gpt-4o-mini"
        if not os.getenv("LLM_BASE_URL") and (
            os.getenv("GEMINI_API_KEY")
            or self.llm_api_key.startswith("AIza")
            or self.llm_api_key.startswith("AQ.")
        ):
            default_base_url = "https://generativelanguage.googleapis.com/v1beta/openai/"
            default_model = "gemini-3-flash-preview"

        self.llm_base_url: str = (os.getenv("LLM_BASE_URL") or default_base_url).strip()
        self.llm_model: str = (os.getenv("LLM_MODEL") or default_model).strip()
        self.llm_timeout_seconds: float = float(os.getenv("LLM_TIMEOUT_SECONDS", "60"))

        self.jwt_secret_key: str = os.getenv(
            "JWT_SECRET_KEY", "dev-only-insecure-secret-key-change-in-production-env"
        )
        self.jwt_algorithm: str = "HS256"
        self.jwt_expire_minutes: int = int(os.getenv("JWT_EXPIRE_MINUTES", "1440"))

        db_path_env = os.getenv("DATABASE_PATH", "./data/interview_assistant.db")
        db_path = Path(db_path_env)
        if not db_path.is_absolute():
            db_path = BASE_DIR / db_path
        self.database_path: Path = db_path

        cors_raw = os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        )
        self.cors_origins: list[str] = [
            origin.strip() for origin in cors_raw.split(",") if origin.strip()
        ]


@lru_cache
def get_settings() -> Settings:
    """Return cached settings instance."""
    return Settings()

from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# config.py lives in backend/app/core, so parents[2] is the backend directory.
BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE_PATH = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    app_name: str = "SchoolMate AI"
    app_env: str = "development"
    database_url: str = "sqlite:///./schoolmate.db"
    ai_provider: str = "gemini"
    enable_mock_ai: bool = False
    ocr_provider: str = "mock"
    openai_api_key: str | None = None
    gemini_api_key: str | None = None
    openai_model: str = "gpt-4o-mini"
    gemini_model: str = "gemini-3.6-flash"
    cors_origins: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
    ]
    max_upload_size_mb: int = 10
    min_image_width: int = 200
    min_image_height: int = 200
    max_image_pixels: int = 40_000_000
    upload_dir: Path = Path("./uploads")
    tesseract_command: str | None = None
    tesseract_language: str = "kor+eng"
    ocr_min_text_length: int = 10
    provider_timeout_seconds: float = 45.0
    firebase_project_id: str = "suhang-moa-2026"
    schoolmate_frontend_url: str = "http://127.0.0.1:5174"
    classmap_return_url: str = "http://127.0.0.1:5173"

    # Always load backend/.env, even when Uvicorn starts from another folder.
    model_config = SettingsConfigDict(
        env_file=ENV_FILE_PATH,
        extra="ignore",
        # CORS_ORIGINS is intentionally a simple comma-separated value in .env.
        enable_decoding=False,
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def split_origins(cls, value: object) -> object:
        if isinstance(value, str):
            return [item.strip() for item in value.split(",") if item.strip()]
        return value

    @field_validator("ai_provider", "ocr_provider", mode="before")
    @classmethod
    def normalize_provider(cls, value: object) -> object:
        return value.strip().lower() if isinstance(value, str) else value


@lru_cache
def get_settings() -> Settings:
    return Settings()


def reload_settings() -> Settings:
    """Clear the cached settings before a controlled server restart or test."""
    get_settings.cache_clear()
    return get_settings()

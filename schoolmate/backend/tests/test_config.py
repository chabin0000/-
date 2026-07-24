from pathlib import Path

from app.core.config import BACKEND_DIR, ENV_FILE_PATH, Settings


def test_env_file_path_is_always_backend_dotenv():
    """The config location must not depend on the Uvicorn working directory."""
    assert BACKEND_DIR.name == "backend"
    assert ENV_FILE_PATH == BACKEND_DIR / ".env"
    assert ENV_FILE_PATH == Path(__file__).resolve().parents[1] / ".env"


def test_default_cors_allows_the_next_vite_development_port():
    settings = Settings(_env_file=None)

    assert "http://127.0.0.1:5174" in settings.cors_origins

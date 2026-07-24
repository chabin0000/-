import io
import os
from pathlib import Path

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["APP_ENV"] = "test"
os.environ["AI_PROVIDER"] = "mock"
os.environ["ENABLE_MOCK_AI"] = "true"
os.environ["OCR_PROVIDER"] = "mock"
os.environ["UPLOAD_DIR"] = "./.test_uploads"
os.environ["MAX_UPLOAD_SIZE_MB"] = "1"

import pytest
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.core.config import get_settings
from app.db.session import Base, engine
from app.main import app


def make_png(width: int = 800, height: int = 600) -> bytes:
    image = Image.new("RGB", (width, height), "white")
    draw = ImageDraw.Draw(image)
    draw.rectangle((40, 40, width - 40, height - 40), outline="black", width=4)
    draw.line((80, 120, width - 80, 120), fill="black", width=4)
    output = io.BytesIO()
    image.save(output, format="PNG")
    return output.getvalue()


@pytest.fixture(autouse=True)
def clean_database_and_uploads():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    upload_dir = Path(get_settings().upload_dir)
    upload_dir.mkdir(parents=True, exist_ok=True)
    for path in upload_dir.iterdir():
        if path.is_file():
            path.unlink()
    yield
    Base.metadata.drop_all(bind=engine)
    for path in upload_dir.iterdir():
        if path.is_file():
            path.unlink()


@pytest.fixture
def client():
    with TestClient(app) as test_client:
        yield test_client


@pytest.fixture
def valid_png():
    return make_png()


@pytest.fixture
def assignment_payload():
    return {
        "subject": "수학",
        "title": "문제지 제출",
        "due_date": "2026-08-10",
        "due_time": "16:00:00",
        "description": "3단원",
        "materials": "문제지",
        "reminder_type": "day_before",
        "original_text": None,
        "source_image_name": None,
    }


@pytest.fixture
def event_payload():
    return {
        "document_id": None,
        "subject": "과학",
        "title": "탐구 보고서 제출",
        "start_date": "2026-08-10",
        "end_date": None,
        "start_time": "16:00:00",
        "end_time": None,
        "location": "과학실",
        "materials": "탐구 보고서",
        "target": "1학년",
        "description": "화성 환경 탐구",
        "student_action": "보고서 제출",
        "parent_action": None,
        "fee": None,
        "contact": None,
        "reminder_type": "day_before",
        "confidence": 0.91,
        "warnings": [],
    }

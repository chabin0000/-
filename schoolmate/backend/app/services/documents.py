from __future__ import annotations

from pathlib import Path
from uuid import uuid4
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import Settings
from app.models.document import Document
from app.schemas.document import DocumentUpdate, ExtractedDocument
from app.services.errors import AIProcessingError, OCRProcessingError, ServiceError
from app.services.factory import build_document_analyzer
from app.services.image_processing import ImageInfo, validate_image

logger = logging.getLogger(__name__)


def _unique(items: list[str]) -> list[str]:
    return list(dict.fromkeys(item for item in items if item))


def _storage_path(settings: Settings, stored_name: str) -> Path:
    upload_root = settings.upload_dir.resolve()
    candidate = (upload_root / Path(stored_name).name).resolve()
    if candidate.parent != upload_root:
        raise ServiceError("저장된 이미지 경로가 올바르지 않습니다.", 500)
    return candidate


def _store_image(content: bytes, info: ImageInfo, settings: Settings) -> str:
    suffix = ".png" if info.image_format == "PNG" else ".jpg"
    stored_name = f"{uuid4().hex}{suffix}"
    path = _storage_path(settings, stored_name)
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
    except OSError as exc:
        raise ServiceError("업로드 이미지를 안전하게 저장하지 못했습니다.", 500) from exc
    return stored_name


def list_documents(db: Session) -> list[Document]:
    statement = (
        select(Document)
        .options(selectinload(Document.events))
        .order_by(Document.created_at.desc())
    )
    return list(db.scalars(statement).all())


def get_document(db: Session, document_id: int) -> Document | None:
    statement = (
        select(Document)
        .where(Document.id == document_id)
        .options(selectinload(Document.events))
    )
    return db.scalar(statement)


def update_document(db: Session, document: Document, data: DocumentUpdate) -> Document:
    for field_name, value in data.model_dump(exclude_unset=True).items():
        if isinstance(value, str):
            value = value.strip() or None
        setattr(document, field_name, value)
    db.commit()
    return get_document(db, document.id)  # type: ignore[return-value]


def delete_document(db: Session, document: Document, settings: Settings) -> None:
    stored_name = document.stored_file_name
    db.delete(document)
    db.commit()
    if stored_name:
        try:
            path = _storage_path(settings, stored_name)
            if path.is_file():
                path.unlink()
        except OSError:
            # 데이터 삭제는 성공했으므로 남은 파일 정리는 다음 유지보수 때 수행할 수 있습니다.
            pass


def _mark_failed(db: Session, document: Document, message: str) -> None:
    document.analysis_status = "failed"
    document.warnings = _unique([*document.warnings, message])
    try:
        db.commit()
    except Exception:
        db.rollback()


async def _run_analysis(
    db: Session,
    document: Document,
    content: bytes,
    info: ImageInfo,
    settings: Settings,
) -> ExtractedDocument:
    try:
        provider = "mock" if settings.enable_mock_ai else settings.ai_provider
        logger.info("Selected AI provider: %s", provider)
        logger.info("Received file: %s", info.safe_file_name)
        logger.info("File size: %s bytes", len(content))
        logger.info("Image validation completed")
        logger.info("Sending image to %s", provider)
        extraction = await build_document_analyzer(settings).analyze(content, info.mime_type)
        logger.info("AI response received")
        logger.info("Parsed event count: %s", len(extraction.events))
        document.original_text = extraction.original_text or ""
        document.analysis_status = "extracting"
        document.warnings = _unique([*info.warnings, *extraction.warnings])
        db.commit()
        document.document_title = extraction.document_title
        document.document_type = extraction.document_type
        document.organization = extraction.organization
        document.grade = extraction.grade
        document.class_name = extraction.class_name
        document.analysis_events = [event.model_dump(mode="json") for event in extraction.events]
        document.extracted_event_count = len(extraction.events)
        document.warnings = _unique([*document.warnings, *extraction.warnings])
        document.analysis_status = "completed" if extraction.events else "needs_review"
        db.commit()
        db.refresh(document)
        return extraction
    except (OCRProcessingError, AIProcessingError) as exc:
        logger.exception(
            "Analysis failed code=%s provider=%s file=%s",
            exc.code,
            "mock" if settings.enable_mock_ai else settings.ai_provider,
            info.safe_file_name,
            exc_info=exc,
        )
        _mark_failed(db, document, exc.message)
        raise
    except Exception:
        logger.exception(
            "Analysis failed unexpectedly provider=%s file=%s",
            "mock" if settings.enable_mock_ai else settings.ai_provider,
            info.safe_file_name,
        )
        _mark_failed(db, document, "분석 중 예상하지 못한 문제가 발생했습니다.")
        raise


async def analyze_document(
    db: Session,
    content: bytes,
    filename: str | None,
    content_type: str | None,
    settings: Settings,
) -> tuple[Document, ExtractedDocument]:
    info = validate_image(content, filename, content_type, settings)
    stored_name = _store_image(content, info, settings)
    document = Document(
        original_file_name=info.safe_file_name,
        stored_file_name=stored_name,
        analysis_status="processing",
        warnings=info.warnings,
    )
    try:
        db.add(document)
        db.commit()
        db.refresh(document)
    except Exception as exc:
        db.rollback()
        try:
            _storage_path(settings, stored_name).unlink(missing_ok=True)
        except OSError:
            pass
        raise ServiceError("분석 기록을 저장하지 못했습니다.", 500) from exc
    extraction = await _run_analysis(db, document, content, info, settings)
    return get_document(db, document.id) or document, extraction


async def reanalyze_document(
    db: Session, document: Document, settings: Settings
) -> tuple[Document, ExtractedDocument]:
    if not document.stored_file_name:
        raise ServiceError("다시 분석할 원본 이미지가 남아 있지 않습니다.", 404)
    path = _storage_path(settings, document.stored_file_name)
    try:
        content = path.read_bytes()
    except OSError as exc:
        raise ServiceError("다시 분석할 원본 이미지를 읽지 못했습니다.", 404) from exc
    mime = "image/png" if path.suffix.lower() == ".png" else "image/jpeg"
    info = validate_image(content, document.original_file_name, mime, settings)
    document.analysis_status = "processing"
    db.commit()
    extraction = await _run_analysis(db, document, content, info, settings)
    return get_document(db, document.id) or document, extraction

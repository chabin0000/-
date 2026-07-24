"""초기 MVP의 업로드 API 호환 계층입니다. 새 화면은 /documents/analyze를 사용합니다."""

from fastapi import APIRouter, Depends, File, UploadFile
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.schemas.assignment import AnalyzeResponse, AnalyzedAssignment
from app.services import documents as document_service

router = APIRouter(prefix="/uploads", tags=["legacy-uploads"])


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze_upload(file: UploadFile = File(...), db: Session = Depends(get_db)):
    settings = get_settings()
    content = await file.read(settings.max_upload_size_mb * 1024 * 1024 + 1)
    document, extraction = await document_service.analyze_document(
        db, content, file.filename, file.content_type, settings
    )
    assignments = [
        AnalyzedAssignment(
            subject=event.subject,
            title=event.title,
            due_date=event.start_date,
            due_time=event.start_time,
            description=event.description,
            materials=event.materials,
            reminder_type=event.reminder_type,
            confidence=event.confidence,
            warnings=event.warnings,
        )
        for event in extraction.events
    ]
    return AnalyzeResponse(
        original_text=document.original_text or "",
        source_image_name=document.original_file_name,
        assignments=assignments,
    )

import logging

from fastapi import APIRouter, Depends, File, HTTPException, Response, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_db
from app.schemas.document import (
    AnalyzeResponse,
    DocumentDetail,
    DocumentRead,
    DocumentUpdate,
)
from app.services import documents as service

router = APIRouter(prefix="/documents", tags=["documents"])
logger = logging.getLogger(__name__)


@router.post("/analyze", response_model=AnalyzeResponse, status_code=status.HTTP_201_CREATED)
async def analyze(file: UploadFile = File(...), db: Session = Depends(get_db)):
    settings = get_settings()
    logger.info("Analysis request arrived filename=%s provider=%s", file.filename, "mock" if settings.enable_mock_ai else settings.ai_provider)
    content = await file.read(settings.max_upload_size_mb * 1024 * 1024 + 1)
    logger.info("Analysis upload read filename=%s size=%s", file.filename, len(content))
    document, extraction = await service.analyze_document(
        db, content, file.filename, file.content_type, settings
    )
    document_read = DocumentRead.model_validate(document)
    return AnalyzeResponse(
        document=document_read,
        events=extraction.events,
        warnings=document_read.warnings,
        analysis_provider="mock" if settings.enable_mock_ai else settings.ai_provider,
        analysis_mode="mock" if settings.enable_mock_ai else "live",
    )


@router.get("", response_model=list[DocumentRead])
def list_items(db: Session = Depends(get_db)):
    return service.list_documents(db)


@router.get("/{document_id}", response_model=DocumentDetail)
def get_item(document_id: int, db: Session = Depends(get_db)):
    document = service.get_document(db, document_id)
    if document is None:
        raise HTTPException(404, "분석 문서를 찾을 수 없습니다.")
    return document


@router.put("/{document_id}", response_model=DocumentRead)
def update_item(document_id: int, data: DocumentUpdate, db: Session = Depends(get_db)):
    document = service.get_document(db, document_id)
    if document is None:
        raise HTTPException(404, "분석 문서를 찾을 수 없습니다.")
    return service.update_document(db, document, data)


@router.post("/{document_id}/reanalyze", response_model=AnalyzeResponse)
async def reanalyze(document_id: int, db: Session = Depends(get_db)):
    settings = get_settings()
    document = service.get_document(db, document_id)
    if document is None:
        raise HTTPException(404, "분석 문서를 찾을 수 없습니다.")
    document, extraction = await service.reanalyze_document(db, document, settings)
    document_read = DocumentRead.model_validate(document)
    return AnalyzeResponse(
        document=document_read,
        events=extraction.events,
        warnings=document_read.warnings,
        analysis_provider="mock" if settings.enable_mock_ai else settings.ai_provider,
        analysis_mode="mock" if settings.enable_mock_ai else "live",
    )


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(document_id: int, db: Session = Depends(get_db)):
    document = service.get_document(db, document_id)
    if document is None:
        raise HTTPException(404, "분석 문서를 찾을 수 없습니다.")
    service.delete_document(db, document, get_settings())
    return Response(status_code=status.HTTP_204_NO_CONTENT)

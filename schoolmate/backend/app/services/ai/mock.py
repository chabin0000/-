import asyncio

from app.schemas.document import ExtractedDocument
from app.services.ai.base import DocumentAnalyzer, DocumentExtractor
from app.services.ai.mock_data import mock_document_data
from app.services.date_normalizer import normalize_extracted_payload
from app.services.ocr.mock_data import build_mock_ocr_text


class MockDocumentExtractor(DocumentExtractor):
    async def extract(self, text: str) -> ExtractedDocument:
        await asyncio.sleep(0.05)
        return normalize_extracted_payload(mock_document_data(), text)


class MockDocumentAnalyzer(DocumentAnalyzer):
    """명시적으로 켠 발표·테스트 전용 분석기입니다. 이미지 내용을 읽지 않습니다."""

    async def analyze(self, image_bytes: bytes, mime_type: str) -> ExtractedDocument:
        await asyncio.sleep(0.05)
        text = build_mock_ocr_text()
        result = normalize_extracted_payload(mock_document_data(), text)
        return result.model_copy(update={"original_text": text})


MockScheduleExtractor = MockDocumentExtractor

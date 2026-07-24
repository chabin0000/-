import asyncio

from app.services.ocr.base import OCRService
from app.services.ocr.mock_data import build_mock_ocr_text
from app.services.ocr.result import OCRResult


class MockOCRService(OCRService):
    async def extract_text(self, image_bytes: bytes, filename: str) -> OCRResult:
        await asyncio.sleep(0.05)
        return OCRResult(
            text=build_mock_ocr_text(),
            warnings=["현재 Mock OCR 결과를 사용하고 있습니다."],
        )

from abc import ABC, abstractmethod

from app.services.ocr.result import OCRResult


class OCRService(ABC):
    @abstractmethod
    async def extract_text(self, image_bytes: bytes, filename: str) -> OCRResult:
        raise NotImplementedError

from abc import ABC, abstractmethod

from app.schemas.document import ExtractedDocument


class DocumentExtractor(ABC):
    @abstractmethod
    async def extract(self, text: str) -> ExtractedDocument:
        raise NotImplementedError


# 초기 코드에서 사용한 이름도 외부 import가 깨지지 않도록 남깁니다.
ScheduleExtractor = DocumentExtractor


class DocumentAnalyzer(ABC):
    """이미지 바이트를 직접 읽는 멀티모달 문서 분석 인터페이스입니다."""

    @abstractmethod
    async def analyze(self, image_bytes: bytes, mime_type: str) -> ExtractedDocument:
        raise NotImplementedError

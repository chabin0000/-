from app.core.config import Settings
from app.services.ai.mock import MockDocumentAnalyzer, MockDocumentExtractor
from app.services.ai.providers import GeminiDocumentAnalyzer, GeminiDocumentExtractor, OpenAIDocumentAnalyzer, OpenAIDocumentExtractor
from app.services.errors import AIProcessingError, OCRProcessingError
from app.services.ocr.mock import MockOCRService
from app.services.ocr.tesseract import TesseractOCRService


def build_ocr_service(settings: Settings):
    providers = {"mock": MockOCRService, "tesseract": TesseractOCRService}
    provider = providers.get(settings.ocr_provider)
    if provider is None:
        raise OCRProcessingError(
            f"지원하지 않는 OCR_PROVIDER입니다: {settings.ocr_provider}", 503
        )
    return provider() if settings.ocr_provider == "mock" else provider(settings)


def build_document_extractor(settings: Settings):
    providers = {
        "mock": MockDocumentExtractor,
        "openai": OpenAIDocumentExtractor,
        "gemini": GeminiDocumentExtractor,
    }
    provider = providers.get(settings.ai_provider)
    if provider is None:
        raise AIProcessingError(
            f"지원하지 않는 AI_PROVIDER입니다: {settings.ai_provider}", 503
        )
    return provider() if settings.ai_provider == "mock" else provider(settings)


def build_document_analyzer(settings: Settings):
    if settings.enable_mock_ai:
        return MockDocumentAnalyzer()
    if settings.ai_provider == "mock":
        raise AIProcessingError("Mock 분석은 ENABLE_MOCK_AI=true일 때만 사용할 수 있습니다.", 503, "AI_NOT_CONFIGURED")
    providers = {"openai": OpenAIDocumentAnalyzer, "gemini": GeminiDocumentAnalyzer}
    provider = providers.get(settings.ai_provider)
    if provider is None:
        raise AIProcessingError(f"지원하지 않는 AI_PROVIDER입니다: {settings.ai_provider}", 503, "AI_NOT_CONFIGURED")
    if settings.ai_provider == "openai" and not settings.openai_api_key:
        raise AIProcessingError("OPENAI_API_KEY가 설정되지 않았습니다.", 503, "AI_NOT_CONFIGURED")
    if settings.ai_provider == "gemini" and not settings.gemini_api_key:
        raise AIProcessingError("GEMINI_API_KEY가 설정되지 않았습니다.", 503, "AI_NOT_CONFIGURED")
    return provider(settings)


build_schedule_extractor = build_document_extractor

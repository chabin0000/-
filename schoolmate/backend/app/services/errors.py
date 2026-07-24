class ServiceError(Exception):
    """화면에 그대로 보여 줘도 되는 짧은 서비스 오류입니다."""

    error_code = "REQUEST_FAILED"

    def __init__(self, message: str, status_code: int = 400, code: str | None = None):
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code or self.error_code


class ImageValidationError(ServiceError):
    error_code = "INVALID_IMAGE"


class OCRProcessingError(ServiceError):
    error_code = "OCR_FAILED"


class AIProcessingError(ServiceError):
    error_code = "AI_REQUEST_FAILED"

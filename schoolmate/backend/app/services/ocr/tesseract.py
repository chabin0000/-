import asyncio
from io import BytesIO

from app.core.config import Settings
from app.services.errors import OCRProcessingError
from app.services.ocr.base import OCRService
from app.services.ocr.result import OCRResult


def _prepare_image(image_bytes: bytes):
    from PIL import Image, ImageEnhance, ImageOps

    image = Image.open(BytesIO(image_bytes))
    image = ImageOps.exif_transpose(image).convert("L")
    image = ImageOps.autocontrast(image)
    if image.width < 1400:
        scale = min(2.0, 1800 / max(image.width, 1))
        image = image.resize((int(image.width * scale), int(image.height * scale)))
    return ImageEnhance.Sharpness(image).enhance(1.4)


class TesseractOCRService(OCRService):
    def __init__(self, settings: Settings):
        self.settings = settings

    async def extract_text(self, image_bytes: bytes, filename: str) -> OCRResult:
        try:
            import pytesseract
        except ImportError as exc:
            raise OCRProcessingError(
                "Tesseract OCR 선택 의존성이 설치되지 않았습니다. pytesseract를 설치해 주세요.", 503
            ) from exc

        if self.settings.tesseract_command:
            pytesseract.pytesseract.tesseract_cmd = self.settings.tesseract_command

        try:
            image = _prepare_image(image_bytes)
            text = await asyncio.to_thread(
                pytesseract.image_to_string,
                image,
                lang=self.settings.tesseract_language,
                config="--psm 6",
            )
        except pytesseract.TesseractNotFoundError as exc:
            raise OCRProcessingError(
                "Tesseract 실행 파일을 찾을 수 없습니다. 설치 후 TESSERACT_COMMAND를 설정해 주세요.", 503
            ) from exc
        except pytesseract.TesseractError as exc:
            raise OCRProcessingError(
                "Tesseract OCR 처리에 실패했습니다. 한국어 언어 데이터를 확인해 주세요.", 503
            ) from exc
        except (OSError, ValueError) as exc:
            raise OCRProcessingError("이미지 전처리 중 문제가 발생했습니다.", 422) from exc

        cleaned = text.strip()
        if not cleaned:
            raise OCRProcessingError("이미지에서 읽을 수 있는 글자를 찾지 못했습니다.", 422)
        warnings = []
        if len(cleaned) < self.settings.ocr_min_text_length:
            warnings.append("인식된 글자가 매우 적습니다. OCR 원문과 이미지를 비교해 주세요.")
        return OCRResult(text=cleaned, warnings=warnings)

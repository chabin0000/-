from dataclasses import dataclass, field
from io import BytesIO
from pathlib import Path

from app.core.config import Settings
from app.services.errors import ImageValidationError

ALLOWED_SUFFIXES = {".jpg": "JPEG", ".jpeg": "JPEG", ".png": "PNG"}
ALLOWED_MIME_TYPES = {"image/jpeg": "JPEG", "image/png": "PNG"}
PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"


@dataclass(slots=True)
class ImageInfo:
    safe_file_name: str
    image_format: str
    mime_type: str
    width: int
    height: int
    warnings: list[str] = field(default_factory=list)


def _format_from_magic(content: bytes) -> str | None:
    if content.startswith(PNG_SIGNATURE):
        return "PNG"
    if content.startswith(b"\xff\xd8\xff"):
        return "JPEG"
    return None


def validate_image(
    content: bytes, filename: str | None, declared_mime: str | None, settings: Settings
) -> ImageInfo:
    # Windows와 Linux 어느 서버에서도 경로 문자열을 파일명으로 이용하지 못하게 합니다.
    raw_name = (filename or "image").replace("\\", "/").replace("\x00", "")
    safe_name = Path(raw_name).name.strip()
    suffix = Path(safe_name).suffix.lower()
    if suffix not in ALLOWED_SUFFIXES:
        raise ImageValidationError("JPG, JPEG, PNG 이미지 파일만 업로드할 수 있습니다.", 415)
    if declared_mime not in ALLOWED_MIME_TYPES:
        raise ImageValidationError("파일의 MIME 형식이 올바른 이미지가 아닙니다.", 415)
    if not content:
        raise ImageValidationError("비어 있는 파일은 업로드할 수 없습니다.", 400)

    max_bytes = settings.max_upload_size_mb * 1024 * 1024
    if len(content) > max_bytes:
        raise ImageValidationError(
            f"이미지 크기는 {settings.max_upload_size_mb}MB 이하여야 합니다.", 413
        )

    magic_format = _format_from_magic(content)
    if magic_format is None:
        raise ImageValidationError("이미지 내용이 손상되었거나 지원하지 않는 형식입니다.", 415)
    if magic_format != ALLOWED_SUFFIXES[suffix] or magic_format != ALLOWED_MIME_TYPES[declared_mime]:
        raise ImageValidationError("파일 확장자와 실제 이미지 형식이 일치하지 않습니다.", 415)

    try:
        from PIL import Image, ImageFilter, ImageOps, ImageStat, UnidentifiedImageError

        with Image.open(BytesIO(content)) as image:
            image.verify()
        with Image.open(BytesIO(content)) as image:
            image = ImageOps.exif_transpose(image)
            width, height = image.size
            if image.format and image.format.upper() != magic_format:
                raise ImageValidationError("파일 확장자와 실제 이미지 형식이 일치하지 않습니다.", 415)
            if width < settings.min_image_width or height < settings.min_image_height:
                raise ImageValidationError(
                    f"이미지 해상도가 너무 작습니다. 최소 {settings.min_image_width}×"
                    f"{settings.min_image_height}px 이미지를 사용해 주세요.",
                    422,
                )
            if width * height > settings.max_image_pixels:
                raise ImageValidationError("이미지 해상도가 너무 큽니다. 더 작은 이미지로 시도해 주세요.", 413)

            sample = image.convert("L")
            sample.thumbnail((1000, 1000))
            warnings: list[str] = []
            extrema = ImageStat.Stat(sample).extrema[0]
            if extrema[1] - extrema[0] < 35:
                warnings.append("이미지의 명암 차이가 작아 글자 인식이 부정확할 수 있습니다.")
            edge_variance = ImageStat.Stat(sample.filter(ImageFilter.FIND_EDGES)).var[0]
            if edge_variance < 45:
                warnings.append("이미지가 흐릿할 수 있습니다. OCR 원문을 꼭 확인해 주세요.")
    except ImageValidationError:
        raise
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ImageValidationError("이미지를 열 수 없습니다. 파일이 손상되지 않았는지 확인해 주세요.", 415) from exc
    except ImportError as exc:
        raise ImageValidationError("서버 이미지 처리 모듈이 준비되지 않았습니다.", 503) from exc

    return ImageInfo(safe_name, magic_format, declared_mime, width, height, warnings)

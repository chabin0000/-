from dataclasses import dataclass, field


@dataclass(slots=True)
class OCRResult:
    text: str
    warnings: list[str] = field(default_factory=list)

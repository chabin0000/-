import re
from datetime import date, time
from typing import Any

from app.schemas.document import ExtractedDocument

DEFAULT_EVENT_YEAR = 2026
UNCERTAIN_WORDS = ("미정", "확인 필요", "알 수 없음", "불명", "unknown", "null")
RELATIVE_WORDS = ("이번 주", "다음 주", "오늘", "내일", "모레", "금주", "차주")


def _valid_date(year: int, month: int, day: int) -> date | None:
    try:
        return date(year, month, day)
    except ValueError:
        return None


def normalize_date(value: Any, _: str) -> tuple[date | None, list[str]]:
    """Keep an explicit year and use 2026 only when the year is missing."""
    if value is None or value == "":
        return None, []
    if isinstance(value, date):
        return value, []

    raw = str(value).strip()
    lowered = raw.lower()
    if any(word in lowered for word in UNCERTAIN_WORDS):
        return None, [f"날짜 '{raw}'가 확정되지 않아 비워 두었습니다."]
    if any(word in raw for word in RELATIVE_WORDS):
        return None, [f"상대 날짜 '{raw}'는 기준일이 명확하지 않아 비워 두었습니다."]

    cleaned = re.sub(r"\([^)]*[월화수목금토일][^)]*\)", "", raw).strip()
    full = re.search(
        r"(?<!\d)(20\d{2})\s*(?:년|[-./])\s*(\d{1,2})\s*(?:월|[-./])\s*(\d{1,2})\s*일?",
        cleaned,
    )
    if full:
        original_year = int(full.group(1))
        result = _valid_date(original_year, int(full.group(2)), int(full.group(3)))
        if result:
            return result, []
        return None, [f"유효하지 않은 날짜 '{raw}'를 비워 두었습니다."]

    month_day = re.search(
        r"(?<!\d)(\d{1,2})\s*(?:월|[-./])\s*(\d{1,2})\s*일?",
        cleaned,
    )
    if month_day:
        result = _valid_date(
            DEFAULT_EVENT_YEAR, int(month_day.group(1)), int(month_day.group(2))
        )
        if result:
            return result, ["연도가 없는 날짜에 2026년을 적용했습니다."]
        return None, [f"유효하지 않은 날짜 '{raw}'를 비워 두었습니다."]

    return None, [f"날짜 '{raw}'를 해석하지 못해 비워 두었습니다."]


def normalize_time(value: Any) -> tuple[time | None, list[str]]:
    if value is None or value == "":
        return None, []
    if isinstance(value, time):
        return value, []

    raw = str(value).strip()
    match = re.search(
        r"(?:(오전|오후)\s*)?(\d{1,2})(?:\s*(?:시|:)(?:\s*(\d{1,2})\s*분?)?)?",
        raw,
    )
    if not match:
        return None, [f"시간 '{raw}'를 해석하지 못해 비워 두었습니다."]
    period, hour_text, minute_text = match.groups()
    hour, minute = int(hour_text), int(minute_text or 0)
    if period and not 1 <= hour <= 12:
        return None, [f"유효하지 않은 시간 '{raw}'를 비워 두었습니다."]
    if period == "오후" and hour != 12:
        hour += 12
    elif period == "오전" and hour == 12:
        hour = 0
    try:
        return time(hour, minute), []
    except ValueError:
        return None, [f"유효하지 않은 시간 '{raw}'를 비워 두었습니다."]


def normalize_extracted_payload(payload: Any, original_text: str) -> ExtractedDocument:
    if isinstance(payload, list):
        payload = {"events": payload}
    if not isinstance(payload, dict):
        raise ValueError("AI 응답의 최상위 값은 JSON 객체여야 합니다.")

    data = dict(payload)
    raw_events = data.get("events", data.get("assignments", []))
    if not isinstance(raw_events, list):
        raise ValueError("AI 응답의 events 값은 배열이어야 합니다.")

    normalized_events: list[dict[str, Any]] = []
    for index, raw_event in enumerate(raw_events):
        if not isinstance(raw_event, dict):
            raise ValueError(f"{index + 1}번째 일정이 JSON 객체가 아닙니다.")
        event = dict(raw_event)
        if "due_date" in event and "start_date" not in event:
            event["start_date"] = event.pop("due_date")
        if "due_time" in event and "start_time" not in event:
            event["start_time"] = event.pop("due_time")

        # MVP 화면에서 제외한 항목은 AI가 반환해도 저장 후보에서 비웁니다.
        for unused_field in ("target", "fee", "parent_action", "contact"):
            event[unused_field] = None

        warnings = [str(item)[:500] for item in event.get("warnings", []) if item]
        for field_name in ("start_date", "end_date"):
            normalized, field_warnings = normalize_date(
                event.get(field_name), original_text
            )
            event[field_name] = normalized
            warnings.extend(field_warnings)
        for field_name in ("start_time", "end_time"):
            normalized, field_warnings = normalize_time(event.get(field_name))
            event[field_name] = normalized
            warnings.extend(field_warnings)

        if (
            event["start_date"]
            and event["end_date"]
            and event["end_date"] < event["start_date"]
        ):
            event["end_date"] = None
            warnings.append("종료 날짜가 시작 날짜보다 빨라 종료 날짜를 비워 두었습니다.")
        if not event["start_date"]:
            warnings.append("확정된 시작 날짜가 없습니다. 저장 전에 날짜를 확인해 주세요.")
        if not event.get("title"):
            warnings.append("일정 제목을 찾지 못했습니다. 저장 전에 입력해 주세요.")
        event["warnings"] = list(dict.fromkeys(warnings))
        normalized_events.append(event)

    normalized = {
        "original_text": data.get("original_text"),
        "document_title": data.get("document_title"),
        "document_type": data.get("document_type"),
        "organization": data.get("organization"),
        "grade": data.get("grade"),
        "class_name": data.get("class_name", data.get("class")),
        "events": normalized_events,
        "warnings": [str(item)[:500] for item in data.get("warnings", []) if item],
    }
    if not normalized_events:
        normalized["warnings"].append(
            "분석 결과에서 일정을 찾지 못했습니다. 직접 일정을 추가할 수 있습니다."
        )
    return ExtractedDocument.model_validate(normalized)

import asyncio

import pytest

from app.services.ai.mock import MockDocumentExtractor
from app.services.ai.providers import parse_provider_response
from app.services.errors import AIProcessingError
from app.services.ocr.mock import MockOCRService


def test_mock_ocr_returns_korean_text():
    result = asyncio.run(MockOCRService().extract_text(b"image", "notice.png"))
    assert "현장체험학습" in result.text


def test_mock_ai_returns_multiple_valid_events():
    extraction = asyncio.run(MockDocumentExtractor().extract("2026학년도 안내"))
    assert extraction.document_type == "가정통신문"
    assert len(extraction.events) == 2
    assert all(event.confidence >= 0.9 for event in extraction.events)


def test_malformed_ai_json_is_handled_safely():
    with pytest.raises(AIProcessingError) as error:
        parse_provider_response("not-json", "OCR text")
    assert error.value.code == "AI_RESPONSE_INVALID"


def test_date_without_year_uses_default_2026():
    extraction = parse_provider_response(
        '{"events":[{"title":"신청 마감","start_date":"8월 10일","warnings":[]}]}',
        "참가 신청은 8월 10일까지입니다.",
    )
    assert extraction.events[0].start_date.isoformat() == "2026-08-10"
    assert any("2026년" in warning for warning in extraction.events[0].warnings)


def test_explicit_year_from_image_is_preserved():
    extraction = parse_provider_response(
        '{"events":[{"title":"신청 마감","start_date":"2027-08-10","warnings":[]}]}',
        "2027년 참가 신청은 8월 10일까지입니다.",
    )
    assert extraction.events[0].start_date.isoformat() == "2027-08-10"
    assert not any("고정" in warning for warning in extraction.events[0].warnings)


def test_missing_date_stays_empty_for_user_selection():
    extraction = parse_provider_response(
        '{"events":[{"title":"날짜 미정 행사","start_date":null,"warnings":[]}]}',
        "행사 날짜는 추후 안내합니다.",
    )
    assert extraction.events[0].start_date is None
    assert any("날짜를 확인" in warning for warning in extraction.events[0].warnings)


def test_removed_event_fields_are_cleared_from_ai_response():
    extraction = parse_provider_response(
        """{"events":[{
            "title":"체험학습",
            "target":"1학년",
            "fee":"15000원",
            "parent_action":"동의서 서명",
            "contact":"02-1234-5678",
            "warnings":[]
        }]}""",
        "체험학습 안내",
    )
    event = extraction.events[0]
    assert event.target is None
    assert event.fee is None
    assert event.parent_action is None
    assert event.contact is None

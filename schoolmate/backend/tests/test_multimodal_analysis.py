import asyncio
import base64

import pytest
import httpx

from app.core.config import Settings
from app.services.ai.providers import OpenAIDocumentAnalyzer, _raise_provider_error
from app.services.errors import AIProcessingError
from app.services.factory import build_document_analyzer


class FakeResponse:
    def raise_for_status(self):
        return None

    def json(self):
        return {"choices": [{"message": {"content": '{"document_title":"새 안내문","events":[]}'}}]}


class FakeClient:
    def __init__(self, captured):
        self.captured = captured

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_):
        return None

    async def post(self, url, **kwargs):
        self.captured["url"] = url
        self.captured["payload"] = kwargs["json"]
        return FakeResponse()


def test_openai_analyzer_sends_actual_image_bytes(monkeypatch):
    captured = {}
    monkeypatch.setattr("app.services.ai.providers.httpx.AsyncClient", lambda **_: FakeClient(captured))
    image = b"different-image-bytes"
    result = asyncio.run(OpenAIDocumentAnalyzer(Settings(ai_provider="openai", openai_api_key="test-key")).analyze(image, "image/png"))
    data_url = captured["payload"]["messages"][1]["content"][1]["image_url"]["url"]
    assert base64.b64encode(image).decode() in data_url
    assert result.document_title == "새 안내문"


def test_mock_is_rejected_when_not_explicitly_enabled():
    with pytest.raises(AIProcessingError, match="ENABLE_MOCK_AI"):
        build_document_analyzer(Settings(ai_provider="mock", enable_mock_ai=False))


def test_missing_live_api_key_has_configuration_code():
    with pytest.raises(AIProcessingError) as error:
        build_document_analyzer(
            Settings(ai_provider="gemini", enable_mock_ai=False, gemini_api_key="")
        )
    assert error.value.code == "AI_NOT_CONFIGURED"


def test_mock_is_selected_only_when_explicitly_enabled():
    analyzer = build_document_analyzer(Settings(ai_provider="gemini", enable_mock_ai=True))
    result = asyncio.run(analyzer.analyze(b"any image", "image/png"))
    assert "Mock AI" in result.warnings[0]


def test_api_returns_safe_configuration_error(client, valid_png, monkeypatch):
    settings = Settings(ai_provider="gemini", enable_mock_ai=False, gemini_api_key=None)
    monkeypatch.setattr("app.api.documents.get_settings", lambda: settings)
    response = client.post("/api/documents/analyze", files={"file": ("notice.png", valid_png, "image/png")})
    assert response.status_code == 503
    assert response.json()["error"] == {"code": "AI_NOT_CONFIGURED", "message": "GEMINI_API_KEY가 설정되지 않았습니다."}


def test_two_different_images_produce_different_provider_payloads(monkeypatch):
    captured = []

    class RecordingClient(FakeClient):
        async def post(self, url, **kwargs):
            captured.append(kwargs["json"])
            return FakeResponse()

    monkeypatch.setattr("app.services.ai.providers.httpx.AsyncClient", lambda **_: RecordingClient({}))
    analyzer = OpenAIDocumentAnalyzer(Settings(ai_provider="openai", openai_api_key="test-key"))
    asyncio.run(analyzer.analyze(b"first-image", "image/png"))
    asyncio.run(analyzer.analyze(b"second-image", "image/png"))
    first = captured[0]["messages"][1]["content"][1]["image_url"]["url"]
    second = captured[1]["messages"][1]["content"][1]["image_url"]["url"]
    assert first != second


def test_invalid_api_key_is_classified_as_auth_failure():
    response = httpx.Response(401, request=httpx.Request("POST", "https://example.test"))
    with pytest.raises(AIProcessingError) as error:
        _raise_provider_error("Gemini", httpx.HTTPStatusError("unauthorized", request=response.request, response=response))
    assert error.value.code == "AI_AUTH_FAILED"


def test_provider_timeout_is_classified_safely():
    request = httpx.Request("POST", "https://example.test")
    with pytest.raises(AIProcessingError) as error:
        _raise_provider_error("Gemini", httpx.ReadTimeout("timed out", request=request))
    assert error.value.code == "ANALYSIS_TIMEOUT"

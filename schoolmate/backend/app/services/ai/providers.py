import base64
import json
from typing import Any

import httpx

from app.core.config import Settings
from app.schemas.document import ExtractedDocument
from app.services.ai.base import DocumentAnalyzer, DocumentExtractor
from app.services.ai.prompt import SYSTEM_PROMPT, build_image_prompt, build_user_prompt
from app.services.date_normalizer import normalize_extracted_payload
from app.services.errors import AIProcessingError


def _strip_code_fence(raw: str) -> str:
    value = raw.strip()
    if value.startswith("```"):
        lines = value.splitlines()[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        value = "\n".join(lines).strip()
    return value


def parse_provider_response(raw: str, original_text: str = "") -> ExtractedDocument:
    """Validate the provider JSON before it reaches the API response."""
    try:
        payload: Any = json.loads(_strip_code_fence(raw))
        if not isinstance(payload, dict):
            raise ValueError("The top-level value must be an object.")
        image_text = payload.get("original_text")
        context_text = image_text if isinstance(image_text, str) else original_text
        result = normalize_extracted_payload(payload, context_text)
        clean_text = image_text.strip() if isinstance(image_text, str) and image_text.strip() else None
        return result.model_copy(update={"original_text": clean_text})
    except (json.JSONDecodeError, TypeError, ValueError) as exc:
        raise AIProcessingError("AI 응답 형식을 처리하지 못했습니다.", 502, "AI_RESPONSE_INVALID") from exc


def _raise_provider_error(provider: str, exc: Exception) -> None:
    if isinstance(exc, httpx.TimeoutException):
        raise AIProcessingError(f"{provider} 요청 시간이 초과되었습니다.", 504, "ANALYSIS_TIMEOUT") from exc
    if isinstance(exc, httpx.HTTPStatusError) and exc.response.status_code in {401, 403}:
        raise AIProcessingError(f"{provider} API 인증에 실패했습니다.", 502, "AI_AUTH_FAILED") from exc
    raise AIProcessingError(f"{provider} 이미지 분석에 실패했습니다.", 502, "AI_REQUEST_FAILED") from exc


class OpenAIDocumentExtractor(DocumentExtractor):
    """Legacy text-only adapter kept for future OCR-only workflows."""

    def __init__(self, settings: Settings):
        self.settings = settings

    async def extract(self, text: str) -> ExtractedDocument:
        if not self.settings.openai_api_key:
            raise AIProcessingError("OPENAI_API_KEY가 설정되지 않았습니다.", 503, "AI_NOT_CONFIGURED")
        payload = {
            "model": self.settings.openai_model,
            "response_format": {"type": "json_object"},
            "temperature": 0,
            "messages": [{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": build_user_prompt(text)}],
        }
        try:
            async with httpx.AsyncClient(timeout=self.settings.provider_timeout_seconds) as client:
                response = await client.post("https://api.openai.com/v1/chat/completions", json=payload, headers={"Authorization": f"Bearer {self.settings.openai_api_key}"})
                response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
        except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
            _raise_provider_error("OpenAI", exc)
        return parse_provider_response(content, text)


class GeminiDocumentExtractor(DocumentExtractor):
    """Legacy text-only adapter kept for future OCR-only workflows."""

    def __init__(self, settings: Settings):
        self.settings = settings

    async def extract(self, text: str) -> ExtractedDocument:
        if not self.settings.gemini_api_key:
            raise AIProcessingError("GEMINI_API_KEY가 설정되지 않았습니다.", 503, "AI_NOT_CONFIGURED")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.settings.gemini_model}:generateContent"
        payload = {"systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]}, "contents": [{"role": "user", "parts": [{"text": build_user_prompt(text)}]}], "generationConfig": {"responseMimeType": "application/json", "temperature": 0}}
        try:
            async with httpx.AsyncClient(timeout=self.settings.provider_timeout_seconds) as client:
                response = await client.post(
                    url,
                    json=payload,
                    headers={"x-goog-api-key": self.settings.gemini_api_key},
                )
                response.raise_for_status()
            content = response.json()["candidates"][0]["content"]["parts"][0]["text"]
        except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
            _raise_provider_error("Gemini", exc)
        return parse_provider_response(content, text)


class OpenAIDocumentAnalyzer(DocumentAnalyzer):
    """Sends the uploaded image bytes to OpenAI as a data URL."""

    def __init__(self, settings: Settings):
        self.settings = settings

    async def analyze(self, image_bytes: bytes, mime_type: str) -> ExtractedDocument:
        if not self.settings.openai_api_key:
            raise AIProcessingError("OPENAI_API_KEY가 설정되지 않았습니다.", 503, "AI_NOT_CONFIGURED")
        encoded = base64.b64encode(image_bytes).decode("ascii")
        payload = {
            "model": self.settings.openai_model,
            "response_format": {"type": "json_object"},
            "temperature": 0,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": [{"type": "text", "text": build_image_prompt()}, {"type": "image_url", "image_url": {"url": f"data:{mime_type};base64,{encoded}"}}]},
            ],
        }
        try:
            async with httpx.AsyncClient(timeout=self.settings.provider_timeout_seconds) as client:
                response = await client.post("https://api.openai.com/v1/chat/completions", json=payload, headers={"Authorization": f"Bearer {self.settings.openai_api_key}"})
                response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
        except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
            _raise_provider_error("OpenAI", exc)
        return parse_provider_response(content)


class GeminiDocumentAnalyzer(DocumentAnalyzer):
    """Sends the uploaded image bytes to Gemini as inline image data."""

    def __init__(self, settings: Settings):
        self.settings = settings

    async def analyze(self, image_bytes: bytes, mime_type: str) -> ExtractedDocument:
        if not self.settings.gemini_api_key:
            raise AIProcessingError("GEMINI_API_KEY가 설정되지 않았습니다.", 503, "AI_NOT_CONFIGURED")
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{self.settings.gemini_model}:generateContent"
        payload = {
            "systemInstruction": {"parts": [{"text": SYSTEM_PROMPT}]},
            "contents": [{"role": "user", "parts": [{"text": build_image_prompt()}, {"inline_data": {"mime_type": mime_type, "data": base64.b64encode(image_bytes).decode("ascii")}}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0},
        }
        try:
            async with httpx.AsyncClient(timeout=self.settings.provider_timeout_seconds) as client:
                response = await client.post(
                    url,
                    json=payload,
                    headers={"x-goog-api-key": self.settings.gemini_api_key},
                )
                response.raise_for_status()
            content = response.json()["candidates"][0]["content"]["parts"][0]["text"]
        except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
            _raise_provider_error("Gemini", exc)
        return parse_provider_response(content)


# Existing imports remain valid while new code uses the multimodal analyzers.
OpenAIScheduleExtractor = OpenAIDocumentExtractor
GeminiScheduleExtractor = GeminiDocumentExtractor

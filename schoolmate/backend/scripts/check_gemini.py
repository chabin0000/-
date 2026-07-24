"""Safely verify Gemini connectivity without printing the API key."""

import asyncio
from typing import Any

import httpx

from app.core.config import Settings


def _safe_google_error(response: httpx.Response, api_key: str) -> str:
    try:
        payload: Any = response.json()
        error = payload.get("error", {}) if isinstance(payload, dict) else {}
        message = str(error.get("message") or "Google API returned an error.")
    except ValueError:
        message = "Google API returned a non-JSON error."
    return message.replace(api_key, "[REDACTED]")


async def main() -> int:
    settings = Settings()
    api_key = settings.gemini_api_key or ""
    print(f"Gemini key loaded: {bool(api_key)}")
    print(f"Gemini key length: {len(api_key)}")
    print(f"Gemini model: {settings.gemini_model}")
    if not api_key:
        print("Gemini text test: failed (AI_NOT_CONFIGURED)")
        return 1

    try:
        async with httpx.AsyncClient(timeout=settings.provider_timeout_seconds) as client:
            models_response = await client.get(
                "https://generativelanguage.googleapis.com/v1beta/models",
                headers={"x-goog-api-key": api_key},
            )
            print(f"Models API status: {models_response.status_code}")
            if models_response.is_error:
                print(f"Safe message: {_safe_google_error(models_response, api_key)}")
                return 1

            models_payload = models_response.json()
            available = [
                item["name"].removeprefix("models/")
                for item in models_payload.get("models", [])
                if "generateContent" in item.get("supportedGenerationMethods", [])
            ]
            print(f"Configured model available: {settings.gemini_model in available}")
            print(f"Available generateContent models: {', '.join(available)}")

            response = await client.post(
                "https://generativelanguage.googleapis.com/v1beta/models/"
                f"{settings.gemini_model}:generateContent",
                headers={"x-goog-api-key": api_key},
                json={
                    "contents": [
                        {
                            "parts": [
                                {
                                    "text": (
                                        "Reply with exactly CONNECTION_OK. "
                                        "This is a connection test."
                                    )
                                }
                            ]
                        }
                    ]
                },
            )
    except httpx.TimeoutException:
        print("Gemini text test: failed (ANALYSIS_TIMEOUT)")
        return 1
    except httpx.HTTPError:
        print("Gemini text test: failed (NETWORK_ERROR)")
        return 1

    print(f"Generate API status: {response.status_code}")
    if response.is_error:
        print(f"Safe message: {_safe_google_error(response, api_key)}")
        return 1

    payload = response.json()
    text = payload["candidates"][0]["content"]["parts"][0]["text"].strip()
    print(f"Gemini text test: {'success' if 'CONNECTION_OK' in text else 'unexpected response'}")
    return 0 if "CONNECTION_OK" in text else 1


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))

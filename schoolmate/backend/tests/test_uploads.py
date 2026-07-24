from tests.conftest import make_png


def test_legacy_mock_analysis_returns_valid_result(client, valid_png):
    response = client.post(
        "/api/uploads/analyze",
        files={"file": ("notice.png", valid_png, "image/png")},
    )
    assert response.status_code == 200
    body = response.json()
    assert len(body["assignments"]) == 2
    assert body["assignments"][0]["reminder_type"] == "day_before"


def test_unsupported_file_is_rejected(client):
    response = client.post(
        "/api/documents/analyze",
        files={"file": ("notes.txt", b"hello", "text/plain")},
    )
    assert response.status_code == 415
    assert response.json()["error"]["code"] == "INVALID_IMAGE"
    assert "JPG" in response.json()["error"]["message"]


def test_spoofed_image_magic_bytes_are_rejected(client):
    response = client.post(
        "/api/documents/analyze",
        files={"file": ("fake.png", b"not-a-real-image", "image/png")},
    )
    assert response.status_code == 415


def test_extension_and_mime_must_match_content(client, valid_png):
    response = client.post(
        "/api/documents/analyze",
        files={"file": ("fake.jpg", valid_png, "image/jpeg")},
    )
    assert response.status_code == 415


def test_too_large_image_is_rejected_before_decoding(client, valid_png):
    oversized = valid_png + (b"x" * (1024 * 1024))
    response = client.post(
        "/api/documents/analyze",
        files={"file": ("large.png", oversized, "image/png")},
    )
    assert response.status_code == 413


def test_too_small_image_is_rejected(client):
    response = client.post(
        "/api/documents/analyze",
        files={"file": ("small.png", make_png(100, 100), "image/png")},
    )
    assert response.status_code == 422


def test_uploaded_path_is_reduced_to_safe_filename(client, valid_png):
    response = client.post(
        "/api/documents/analyze",
        files={"file": ("../../private/notice.png", valid_png, "image/png")},
    )
    assert response.status_code == 201
    assert response.json()["document"]["original_file_name"] == "notice.png"

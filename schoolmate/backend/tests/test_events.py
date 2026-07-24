def test_event_crud(client, event_payload):
    created = client.post("/api/events", json=event_payload)
    assert created.status_code == 201
    event_id = created.json()["id"]

    assert len(client.get("/api/events").json()) == 1
    assert client.get(f"/api/events/{event_id}").json()["title"] == "탐구 보고서 제출"

    updated = client.put(
        f"/api/events/{event_id}",
        json={"title": "수정된 탐구 보고서", "reminder_type": "same_day"},
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "수정된 탐구 보고서"
    assert updated.json()["reminder_type"] == "same_day"

    assert client.delete(f"/api/events/{event_id}").status_code == 204
    assert client.get(f"/api/events/{event_id}").status_code == 404


def test_bulk_event_creation_is_atomic(client, event_payload):
    second = {**event_payload, "title": "두 번째 일정", "start_date": None}
    response = client.post("/api/events/bulk", json={"events": [event_payload, second]})
    assert response.status_code == 201
    assert response.json()["created_count"] == 2
    assert len(client.get("/api/events").json()) == 2


def test_bulk_rolls_back_when_one_document_reference_is_invalid(client, event_payload):
    invalid = {**event_payload, "title": "잘못된 문서 일정", "document_id": 999}
    response = client.post("/api/events/bulk", json={"events": [event_payload, invalid]})
    assert response.status_code == 404
    assert client.get("/api/events").json() == []


def test_missing_document_reference_is_rejected(client, event_payload):
    event_payload["document_id"] = 999
    response = client.post("/api/events", json=event_payload)
    assert response.status_code == 404
    assert client.get("/api/events").json() == []


def test_invalid_date_range_is_rejected(client, event_payload):
    event_payload["end_date"] = "2026-08-01"
    assert client.post("/api/events", json=event_payload).status_code == 422

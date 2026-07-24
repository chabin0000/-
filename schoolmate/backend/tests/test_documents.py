def analyze(client, image):
    return client.post(
        "/api/documents/analyze",
        files={"file": ("notice.png", image, "image/png")},
    )


def test_analysis_saves_document_but_not_candidate_events(client, valid_png):
    response = analyze(client, valid_png)
    assert response.status_code == 201
    body = response.json()
    assert body["document"]["analysis_status"] == "completed"
    assert body["document"]["extracted_event_count"] == 2
    assert body["document"]["saved_event_count"] == 0
    assert len(body["events"]) == 2
    assert client.get("/api/events").json() == []

    documents = client.get("/api/documents").json()
    assert len(documents) == 1
    assert documents[0]["original_text"]
    assert len(documents[0]["analysis_events"]) == 2


def test_document_metadata_update_and_reanalysis(client, valid_png):
    document_id = analyze(client, valid_png).json()["document"]["id"]
    updated = client.put(
        f"/api/documents/{document_id}",
        json={"document_title": "수정한 안내문", "class_name": "3반"},
    )
    assert updated.status_code == 200
    assert updated.json()["document_title"] == "수정한 안내문"
    assert updated.json()["class_name"] == "3반"

    reanalyzed = client.post(f"/api/documents/{document_id}/reanalyze")
    assert reanalyzed.status_code == 200
    assert len(reanalyzed.json()["events"]) == 2


def test_document_detail_contains_only_confirmed_events(client, valid_png):
    result = analyze(client, valid_png).json()
    document_id = result["document"]["id"]
    candidate = result["events"][0]
    candidate["document_id"] = document_id
    created = client.post("/api/events", json=candidate)
    assert created.status_code == 201

    detail = client.get(f"/api/documents/{document_id}")
    assert detail.status_code == 200
    assert detail.json()["saved_event_count"] == 1
    assert len(detail.json()["events"]) == 1


def test_document_delete_keeps_confirmed_event_but_removes_link(client, valid_png):
    result = analyze(client, valid_png).json()
    document_id = result["document"]["id"]
    candidate = result["events"][0]
    candidate["document_id"] = document_id
    event_id = client.post("/api/events", json=candidate).json()["id"]

    assert client.delete(f"/api/documents/{document_id}").status_code == 204
    remaining = client.get(f"/api/events/{event_id}")
    assert remaining.status_code == 200
    assert remaining.json()["document_id"] is None


def test_end_to_end_analyze_select_one_save_and_calendar_query(client, valid_png):
    """분석 후보 둘 중 사용자가 고른 하나만 확정 일정이 되는 전체 흐름입니다."""
    analysis = analyze(client, valid_png)
    assert analysis.status_code == 201
    result = analysis.json()
    document_id = result["document"]["id"]
    assert len(result["events"]) == 2
    assert client.get("/api/events").json() == []

    selected = {**result["events"][0], "document_id": document_id}
    saved = client.post("/api/events/bulk", json={"events": [selected]})
    assert saved.status_code == 201
    assert saved.json()["created_count"] == 1

    calendar_events = client.get("/api/events").json()
    assert len(calendar_events) == 1
    assert calendar_events[0]["title"] == selected["title"]
    detail = client.get(f"/api/documents/{document_id}").json()
    assert detail["extracted_event_count"] == 2
    assert detail["saved_event_count"] == 1

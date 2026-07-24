def test_assignment_crud(client, assignment_payload):
    created = client.post("/api/assignments", json=assignment_payload)
    assert created.status_code == 201
    item_id = created.json()["id"]
    assert len(client.get("/api/assignments").json()) == 1
    assert client.get(f"/api/assignments/{item_id}").json()["title"] == "문제지 제출"

    updated = client.put(
        f"/api/assignments/{item_id}",
        json={**assignment_payload, "title": "수학 문제지 제출"},
    )
    assert updated.json()["title"] == "수학 문제지 제출"
    assert client.delete(f"/api/assignments/{item_id}").status_code == 204
    assert client.get(f"/api/assignments/{item_id}").status_code == 404


def test_invalid_assignment_is_rejected(client, assignment_payload):
    assignment_payload["title"] = ""
    assert client.post("/api/assignments", json=assignment_payload).status_code == 422

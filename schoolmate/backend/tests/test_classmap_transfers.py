from fastapi.testclient import TestClient

from app.main import app


client = TestClient(app)


def test_create_transfer_requires_a_firebase_identity():
    response = client.post(
        "/api/classmap-transfers",
        json={"class_id": "grade-1-class-2"},
    )

    assert response.status_code == 401
    assert response.json()["error"]["code"] == "AUTH_REQUIRED"


def test_transfer_round_trip_is_owned_and_consumed_once():
    created = client.post(
        "/api/classmap-transfers",
        headers={"Authorization": "Bearer test:student-1"},
        json={"class_id": "grade-1-class-2"},
    )

    assert created.status_code == 201
    handoff = created.json()
    assert handoff["transfer_id"]
    assert handoff["transfer_token"]
    assert "/upload?" in handoff["schoolmate_url"]

    submitted = client.post(
        f"/api/classmap-transfers/{handoff['transfer_id']}/submit",
        json={
            "transfer_token": handoff["transfer_token"],
            "items": [
                {
                    "title": "과학 탐구 보고서",
                    "subject": "과학",
                    "description": "자료를 정리해 제출",
                    "due_date": "2026-07-30",
                    "target": "personal",
                },
                {
                    "title": "영어 발표",
                    "subject": "영어",
                    "description": "",
                    "due_date": "2026-08-02",
                    "target": "proposal",
                },
            ],
        },
    )
    assert submitted.status_code == 200

    consumed = client.post(
        f"/api/classmap-transfers/{handoff['transfer_id']}/consume",
        headers={"Authorization": "Bearer test:student-1"},
    )
    assert consumed.status_code == 200
    assert consumed.json()["class_id"] == "grade-1-class-2"
    assert [item["target"] for item in consumed.json()["items"]] == [
        "personal",
        "proposal",
    ]

    duplicate = client.post(
        f"/api/classmap-transfers/{handoff['transfer_id']}/consume",
        headers={"Authorization": "Bearer test:student-1"},
    )
    assert duplicate.status_code == 409


def test_transfer_rejects_a_wrong_token_and_wrong_owner():
    created = client.post(
        "/api/classmap-transfers",
        headers={"Authorization": "Bearer test:student-1"},
        json={"class_id": "grade-1-class-2"},
    ).json()

    wrong_token = client.post(
        f"/api/classmap-transfers/{created['transfer_id']}/submit",
        json={
            "transfer_token": "not-the-token-but-long-enough-12345",
            "items": [
                {
                    "title": "과학",
                    "subject": "",
                    "description": "",
                    "due_date": "2026-07-30",
                    "target": "personal",
                }
            ],
        },
    )
    assert wrong_token.status_code == 403

    owner_submit = client.post(
        f"/api/classmap-transfers/{created['transfer_id']}/submit",
        json={
            "transfer_token": created["transfer_token"],
            "items": [
                {
                    "title": "과학",
                    "subject": "",
                    "description": "",
                    "due_date": "2026-07-30",
                    "target": "personal",
                }
            ],
        },
    )
    assert owner_submit.status_code == 200

    wrong_owner = client.post(
        f"/api/classmap-transfers/{created['transfer_id']}/consume",
        headers={"Authorization": "Bearer test:student-2"},
    )
    assert wrong_owner.status_code == 403

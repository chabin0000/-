from __future__ import annotations

import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from threading import Lock
from typing import Literal
from urllib.parse import urlencode
from uuid import uuid4

from fastapi import APIRouter, Header, status
from pydantic import BaseModel, Field

from app.core.config import get_settings
from app.services.errors import ServiceError


router = APIRouter(prefix="/classmap-transfers", tags=["classmap-transfers"])
CLASS_ID_PATTERN = r"^grade-[1-3]-class-(?:[1-9]|1[0-2])$"
TRANSFER_TTL = timedelta(minutes=30)


class CreateTransferInput(BaseModel):
    class_id: str = Field(pattern=CLASS_ID_PATTERN)


class TransferItem(BaseModel):
    title: str = Field(min_length=1, max_length=80)
    subject: str = Field(default="", max_length=40)
    description: str = Field(default="", max_length=1000)
    start_date: str | None = Field(
        default=None,
        pattern=r"^\d{4}-\d{2}-\d{2}$",
    )
    due_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    target: Literal["personal", "proposal"]


class SubmitTransferInput(BaseModel):
    transfer_token: str = Field(min_length=16, max_length=200)
    items: list[TransferItem] = Field(min_length=1, max_length=10)


class MemoryTransferStore:
    def __init__(self):
        self.records: dict[str, dict] = {}
        self.lock = Lock()

    def create(self, transfer_id: str, record: dict) -> None:
        with self.lock:
            self.records[transfer_id] = record

    def submit(self, transfer_id: str, token_hash: str, items: list[dict]) -> None:
        with self.lock:
            record = self.records.get(transfer_id)
            _validate_submission(record, token_hash)
            record["items"] = items
            record["status"] = "ready"

    def consume(self, transfer_id: str, owner_uid: str) -> dict:
        with self.lock:
            record = self.records.get(transfer_id)
            _validate_consumption(record, owner_uid)
            record["status"] = "consumed"
            return {**record}


class FirestoreTransferStore:
    def __init__(self):
        import firebase_admin
        from firebase_admin import firestore

        settings = get_settings()
        if not firebase_admin._apps:
            firebase_admin.initialize_app(options={"projectId": settings.firebase_project_id})
        self.client = firestore.client()
        self.firestore = firestore

    def create(self, transfer_id: str, record: dict) -> None:
        self.client.collection("classMapTransfers").document(transfer_id).create(record)

    def submit(self, transfer_id: str, token_hash: str, items: list[dict]) -> None:
        reference = self.client.collection("classMapTransfers").document(transfer_id)
        transaction = self.client.transaction()

        @self.firestore.transactional
        def update(current_transaction):
            snapshot = reference.get(transaction=current_transaction)
            record = snapshot.to_dict() if snapshot.exists else None
            _validate_submission(record, token_hash)
            current_transaction.update(
                reference,
                {"items": items, "status": "ready", "submitted_at": _now()},
            )

        update(transaction)

    def consume(self, transfer_id: str, owner_uid: str) -> dict:
        reference = self.client.collection("classMapTransfers").document(transfer_id)
        transaction = self.client.transaction()

        @self.firestore.transactional
        def update(current_transaction):
            snapshot = reference.get(transaction=current_transaction)
            record = snapshot.to_dict() if snapshot.exists else None
            _validate_consumption(record, owner_uid)
            current_transaction.update(
                reference,
                {"status": "consumed", "consumed_at": _now()},
            )
            return record

        return update(transaction)


_memory_store = MemoryTransferStore()
_firestore_store: FirestoreTransferStore | None = None


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _hash_token(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def _is_expired(record: dict) -> bool:
    expires_at = record["expires_at"]
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    return expires_at <= _now()


def _validate_submission(record: dict | None, token_hash: str) -> None:
    if not record or not secrets.compare_digest(record["token_hash"], token_hash):
        raise ServiceError("유효하지 않은 전송 정보입니다.", 403, "INVALID_TRANSFER")
    if _is_expired(record):
        raise ServiceError("전송 시간이 만료되었습니다.", 410, "TRANSFER_EXPIRED")
    if record["status"] != "pending":
        raise ServiceError("이미 처리된 전송입니다.", 409, "TRANSFER_ALREADY_USED")


def _validate_consumption(record: dict | None, owner_uid: str) -> None:
    if not record or record["owner_uid"] != owner_uid:
        raise ServiceError("이 전송을 열 권한이 없습니다.", 403, "TRANSFER_FORBIDDEN")
    if _is_expired(record):
        raise ServiceError("전송 시간이 만료되었습니다.", 410, "TRANSFER_EXPIRED")
    if record["status"] != "ready":
        raise ServiceError("이미 처리되었거나 준비되지 않은 전송입니다.", 409, "TRANSFER_NOT_READY")


def _store():
    global _firestore_store
    if get_settings().app_env == "test":
        return _memory_store
    if _firestore_store is None:
        _firestore_store = FirestoreTransferStore()
    return _firestore_store


def _firebase_uid(authorization: str | None) -> str:
    if not authorization or not authorization.startswith("Bearer "):
        raise ServiceError("Firebase 로그인이 필요합니다.", 401, "AUTH_REQUIRED")

    token = authorization.removeprefix("Bearer ").strip()
    settings = get_settings()
    if settings.app_env == "test" and token.startswith("test:"):
        return token.removeprefix("test:")

    try:
        import firebase_admin
        from firebase_admin import auth

        if not firebase_admin._apps:
            firebase_admin.initialize_app(
                options={"projectId": settings.firebase_project_id},
            )
        decoded = auth.verify_id_token(token, check_revoked=True)
        return str(decoded["uid"])
    except Exception as error:
        raise ServiceError(
            "Firebase 로그인을 확인할 수 없습니다.",
            401,
            "AUTH_INVALID",
        ) from error


@router.post("", status_code=status.HTTP_201_CREATED)
def create_transfer(
    data: CreateTransferInput,
    authorization: str | None = Header(default=None),
):
    owner_uid = _firebase_uid(authorization)
    settings = get_settings()
    transfer_id = str(uuid4())
    transfer_token = secrets.token_urlsafe(32)
    expires_at = _now() + TRANSFER_TTL
    _store().create(
        transfer_id,
        {
            "owner_uid": owner_uid,
            "class_id": data.class_id,
            "token_hash": _hash_token(transfer_token),
            "status": "pending",
            "items": [],
            "created_at": _now(),
            "expires_at": expires_at,
        },
    )
    query = urlencode(
        {
            "transfer": transfer_id,
            "token": transfer_token,
            "return": settings.classmap_return_url,
            "class": data.class_id,
        }
    )
    return {
        "transfer_id": transfer_id,
        "transfer_token": transfer_token,
        "expires_at": expires_at.isoformat(),
        "schoolmate_url": f"{settings.schoolmate_frontend_url.rstrip('/')}/upload?{query}",
    }


@router.post("/{transfer_id}/submit")
def submit_transfer(transfer_id: str, data: SubmitTransferInput):
    _store().submit(
        transfer_id,
        _hash_token(data.transfer_token),
        [item.model_dump() for item in data.items],
    )
    return {"status": "ready"}


@router.post("/{transfer_id}/consume")
def consume_transfer(
    transfer_id: str,
    authorization: str | None = Header(default=None),
):
    owner_uid = _firebase_uid(authorization)
    record = _store().consume(transfer_id, owner_uid)
    return {
        "transfer_id": transfer_id,
        "class_id": record["class_id"],
        "items": record["items"],
    }

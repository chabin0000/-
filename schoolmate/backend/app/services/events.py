from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.document import Document
from app.models.event import Event
from app.schemas.event import EventCreate, EventUpdate
from app.services.errors import ServiceError


def list_events(
    db: Session,
    document_id: int | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    subject: str | None = None,
) -> list[Event]:
    statement = select(Event)
    if document_id is not None:
        statement = statement.where(Event.document_id == document_id)
    if start_date is not None:
        statement = statement.where(Event.start_date >= start_date)
    if end_date is not None:
        statement = statement.where(Event.start_date <= end_date)
    if subject:
        statement = statement.where(Event.subject == subject)
    statement = statement.order_by(Event.start_date, Event.start_time, Event.created_at)
    return list(db.scalars(statement).all())


def get_event(db: Session, event_id: int) -> Event | None:
    return db.get(Event, event_id)


def _check_document(db: Session, document_id: int | None) -> None:
    if document_id is not None and db.get(Document, document_id) is None:
        raise ServiceError("연결할 분석 문서를 찾을 수 없습니다.", 404)


def create_event(db: Session, data: EventCreate, *, commit: bool = True) -> Event:
    _check_document(db, data.document_id)
    event = Event(**data.model_dump())
    db.add(event)
    if commit:
        db.commit()
        db.refresh(event)
    else:
        db.flush()
    return event


def create_events_bulk(db: Session, items: list[EventCreate]) -> list[Event]:
    try:
        events = [create_event(db, item, commit=False) for item in items]
        db.commit()
        for event in events:
            db.refresh(event)
        return events
    except Exception:
        db.rollback()
        raise


def update_event(db: Session, event: Event, data: EventUpdate) -> Event:
    changes = data.model_dump(exclude_unset=True)
    candidate_data = {
        field_name: getattr(event, field_name)
        for field_name in EventCreate.model_fields
    }
    candidate_data.update(changes)
    validated = EventCreate.model_validate(candidate_data)
    _check_document(db, validated.document_id)
    for field_name, value in changes.items():
        setattr(event, field_name, value)
    db.commit()
    db.refresh(event)
    return event


def delete_event(db: Session, event: Event) -> None:
    db.delete(event)
    db.commit()

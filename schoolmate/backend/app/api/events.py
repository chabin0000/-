from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.event import (
    EventBulkCreate,
    EventBulkResponse,
    EventCreate,
    EventRead,
    EventUpdate,
)
from app.services import events as service

router = APIRouter(prefix="/events", tags=["events"])


@router.get("", response_model=list[EventRead])
def list_items(
    document_id: int | None = Query(default=None, ge=1),
    start_date: date | None = None,
    end_date: date | None = None,
    subject: str | None = None,
    db: Session = Depends(get_db),
):
    return service.list_events(db, document_id, start_date, end_date, subject)


@router.post("/bulk", response_model=EventBulkResponse, status_code=status.HTTP_201_CREATED)
def create_bulk(data: EventBulkCreate, db: Session = Depends(get_db)):
    events = service.create_events_bulk(db, data.events)
    return EventBulkResponse(events=events, created_count=len(events))


@router.get("/{event_id}", response_model=EventRead)
def get_item(event_id: int, db: Session = Depends(get_db)):
    event = service.get_event(db, event_id)
    if event is None:
        raise HTTPException(404, "일정을 찾을 수 없습니다.")
    return event


@router.post("", response_model=EventRead, status_code=status.HTTP_201_CREATED)
def create_item(data: EventCreate, db: Session = Depends(get_db)):
    return service.create_event(db, data)


@router.put("/{event_id}", response_model=EventRead)
def update_item(event_id: int, data: EventUpdate, db: Session = Depends(get_db)):
    event = service.get_event(db, event_id)
    if event is None:
        raise HTTPException(404, "일정을 찾을 수 없습니다.")
    return service.update_event(db, event, data)


@router.delete("/{event_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(event_id: int, db: Session = Depends(get_db)):
    event = service.get_event(db, event_id)
    if event is None:
        raise HTTPException(404, "일정을 찾을 수 없습니다.")
    service.delete_event(db, event)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

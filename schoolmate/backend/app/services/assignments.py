from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.assignment import Assignment
from app.schemas.assignment import AssignmentCreate, AssignmentUpdate


def list_assignments(db: Session) -> list[Assignment]:
    return list(db.scalars(select(Assignment).order_by(Assignment.due_date, Assignment.due_time)).all())


def get_assignment(db: Session, assignment_id: int) -> Assignment | None:
    return db.get(Assignment, assignment_id)


def create_assignment(db: Session, data: AssignmentCreate) -> Assignment:
    item = Assignment(**data.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def update_assignment(db: Session, item: Assignment, data: AssignmentUpdate) -> Assignment:
    for key, value in data.model_dump().items():
        setattr(item, key, value)
    db.commit()
    db.refresh(item)
    return item


def delete_assignment(db: Session, item: Assignment) -> None:
    db.delete(item)
    db.commit()

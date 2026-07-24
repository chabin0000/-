"""초기 MVP의 Assignment API입니다. 새 기능은 /events API를 사용합니다."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.db.session import get_db
from app.schemas.assignment import AssignmentCreate, AssignmentRead, AssignmentUpdate
from app.services import assignments as service

router = APIRouter(prefix="/assignments", tags=["legacy-assignments"])


@router.get("", response_model=list[AssignmentRead])
def list_items(db: Session = Depends(get_db)):
    return service.list_assignments(db)


@router.get("/{assignment_id}", response_model=AssignmentRead)
def get_item(assignment_id: int, db: Session = Depends(get_db)):
    item = service.get_assignment(db, assignment_id)
    if item is None:
        raise HTTPException(404, "일정을 찾을 수 없습니다.")
    return item


@router.post("", response_model=AssignmentRead, status_code=status.HTTP_201_CREATED)
def create_item(data: AssignmentCreate, db: Session = Depends(get_db)):
    return service.create_assignment(db, data)


@router.put("/{assignment_id}", response_model=AssignmentRead)
def update_item(
    assignment_id: int, data: AssignmentUpdate, db: Session = Depends(get_db)
):
    item = service.get_assignment(db, assignment_id)
    if item is None:
        raise HTTPException(404, "일정을 찾을 수 없습니다.")
    return service.update_assignment(db, item, data)


@router.delete("/{assignment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_item(assignment_id: int, db: Session = Depends(get_db)):
    item = service.get_assignment(db, assignment_id)
    if item is None:
        raise HTTPException(404, "일정을 찾을 수 없습니다.")
    service.delete_assignment(db, item)
    return Response(status_code=status.HTTP_204_NO_CONTENT)

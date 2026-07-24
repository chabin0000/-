from datetime import datetime, timedelta

from app.models.assignment import Assignment
from app.models.event import Event


def _calculate(due: datetime, reminder_type: str) -> datetime | None:
    if reminder_type == "none":
        return None
    if reminder_type == "day_before":
        return due - timedelta(days=1)
    return due


def calculate_reminder_at(assignment: Assignment) -> datetime | None:
    """기존 Assignment 알림 시각을 계산합니다."""

    due = datetime.combine(assignment.due_date, assignment.due_time or datetime.min.time())
    return _calculate(due, assignment.reminder_type)


def calculate_event_reminder_at(event: Event) -> datetime | None:
    """나중에 푸시·이메일 발송기가 사용할 Event 알림 시각을 계산합니다."""

    if event.start_date is None:
        return None
    due = datetime.combine(event.start_date, event.start_time or datetime.min.time())
    return _calculate(due, event.reminder_type)

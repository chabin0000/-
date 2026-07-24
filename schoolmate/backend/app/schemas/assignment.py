from datetime import date, datetime, time
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

ReminderType = Literal["none", "same_day", "day_before"]


class AssignmentBase(BaseModel):
    subject: str = Field(min_length=1, max_length=100)
    title: str = Field(min_length=1, max_length=200)
    due_date: date
    due_time: time | None = None
    description: str | None = Field(default=None, max_length=3000)
    materials: str | None = Field(default=None, max_length=1000)
    reminder_type: ReminderType = "none"
    original_text: str | None = None
    source_image_name: str | None = Field(default=None, max_length=255)

    @field_validator("subject", "title")
    @classmethod
    def strip_required(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("빈 값은 사용할 수 없습니다.")
        return value.strip()


class AssignmentCreate(AssignmentBase):
    pass


class AssignmentUpdate(AssignmentBase):
    pass


class AssignmentRead(AssignmentBase):
    id: int
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class AnalyzedAssignment(BaseModel):
    subject: str | None = None
    title: str | None = None
    due_date: date | None = None
    due_time: time | None = None
    description: str | None = None
    materials: str | None = None
    reminder_type: ReminderType = "none"
    confidence: float = Field(default=0, ge=0, le=1)
    warnings: list[str] = Field(default_factory=list)


class AnalyzeResponse(BaseModel):
    original_text: str
    source_image_name: str
    assignments: list[AnalyzedAssignment]

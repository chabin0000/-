from datetime import date, datetime, time
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

ReminderType = Literal["none", "same_day", "day_before"]


class EventFields(BaseModel):
    document_id: int | None = Field(default=None, ge=1)
    subject: str | None = Field(default=None, max_length=100)
    title: str = Field(min_length=1, max_length=250)
    start_date: date | None = None
    end_date: date | None = None
    start_time: time | None = None
    end_time: time | None = None
    location: str | None = Field(default=None, max_length=300)
    materials: str | None = Field(default=None, max_length=3000)
    target: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    student_action: str | None = Field(default=None, max_length=3000)
    parent_action: str | None = Field(default=None, max_length=3000)
    fee: str | None = Field(default=None, max_length=200)
    contact: str | None = Field(default=None, max_length=300)
    reminder_type: ReminderType = "none"
    confidence: float | None = Field(default=None, ge=0, le=1)
    warnings: list[str] = Field(default_factory=list)

    @field_validator(
        "subject", "location", "materials", "target", "description", "student_action",
        "parent_action", "fee", "contact", mode="before"
    )
    @classmethod
    def blank_to_none(cls, value: object) -> object:
        return None if isinstance(value, str) and not value.strip() else value

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("일정 제목을 입력해 주세요.")
        return value.strip()

    @model_validator(mode="after")
    def validate_range(self):
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("종료 날짜는 시작 날짜보다 빠를 수 없습니다.")
        if (
            self.start_date and self.end_date and self.start_date == self.end_date
            and self.start_time and self.end_time and self.end_time < self.start_time
        ):
            raise ValueError("종료 시간은 시작 시간보다 빠를 수 없습니다.")
        return self


class EventCreate(EventFields):
    pass


class EventUpdate(BaseModel):
    document_id: int | None = Field(default=None, ge=1)
    subject: str | None = Field(default=None, max_length=100)
    title: str | None = Field(default=None, min_length=1, max_length=250)
    start_date: date | None = None
    end_date: date | None = None
    start_time: time | None = None
    end_time: time | None = None
    location: str | None = Field(default=None, max_length=300)
    materials: str | None = Field(default=None, max_length=3000)
    target: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    student_action: str | None = Field(default=None, max_length=3000)
    parent_action: str | None = Field(default=None, max_length=3000)
    fee: str | None = Field(default=None, max_length=200)
    contact: str | None = Field(default=None, max_length=300)
    reminder_type: ReminderType | None = None
    confidence: float | None = Field(default=None, ge=0, le=1)
    warnings: list[str] | None = None


class EventRead(EventFields):
    id: int
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class EventCandidate(BaseModel):
    subject: str | None = Field(default=None, max_length=100)
    title: str | None = Field(default=None, max_length=250)
    start_date: date | None = None
    end_date: date | None = None
    start_time: time | None = None
    end_time: time | None = None
    location: str | None = Field(default=None, max_length=300)
    materials: str | None = Field(default=None, max_length=3000)
    target: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=5000)
    student_action: str | None = Field(default=None, max_length=3000)
    parent_action: str | None = Field(default=None, max_length=3000)
    fee: str | None = Field(default=None, max_length=200)
    contact: str | None = Field(default=None, max_length=300)
    reminder_type: ReminderType = "none"
    confidence: float = Field(default=0, ge=0, le=1)
    warnings: list[str] = Field(default_factory=list)


class EventBulkCreate(BaseModel):
    events: list[EventCreate] = Field(min_length=1, max_length=100)


class EventBulkResponse(BaseModel):
    events: list[EventRead]
    created_count: int

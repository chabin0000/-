from __future__ import annotations

from datetime import datetime, timezone
from typing import TYPE_CHECKING, Any

from sqlalchemy import DateTime, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.session import Base

if TYPE_CHECKING:
    from app.models.event import Event


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Document(Base):
    """업로드된 원문과 분석 기록입니다. 후보 일정은 Event가 아닌 JSON으로 보관합니다."""

    __tablename__ = "documents"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    original_file_name: Mapped[str] = mapped_column(String(255))
    stored_file_name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    document_title: Mapped[str | None] = mapped_column(String(300), nullable=True)
    document_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    organization: Mapped[str | None] = mapped_column(String(200), nullable=True)
    grade: Mapped[str | None] = mapped_column(String(50), nullable=True)
    class_name: Mapped[str | None] = mapped_column(String(50), nullable=True)
    original_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    analysis_status: Mapped[str] = mapped_column(String(30), default="processing", index=True)
    warnings: Mapped[list[str]] = mapped_column(JSON, default=list)
    analysis_events: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list)
    extracted_event_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )

    events: Mapped[list[Event]] = relationship(
        back_populates="document", passive_deletes=True, order_by="Event.start_date"
    )

    @property
    def saved_event_count(self) -> int:
        return len(self.events)

    @property
    def source_image_name(self) -> str:
        """초기 프론트엔드가 사용하던 필드 이름을 계속 지원합니다."""

        return self.original_file_name

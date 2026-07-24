from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.event import EventCandidate, EventRead


class ExtractedDocument(BaseModel):
    original_text: str | None = Field(default=None, max_length=30000)
    document_title: str | None = Field(default=None, max_length=300)
    document_type: str | None = Field(default=None, max_length=100)
    organization: str | None = Field(default=None, max_length=200)
    grade: str | None = Field(default=None, max_length=50)
    class_name: str | None = Field(default=None, max_length=50)
    events: list[EventCandidate] = Field(default_factory=list, max_length=100)
    warnings: list[str] = Field(default_factory=list)


class DocumentRead(BaseModel):
    id: int
    original_file_name: str
    source_image_name: str
    document_title: str | None
    document_type: str | None
    organization: str | None
    grade: str | None
    class_name: str | None
    original_text: str | None
    analysis_status: str
    warnings: list[str]
    analysis_events: list[EventCandidate]
    extracted_event_count: int
    saved_event_count: int
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class DocumentDetail(DocumentRead):
    events: list[EventRead] = Field(default_factory=list)


class DocumentUpdate(BaseModel):
    document_title: str | None = Field(default=None, max_length=300)
    document_type: str | None = Field(default=None, max_length=100)
    organization: str | None = Field(default=None, max_length=200)
    grade: str | None = Field(default=None, max_length=50)
    class_name: str | None = Field(default=None, max_length=50)
    warnings: list[str] | None = None


class AnalyzeResponse(BaseModel):
    document: DocumentRead
    events: list[EventCandidate]
    warnings: list[str] = Field(default_factory=list)
    analysis_provider: str
    analysis_mode: str

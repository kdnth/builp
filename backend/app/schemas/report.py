from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

ReportKind = Literal["problem", "question", "idea"]
ReportStatus = Literal["new", "working", "done"]


class ReportCreate(BaseModel):
    kind: ReportKind = "problem"
    message: str = Field(min_length=1, max_length=4000)
    contact_email: str | None = Field(default=None, max_length=254)
    page: str | None = Field(default=None, max_length=300)
    page_detail: str | None = Field(default=None, max_length=500)
    error_detail: str | None = Field(default=None, max_length=8000)
    job_id: str | None = Field(default=None, max_length=64)

    @field_validator(
        "message",
        "contact_email",
        "page",
        "page_detail",
        "error_detail",
        "job_id",
        mode="before",
    )
    @classmethod
    def _strip(cls, value: object) -> object:
        # Postgres cannot store a NUL character.
        return value.replace("\x00", "").strip() if isinstance(value, str) else value

    @field_validator("contact_email", "page", "page_detail", "error_detail", "job_id")
    @classmethod
    def _blank_as_none(cls, value: str | None) -> str | None:
        return value or None


class ReportCreated(BaseModel):
    id: str


class ReportAccess(BaseModel):
    allowed: bool


class ReportNoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    author: str
    body: str
    created_at: datetime


class ReportJob(BaseModel):
    """The generation job a report is about, with the real error."""

    status: str
    topic: str
    stage: str | None
    error: dict | None


class ReportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    kind: str
    message: str
    status: str
    contact_email: str | None
    user_id: str | None
    page: str | None
    page_detail: str | None
    error_detail: str | None
    user_agent: str | None
    job_id: str | None
    job: ReportJob | None = None
    created_at: datetime
    updated_at: datetime
    notes: list[ReportNoteOut]


class ReportList(BaseModel):
    items: list[ReportOut]
    open_count: int


class ReportUpdate(BaseModel):
    status: ReportStatus


class ReportNoteCreate(BaseModel):
    body: str = Field(min_length=1, max_length=4000)

from datetime import UTC, datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
    false,
    true,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


def _utcnow() -> datetime:
    return datetime.now(UTC)


class Author(Base):
    """The public face of someone who signs in. See app/authors.py."""

    __tablename__ = "authors"

    user_id: Mapped[str] = mapped_column(String, primary_key=True)
    # None when their account has no name we could use and they never set one.
    name: Mapped[str | None] = mapped_column(String, nullable=True)
    verified: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=false()
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow
    )


class Course(Base):
    __tablename__ = "courses"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    title: Mapped[str] = mapped_column(String, nullable=False)
    course_type: Mapped[str] = mapped_column(
        String, nullable=False, default="programming", server_default="programming"
    )
    data: Mapped[dict] = mapped_column(JSON, nullable=False)
    owner_user_id: Mapped[str | None] = mapped_column(String, nullable=True)
    tags: Mapped[list[str]] = mapped_column(
        JSON, nullable=False, default=list, server_default="[]"
    )
    # "public", "link" or "private". See app/access.py.
    visibility: Mapped[str] = mapped_column(
        String, nullable=False, default="private", server_default="private"
    )
    # An admin made it private, so its author can't change that.
    visibility_locked: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default=false()
    )
    forked_from_id: Mapped[str | None] = mapped_column(
        ForeignKey("courses.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )

    # No foreign key: a course can be older than its author's row.
    author: Mapped[Author | None] = relationship(
        primaryjoin="foreign(Course.owner_user_id) == Author.user_id",
        viewonly=True,
        lazy="selectin",
    )


class SavedCourse(Base):
    """A course bookmarked into a user's "My Courses" list without owning
    it. Membership in My Courses is owner_user_id == user OR a row here -
    an author's own courses are never rowed here (see save_course), since
    ownership alone already guarantees membership."""

    __tablename__ = "saved_courses"

    user_id: Mapped[str] = mapped_column(String, primary_key=True)

    course_id: Mapped[str] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), primary_key=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow
    )


class DisplayedCourse(Base):
    """A course the reader put on display at the top of their shelf."""

    __tablename__ = "displayed_courses"

    user_id: Mapped[str] = mapped_column(String, primary_key=True)
    course_id: Mapped[str] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), primary_key=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow
    )


class LessonProgress(Base):
    __tablename__ = "lesson_progress"
    __table_args__ = (
        UniqueConstraint(
            "user_id", "course_id", "lesson_id", name="uq_user_course_lesson"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[str] = mapped_column(String, nullable=False, index=True)
    course_id: Mapped[str] = mapped_column(
        ForeignKey("courses.id", ondelete="CASCADE"), nullable=False
    )
    lesson_id: Mapped[str] = mapped_column(String, nullable=False)
    completed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow
    )


class GenerationJob(Base):
    __tablename__ = "generation_jobs"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    owner_user_id: Mapped[str] = mapped_column(String, nullable=False, index=True)

    status: Mapped[str] = mapped_column(String, nullable=False, default="pending")
    topic: Mapped[str] = mapped_column(String, nullable=False)
    audience: Mapped[str] = mapped_column(String, nullable=False)
    # Null when the author asked us to decide.
    num_units: Mapped[int | None] = mapped_column(Integer, nullable=True)
    lessons_per_unit: Mapped[int | None] = mapped_column(Integer, nullable=True)
    course_type: Mapped[str] = mapped_column(
        String, nullable=False, default="programming", server_default="programming"
    )
    language: Mapped[str] = mapped_column(
        String, nullable=False, default="javascript", server_default="javascript"
    )
    learning_goals: Mapped[str | None] = mapped_column(String, nullable=True)
    level: Mapped[str] = mapped_column(
        String, nullable=False, default="beginner", server_default="beginner"
    )
    notes: Mapped[str | None] = mapped_column(String, nullable=True)
    reading_style: Mapped[str] = mapped_column(
        String, nullable=False, default="single", server_default="single"
    )
    refusal_category: Mapped[str | None] = mapped_column(String, nullable=True)
    refusal_reason: Mapped[str | None] = mapped_column(String, nullable=True)
    stage: Mapped[str | None] = mapped_column(String, nullable=True)
    lessons_total: Mapped[int | None] = mapped_column(Integer, nullable=True)
    lessons_completed: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    metrics: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # False when the learner paid with their own API key.
    uses_free_credit: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default=true()
    )

    course_id: Mapped[str | None] = mapped_column(
        ForeignKey("courses.id", ondelete="SET NULL"), nullable=True
    )
    error: Mapped[str | None] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )


class GenerationStageMetric(Base):
    """One row per stage run of a generation job. See app/agent/metrics.py."""

    __tablename__ = "generation_stage_metrics"

    id: Mapped[int] = mapped_column(primary_key=True)
    job_id: Mapped[str] = mapped_column(
        ForeignKey("generation_jobs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    stage: Mapped[str] = mapped_column(String, nullable=False)
    passed: Mapped[bool] = mapped_column(Boolean, nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, nullable=False)
    input_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    output_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    cache_read_tokens: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    cache_creation_tokens: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0
    )
    detail: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow
    )


class Report(Base):
    """A problem or question someone sent from the Help page."""

    __tablename__ = "reports"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    kind: Mapped[str] = mapped_column(String, nullable=False)
    message: Mapped[str] = mapped_column(String, nullable=False)
    status: Mapped[str] = mapped_column(
        String, nullable=False, default="new", server_default="new", index=True
    )
    contact_email: Mapped[str | None] = mapped_column(String, nullable=True)
    # Unset when the sender was signed out, such as someone stuck at sign-up.
    user_id: Mapped[str | None] = mapped_column(String, nullable=True)
    page: Mapped[str | None] = mapped_column(String, nullable=True)
    # Where on the page, for pages whose address does not say: the lesson and
    # step, for example.
    page_detail: Mapped[str | None] = mapped_column(String, nullable=True)
    # The browser's error, when the page crashed.
    error_detail: Mapped[str | None] = mapped_column(String, nullable=True)
    user_agent: Mapped[str | None] = mapped_column(String, nullable=True)
    # Sent by the browser, so it may name no job. Not a foreign key.
    job_id: Mapped[str | None] = mapped_column(String, nullable=True)
    # The locked course someone is asking about. Also only what they sent.
    course_id: Mapped[str | None] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow, onupdate=_utcnow
    )

    notes: Mapped[list["ReportNote"]] = relationship(
        order_by="ReportNote.id", cascade="all, delete-orphan", lazy="selectin"
    )


class ReportNote(Base):
    """What the people handling a report wrote about it. Senders never see it."""

    __tablename__ = "report_notes"

    id: Mapped[int] = mapped_column(primary_key=True)
    report_id: Mapped[str] = mapped_column(
        ForeignKey("reports.id", ondelete="CASCADE"), nullable=False, index=True
    )
    author: Mapped[str] = mapped_column(String, nullable=False)
    body: Mapped[str] = mapped_column(String, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=_utcnow
    )

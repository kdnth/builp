from datetime import datetime

from pydantic import BaseModel

from app.schemas.course import CourseAuthor, CourseVisibility
from app.schemas.report import ReportOut


class AdminCourse(BaseModel):
    id: str
    title: str
    author: CourseAuthor | None
    visibility: CourseVisibility
    visibility_locked: bool
    owner_user_id: str | None
    created_at: datetime
    # False when it was uploaded, or when nobody knows any more.
    written_by_ai: bool
    saved_count: int
    # People who finished at least one lesson.
    reader_count: int


class AdminCourseList(BaseModel):
    items: list[AdminCourse]
    total: int


class AdminActivity(BaseModel):
    """The newest reports and courses. The browser groups them by day, since
    only it knows the reader's time zone."""

    reports: list[ReportOut]
    courses: list[AdminCourse]
    has_more: bool


class WeekCount(BaseModel):
    this_week: int
    last_week: int


class FailedJob(BaseModel):
    id: str
    topic: str
    stage: str | None
    error_type: str | None
    error_message: str | None
    own_key: bool
    created_at: datetime


class AdminOverview(BaseModel):
    """A week is the last seven days, and last week is the seven before."""

    open_reports: int
    people: int
    public_courses: int
    link_courses: int
    private_courses: int
    locked_courses: int
    new_people: WeekCount
    new_courses: WeekCount
    readers: WeekCount
    lessons_finished: WeekCount
    courses_written: WeekCount
    courses_failed: WeekCount
    topics_refused: WeekCount
    # Only what we paid for, not courses made with someone's own key.
    tokens_on_our_key: WeekCount
    recent_failures: list[FailedJob]

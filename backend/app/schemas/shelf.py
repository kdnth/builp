from datetime import datetime

from pydantic import BaseModel

from app.schemas.course import CourseSummary


class NextLesson(BaseModel):
    title: str
    unit_id: str


class ShelfBook(CourseSummary):
    """One of the reader's courses, and where they are in it."""

    completed_count: int = 0
    last_read_at: datetime | None = None
    # The first lesson they haven't finished. None when they've finished all.
    next_lesson: NextLesson | None = None
    # When they put it on display, or None.
    displayed_at: datetime | None = None


class ShelfResponse(BaseModel):
    books: list[ShelfBook]
    display_limit: int

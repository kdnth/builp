"""Who can open a course.

Everyone can open a public one. A private one opens only for the person who
made it and for admins; to anyone else it looks like it doesn't exist. Every
route that takes a course id gets its course from here, so the rule lives in
one place.
"""

from fastapi import Depends, HTTPException, status
from sqlalchemy import ColumnElement, or_, true
from sqlalchemy.orm import Session

from app.auth import (
    AuthenticatedUser,
    get_current_user,
    get_current_user_optional,
    is_admin,
)
from app.config import Settings, get_settings
from app.database import get_db
from app.models import Course


def is_public() -> ColumnElement[bool]:
    return Course.visibility == "public"


def openable_by(user: AuthenticatedUser, settings: Settings) -> ColumnElement[bool]:
    """The same rule as `_can_open`, for a query."""
    if is_admin(user, settings):
        return true()
    return or_(is_public(), Course.owner_user_id == user.id)


def can_set_visibility(
    course: Course, user: AuthenticatedUser | None, settings: Settings
) -> bool:
    return user is not None and (
        course.owner_user_id == user.id or is_admin(user, settings)
    )


def _can_open(
    course: Course, user: AuthenticatedUser | None, settings: Settings
) -> bool:
    # Anything but "public" is closed, so a bad value can't expose a course.
    return course.visibility == "public" or can_set_visibility(course, user, settings)


def find_course(
    db: Session, course_id: str, user: AuthenticatedUser | None, settings: Settings
) -> Course:
    course = db.get(Course, course_id)
    if course is None or not _can_open(course, user, settings):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="We can't find that course. It may be private or deleted.",
        )
    return course


def course_for_user(
    course_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> Course:
    return find_course(db, course_id, user, settings)


def course_for_anyone(
    course_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser | None = Depends(get_current_user_optional),
    settings: Settings = Depends(get_settings),
) -> Course:
    """For pages that work signed out."""
    return find_course(db, course_id, user, settings)

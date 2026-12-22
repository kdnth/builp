from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import AuthenticatedUser, get_current_user
from app.database import get_db
from app.models import Course as CourseModel
from app.models import LessonProgress
from app.routers.courses import is_course_saved_by, read_course
from app.schemas.progress import LessonCompleteResponse, ProgressResponse

router = APIRouter(prefix="/api/courses/{course_id}/progress", tags=["progress"])


def _ensure_course_exists(db: Session, course_id: str) -> CourseModel:
    row = db.get(CourseModel, course_id)
    if row is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="We can't find that course. It may have been deleted.",
        )
    return row


def _lesson_ids(course: CourseModel) -> set[str]:
    return {lesson.id for unit in read_course(course).units for lesson in unit.lessons}


def _find_completion(
    db: Session, user_id: str, course_id: str, lesson_id: str
) -> LessonProgress | None:
    return db.scalar(
        select(LessonProgress).where(
            LessonProgress.user_id == user_id,
            LessonProgress.course_id == course_id,
            LessonProgress.lesson_id == lesson_id,
        )
    )


@router.get("", response_model=ProgressResponse)
def get_progress(
    course_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> ProgressResponse:
    course = _ensure_course_exists(db, course_id)
    lesson_ids = _lesson_ids(course)
    rows = db.scalars(
        select(LessonProgress).where(
            LessonProgress.user_id == user.id,
            LessonProgress.course_id == course_id,
        )
    ).all()
    return ProgressResponse(
        course_id=course_id,
        completed_lesson_ids=[
            # The author may have removed a lesson since it was completed.
            row.lesson_id
            for row in rows
            if row.lesson_id in lesson_ids
        ],
    )


@router.post("/lessons/{lesson_id}/complete", response_model=LessonCompleteResponse)
def complete_lesson(
    course_id: str,
    lesson_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> LessonCompleteResponse:
    course = _ensure_course_exists(db, course_id)
    if not is_course_saved_by(db, course, user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Save this course to My Courses first.",
        )

    if lesson_id not in _lesson_ids(course):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="That lesson isn't in this course anymore.",
        )

    row = _find_completion(db, user.id, course_id, lesson_id)
    if row is None:
        row = LessonProgress(user_id=user.id, course_id=course_id, lesson_id=lesson_id)
        db.add(row)
        try:
            db.commit()
        except IntegrityError:
            # The same completion arrived twice at once. The other one won.
            db.rollback()
            row = _find_completion(db, user.id, course_id, lesson_id)
            if row is None:
                raise
    return LessonCompleteResponse(
        course_id=course_id, lesson_id=lesson_id, completed_at=row.completed_at
    )

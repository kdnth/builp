import logging
from typing import get_args
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from pydantic import ValidationError
from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from app.access import (
    can_set_visibility,
    course_for_anyone,
    course_for_user,
    is_public,
    openable_by,
)
from app.auth import (
    AuthenticatedUser,
    get_current_user,
    get_current_user_optional,
    is_admin,
)
from app.authors import get_current_author
from app.config import Settings, get_settings
from app.covers import Cover, cover_for, readable_cover
from app.database import get_db
from app.models import Course as CourseModel
from app.models import DisplayedCourse as DisplayedCourseModel
from app.models import LessonProgress as LessonProgressModel
from app.models import SavedCourse as SavedCourseModel
from app.schemas.course import (
    Course,
    CourseAuthor,
    CourseDetail,
    CourseSummary,
    CourseType,
    PaginatedCourses,
    UpdateTagsRequest,
    UpdateVisibilityRequest,
    course_problems,
    ensure_unique_ids,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/courses", tags=["courses"])


def _saved_course_ids(db: Session, user_id: str) -> set[str]:
    return set(
        db.scalars(
            select(SavedCourseModel.course_id).where(
                SavedCourseModel.user_id == user_id
            )
        )
    )


def is_course_saved_by(db: Session, row: CourseModel, user_id: str) -> bool:
    if row.owner_user_id == user_id:
        return True
    return (
        db.scalar(
            select(SavedCourseModel).where(
                SavedCourseModel.user_id == user_id,
                SavedCourseModel.course_id == row.id,
            )
        )
        is not None
    )


def author_of(row: CourseModel) -> CourseAuthor | None:
    if row.author is None or row.author.name is None:
        return None
    return CourseAuthor.model_validate(row.author)


def summarize(row: CourseModel, *, saved: bool) -> CourseSummary:
    """Built from the row and a loose look at the document, never a full
    validation: one unreadable course must not empty the whole catalog."""
    units = row.data.get("units") if isinstance(row.data, dict) else None
    units = [u for u in units if isinstance(u, dict)] if isinstance(units, list) else []
    lessons = [unit.get("lessons") for unit in units]
    known_type = row.course_type in get_args(CourseType)
    return CourseSummary(
        id=row.id,
        title=row.title,
        course_type=row.course_type if known_type else "programming",
        unit_count=len(units),
        lesson_count=sum(len(item) for item in lessons if isinstance(item, list)),
        tags=row.tags or [],
        owner_user_id=row.owner_user_id,
        author=author_of(row),
        saved=saved,
        visibility=row.visibility,
        visibility_locked=row.visibility_locked,
        cover=cover_for(row.id, row.title, row.data),
    )


def read_course(row: CourseModel) -> Course:
    """The stored document as a Course, ready to show or track."""
    try:
        return ensure_unique_ids(Course.model_validate(row.data))
    except ValidationError as exc:
        logger.error("Stored course %s cannot be read: %s", row.id, exc)
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Something's wrong with this course, and we can't open it.",
        ) from exc


def _prepare_for_storage(course: Course) -> Course:
    problems = course_problems(course)
    if problems:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=" ".join(problems[:5]),
        )
    return ensure_unique_ids(course)


def _detail(
    row: CourseModel, course: Course, *, saved: bool, can_set_visibility: bool
) -> CourseDetail:
    return CourseDetail.model_validate(
        {
            **course.model_dump(mode="json"),
            "id": row.id,
            "tags": row.tags or [],
            "owner_user_id": row.owner_user_id,
            "author": author_of(row),
            "saved": saved,
            "visibility": row.visibility,
            "visibility_locked": row.visibility_locked,
            "can_set_visibility": can_set_visibility,
            "cover": cover_for(row.id, row.title, row.data),
        }
    )


@router.get("", response_model=PaginatedCourses)
def list_courses(
    q: str | None = None,
    tag: str | None = None,
    course_type: CourseType | None = None,
    owner_user_id: str | None = None,
    for_user_id: str | None = None,
    limit: int = Query(24, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser | None = Depends(get_current_user_optional),
    settings: Settings = Depends(get_settings),
) -> PaginatedCourses:
    query = select(CourseModel)
    if current_user is not None and current_user.id in (owner_user_id, for_user_id):
        query = query.where(openable_by(current_user, settings))
    else:
        # Only public courses are in the shared catalog, even for people who
        # can open more. Otherwise theirs would look public.
        query = query.where(is_public())
    if q:
        query = query.where(CourseModel.title.ilike(f"%{q}%"))
    if course_type:
        query = query.where(CourseModel.course_type == course_type)
    if owner_user_id:
        query = query.where(CourseModel.owner_user_id == owner_user_id)
    if for_user_id:
        saved_subquery = select(SavedCourseModel.course_id).where(
            SavedCourseModel.user_id == for_user_id
        )
        query = query.where(
            or_(
                CourseModel.owner_user_id == for_user_id,
                CourseModel.id.in_(saved_subquery),
            )
        )
    query = query.order_by(CourseModel.created_at.desc())

    saved_ids = (
        _saved_course_ids(db, current_user.id) if current_user is not None else set()
    )

    def _with_saved(row: CourseModel) -> CourseSummary:
        saved = current_user is not None and (
            row.owner_user_id == current_user.id or row.id in saved_ids
        )
        return summarize(row, saved=saved)

    if tag:
        summaries = [
            _with_saved(row) for row in db.scalars(query) if tag in (row.tags or [])
        ]
        total = len(summaries)
        items = summaries[offset : offset + limit]
    else:
        total = db.scalar(select(func.count()).select_from(query.subquery())) or 0
        rows = db.scalars(query.offset(offset).limit(limit)).all()
        items = [_with_saved(row) for row in rows]

    return PaginatedCourses(items=items, total=total)


@router.get("/{course_id}", response_model=CourseDetail)
def get_course(
    row: CourseModel = Depends(course_for_anyone),
    db: Session = Depends(get_db),
    current_user: AuthenticatedUser | None = Depends(get_current_user_optional),
    settings: Settings = Depends(get_settings),
) -> CourseDetail:
    saved = current_user is not None and is_course_saved_by(db, row, current_user.id)
    return _detail(
        row,
        read_course(row),
        saved=saved,
        can_set_visibility=can_set_visibility(row, current_user, settings),
    )


@router.post(
    "",
    response_model=CourseDetail,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(get_current_author)],
)
def create_course(
    course: Course,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> CourseDetail:
    course = _prepare_for_storage(course)
    course.id = str(uuid4())
    if (
        course.forkedFromId is not None
        and db.get(CourseModel, course.forkedFromId) is None
    ):
        course.forkedFromId = None

    row = CourseModel(
        id=course.id,
        title=course.title,
        course_type=course.courseType,
        data=course.model_dump(mode="json"),
        owner_user_id=user.id,
        forked_from_id=course.forkedFromId,
        tags=[],
    )
    db.add(row)
    db.commit()
    return _detail(row, course, saved=True, can_set_visibility=True)


@router.put("/{course_id}", response_model=CourseDetail)
def update_course(
    course: Course,
    row: CourseModel = Depends(course_for_user),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> CourseDetail:
    """Replace a course's content. Lessons keep their ids, so learners keep
    their progress."""
    if row.owner_user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the person who made this course can edit it.",
        )

    course = _prepare_for_storage(course)
    course.id = row.id
    course.forkedFromId = row.forked_from_id
    # Only PATCH /cover changes it, so an editor opened before a new cover was
    # picked does not put the old one back.
    course.cover = readable_cover(row.data.get("cover"))
    row.title = course.title
    row.course_type = course.courseType
    row.data = course.model_dump(mode="json")
    db.commit()
    return _detail(
        row,
        course,
        saved=True,
        can_set_visibility=can_set_visibility(row, user, settings),
    )


@router.patch("/{course_id}/tags", response_model=CourseSummary)
def update_course_tags(
    payload: UpdateTagsRequest,
    row: CourseModel = Depends(course_for_user),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> CourseSummary:
    if row.owner_user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the person who made this course can change its tags.",
        )

    row.tags = sorted({t.strip() for t in payload.tags if t.strip()})
    db.commit()

    return summarize(row, saved=True)


@router.patch("/{course_id}/cover", response_model=CourseSummary)
def update_course_cover(
    cover: Cover,
    row: CourseModel = Depends(course_for_user),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> CourseSummary:
    if row.owner_user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the person who made this course can change its cover.",
        )

    # A new dict, because changes inside a JSON column are not noticed.
    row.data = {**row.data, "cover": cover.model_dump()}
    db.commit()
    return summarize(row, saved=True)


@router.patch("/{course_id}/visibility", response_model=CourseSummary)
def update_course_visibility(
    payload: UpdateVisibilityRequest,
    row: CourseModel = Depends(course_for_user),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> CourseSummary:
    """Going private hides the course from people who saved it. Their saves and
    progress are kept, and come back if it's public again."""
    # Held until the commit, so an author's change can't slip in behind a lock
    # placed at the same moment.
    db.refresh(row, with_for_update=True)
    admin = is_admin(user, settings)
    if not can_set_visibility(row, user, settings):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=(
                "This course is locked, so you can't change who sees it."
                if row.owner_user_id == user.id
                else "Only the person who made this course can change who sees it."
            ),
        )
    if payload.locked is not None and not admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the people who run builp can lock a course.",
        )

    lock = payload.locked
    if lock is None:
        lock = admin and row.owner_user_id != user.id
    row.visibility = payload.visibility
    row.visibility_locked = lock and payload.visibility == "private"
    if payload.visibility == "private":
        # A hidden favorite would use up a place they can't see or clear.
        db.execute(
            delete(DisplayedCourseModel).where(
                DisplayedCourseModel.course_id == row.id,
                DisplayedCourseModel.user_id != row.owner_user_id,
            )
        )
    db.commit()
    return summarize(row, saved=is_course_saved_by(db, row, user.id))


@router.post("/{course_id}/save", status_code=status.HTTP_204_NO_CONTENT)
def save_course(
    row: CourseModel = Depends(course_for_user),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    if row.owner_user_id == user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You made this course, so it's already in My Courses.",
        )

    existing = db.scalar(
        select(SavedCourseModel).where(
            SavedCourseModel.user_id == user.id,
            SavedCourseModel.course_id == row.id,
        )
    )
    if existing is None:
        db.add(SavedCourseModel(user_id=user.id, course_id=row.id))
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/{course_id}/save", status_code=status.HTTP_204_NO_CONTENT)
def unsave_course(
    row: CourseModel = Depends(course_for_user),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    if row.owner_user_id == user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You made this course. To get rid of it, delete it instead.",
        )

    existing = db.scalar(
        select(SavedCourseModel).where(
            SavedCourseModel.user_id == user.id,
            SavedCourseModel.course_id == row.id,
        )
    )
    if existing is not None:
        db.delete(existing)
    db.execute(
        delete(DisplayedCourseModel).where(
            DisplayedCourseModel.user_id == user.id,
            DisplayedCourseModel.course_id == row.id,
        )
    )
    db.execute(
        delete(LessonProgressModel).where(
            LessonProgressModel.user_id == user.id,
            LessonProgressModel.course_id == row.id,
        )
    )
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/{course_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_course(
    row: CourseModel = Depends(course_for_user),
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    if row.owner_user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the person who made this course can delete it.",
        )

    db.delete(row)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

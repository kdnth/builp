"""The signed-in reader's shelf: every course of theirs with their progress in
it, and the few they put on display."""

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth import AuthenticatedUser, get_current_user
from app.authors import get_current_author
from app.database import get_db
from app.models import Course as CourseModel
from app.models import DisplayedCourse, LessonProgress, SavedCourse
from app.routers.courses import is_course_saved_by, read_course, summarize
from app.schemas.shelf import NextLesson, ShelfBook, ShelfResponse

router = APIRouter(prefix="/api/shelf", tags=["shelf"])

DISPLAY_LIMIT = 3


def _my_courses(user_id: str):
    saved = select(SavedCourse.course_id).where(SavedCourse.user_id == user_id)
    return or_(CourseModel.owner_user_id == user_id, CourseModel.id.in_(saved))


def _book(
    row: CourseModel,
    finished: list[LessonProgress],
    displayed: DisplayedCourse | None,
) -> ShelfBook:
    book = ShelfBook(
        **summarize(row, saved=True).model_dump(),
        displayed_at=displayed.created_at if displayed else None,
    )
    try:
        units = read_course(row).units
    except HTTPException:
        # One damaged course must not empty the shelf. Opening it says why.
        return book

    done = {progress.lesson_id for progress in finished}
    lessons = [(unit, lesson) for unit in units for lesson in unit.lessons]
    # The author may have removed a lesson since it was completed.
    book.completed_count = sum(lesson.id in done for _, lesson in lessons)
    book.last_read_at = max((p.completed_at for p in finished), default=None)
    book.next_lesson = next(
        (
            NextLesson(title=lesson.title, unit_id=unit.id)
            for unit, lesson in lessons
            if lesson.id not in done
        ),
        None,
    )
    return book


@router.get(
    "", response_model=ShelfResponse, dependencies=[Depends(get_current_author)]
)
def get_shelf(
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> ShelfResponse:
    rows = db.scalars(
        select(CourseModel)
        .where(_my_courses(user.id))
        .order_by(CourseModel.created_at.desc(), CourseModel.id)
    ).all()
    displayed = {
        item.course_id: item
        for item in db.scalars(
            select(DisplayedCourse).where(DisplayedCourse.user_id == user.id)
        )
    }
    finished: dict[str, list[LessonProgress]] = {}
    for progress in db.scalars(
        select(LessonProgress).where(LessonProgress.user_id == user.id)
    ):
        finished.setdefault(progress.course_id, []).append(progress)

    return ShelfResponse(
        books=[
            _book(row, finished.get(row.id, []), displayed.get(row.id)) for row in rows
        ],
        display_limit=DISPLAY_LIMIT,
    )


@router.put("/display/{course_id}", status_code=status.HTTP_204_NO_CONTENT)
def put_on_display(
    course_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    course = db.get(CourseModel, course_id)
    if course is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="We can't find that course. It may have been deleted.",
        )
    if not is_course_saved_by(db, course, user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Save this course to My Courses first.",
        )

    on_display = set(
        db.scalars(
            select(DisplayedCourse.course_id).where(DisplayedCourse.user_id == user.id)
        )
    )
    if course_id not in on_display:
        if len(on_display) >= DISPLAY_LIMIT:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Your display is full. Put one back to make room.",
            )
        db.add(DisplayedCourse(user_id=user.id, course_id=course_id))
        try:
            db.commit()
        except IntegrityError:
            # The same tap arrived twice at once. The other one won.
            db.rollback()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/display/{course_id}", status_code=status.HTTP_204_NO_CONTENT)
def take_off_display(
    course_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> Response:
    item = db.get(DisplayedCourse, (user.id, course_id))
    if item is not None:
        db.delete(item)
        db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)

"""The admin page: what happened lately, and every course, private ones too.

Only a person signed in with a verified email in ADMIN_EMAILS gets in. The
X-Reports-Key that opens /api/reports to scripts does not work here.
"""

from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import ColumnElement, Select, distinct, func, or_, select
from sqlalchemy.orm import InstrumentedAttribute, Session, defer

from app.auth import AuthenticatedUser, get_current_user, is_admin
from app.config import Settings, get_settings
from app.database import get_db
from app.models import (
    Author,
    Course,
    GenerationJob,
    GenerationStageMetric,
    LessonProgress,
    Report,
    SavedCourse,
)
from app.routers.courses import author_of
from app.routers.reports import with_context
from app.schemas.admin import (
    AdminActivity,
    AdminCourse,
    AdminCourseList,
    AdminOverview,
    FailedJob,
    WeekCount,
)
from app.schemas.course import CourseVisibility

_WEEK = timedelta(days=7)
_RECENT_FAILURES = 10


def require_admin(
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> None:
    if not is_admin(user, settings):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This page is only for the people who run builp.",
        )


router = APIRouter(
    prefix="/api/admin", tags=["admin"], dependencies=[Depends(require_admin)]
)


def _newest_courses() -> Select[tuple[Course]]:
    # The document is large, and nothing here reads it.
    return (
        select(Course)
        .options(defer(Course.data))
        .order_by(Course.created_at.desc(), Course.id)
    )


def _with_counts(db: Session, courses: list[Course]) -> list[AdminCourse]:
    ids = [course.id for course in courses]

    def per_course(
        course_id: InstrumentedAttribute, count: ColumnElement[int]
    ) -> dict[str, int]:
        rows = db.execute(
            select(course_id, count).where(course_id.in_(ids)).group_by(course_id)
        )
        return {row[0]: row[1] for row in rows}

    saved = per_course(SavedCourse.course_id, func.count())
    readers = per_course(
        LessonProgress.course_id, func.count(distinct(LessonProgress.user_id))
    )
    written = set(
        db.scalars(
            select(GenerationJob.course_id).where(GenerationJob.course_id.in_(ids))
        )
    )
    return [
        AdminCourse(
            id=course.id,
            title=course.title,
            author=author_of(course),
            visibility=course.visibility,
            visibility_locked=course.visibility_locked,
            owner_user_id=course.owner_user_id,
            created_at=course.created_at,
            written_by_ai=course.id in written,
            saved_count=saved.get(course.id, 0),
            reader_count=readers.get(course.id, 0),
        )
        for course in courses
    ]


@router.get("/activity", response_model=AdminActivity)
def get_activity(
    limit: int = Query(50, ge=1, le=500), db: Session = Depends(get_db)
) -> AdminActivity:
    # One extra of each is enough to know whether there are more.
    reports = list(
        db.scalars(
            select(Report)
            .order_by(Report.created_at.desc(), Report.id)
            .limit(limit + 1)
        )
    )
    courses = list(db.scalars(_newest_courses().limit(limit + 1)))
    newest = sorted(
        [*reports, *courses], key=lambda item: item.created_at, reverse=True
    )[:limit]
    return AdminActivity(
        reports=with_context(db, [item for item in newest if isinstance(item, Report)]),
        courses=_with_counts(db, [item for item in newest if isinstance(item, Course)]),
        has_more=len(reports) + len(courses) > limit,
    )


@router.get("/courses", response_model=AdminCourseList)
def list_all_courses(
    q: str = "",
    visibility: CourseVisibility | None = None,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
) -> AdminCourseList:
    query = _newest_courses().outerjoin(Author, Course.owner_user_id == Author.user_id)
    if q.strip():
        words = q.strip()
        query = query.where(
            or_(
                Course.title.icontains(words, autoescape=True),
                Author.name.icontains(words, autoescape=True),
            )
        )
    if visibility:
        query = query.where(Course.visibility == visibility)
    total = db.scalar(
        query.with_only_columns(func.count(), maintain_column_froms=True).order_by(None)
    )
    rows = list(db.scalars(query.offset(offset).limit(limit)))
    return AdminCourseList(items=_with_counts(db, rows), total=total or 0)


@router.get("/overview", response_model=AdminOverview)
def get_overview(db: Session = Depends(get_db)) -> AdminOverview:
    now = datetime.now(UTC)

    def count(query: Select[tuple[int]]) -> int:
        return db.scalar(query) or 0

    def by_week(query: Select[tuple[int]], when: InstrumentedAttribute) -> WeekCount:
        return WeekCount(
            this_week=count(query.where(when >= now - _WEEK)),
            last_week=count(query.where(when >= now - 2 * _WEEK, when < now - _WEEK)),
        )

    def jobs(job_status: str) -> WeekCount:
        return by_week(
            select(func.count(GenerationJob.id)).where(
                GenerationJob.status == job_status
            ),
            GenerationJob.created_at,
        )

    courses = select(func.count(Course.id))
    people = select(func.count(Author.user_id))
    tokens = (
        select(
            func.sum(
                GenerationStageMetric.input_tokens + GenerationStageMetric.output_tokens
            )
        )
        .join(GenerationJob, GenerationStageMetric.job_id == GenerationJob.id)
        .where(GenerationJob.uses_free_credit)
    )
    failures = db.scalars(
        select(GenerationJob)
        .where(GenerationJob.status == "failed")
        .order_by(GenerationJob.created_at.desc())
        .limit(_RECENT_FAILURES)
    )
    return AdminOverview(
        open_reports=count(
            select(func.count(Report.id)).where(Report.status != "done")
        ),
        people=count(people),
        public_courses=count(courses.where(Course.visibility == "public")),
        link_courses=count(courses.where(Course.visibility == "link")),
        locked_courses=count(courses.where(Course.visibility_locked)),
        private_courses=count(courses.where(Course.visibility == "private")),
        new_people=by_week(people, Author.created_at),
        new_courses=by_week(courses, Course.created_at),
        readers=by_week(
            select(func.count(distinct(LessonProgress.user_id))),
            LessonProgress.completed_at,
        ),
        lessons_finished=by_week(
            select(func.count(LessonProgress.id)), LessonProgress.completed_at
        ),
        courses_written=jobs("succeeded"),
        courses_failed=jobs("failed"),
        topics_refused=jobs("refused"),
        tokens_on_our_key=by_week(tokens, GenerationStageMetric.created_at),
        recent_failures=[_failure(job) for job in failures],
    )


def _failure(job: GenerationJob) -> FailedJob:
    # A job that died with the server has no error stored, only the message
    # its owner saw.
    error = (job.metrics or {}).get("error") or {}
    return FailedJob(
        id=job.id,
        topic=job.topic,
        stage=error.get("stage") or job.stage,
        error_type=error.get("type"),
        error_message=error.get("message") or job.error,
        own_key=not job.uses_free_credit,
        created_at=job.created_at,
    )

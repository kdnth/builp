"""Help reports: anyone can send one, and only the people running the app can
read them.

There are two ways in for a reader. A person signs in with a verified email
listed in ADMIN_EMAILS. A script or assistant sends REPORTS_KEY in the
X-Reports-Key header. With neither set, nobody can read reports.
"""

import logging
import secrets
import uuid
from datetime import UTC, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, defer

from app.auth import AuthenticatedUser, get_current_user_optional, is_admin
from app.config import Settings, get_settings
from app.database import get_db
from app.limits import RollingLimit, sender_key
from app.models import Course, GenerationJob, Report, ReportNote
from app.schemas.report import (
    ReportAccess,
    ReportCourse,
    ReportCreate,
    ReportCreated,
    ReportJob,
    ReportList,
    ReportNoteCreate,
    ReportOut,
    ReportUpdate,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/reports", tags=["reports"])

_MIN_KEY_LENGTH = 20
_LIST_LIMIT = 200

# Sending needs no account, so it is limited per sender, and overall in case
# someone finds a way to look like many senders.
_per_sender = RollingLimit(limit=5, window_seconds=3600)
_DAILY_LIMIT = 200


def get_reader(
    x_reports_key: str | None = Header(default=None),
    user: AuthenticatedUser | None = Depends(get_current_user_optional),
    settings: Settings = Depends(get_settings),
) -> str | None:
    """Who is reading, as the name shown on their notes. None: not allowed."""
    key = settings.reports_key or ""
    if (
        x_reports_key
        and len(key) >= _MIN_KEY_LENGTH
        and secrets.compare_digest(x_reports_key.encode(), key.encode())
    ):
        return "Claude"
    if user is not None and is_admin(user, settings):
        return user.email.split("@")[0]
    return None


def require_reader(reader: str | None = Depends(get_reader)) -> str:
    if reader is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This page is only for the people who run builp.",
        )
    return reader


def _enforce_send_limit(db: Session, sender: str) -> None:
    today = db.scalar(
        select(func.count())
        .select_from(Report)
        .where(Report.created_at >= datetime.now(UTC) - timedelta(hours=24))
    )
    if _per_sender.reached(sender) or (today or 0) >= _DAILY_LIMIT:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="We've had a lot of messages just now. Try again in an hour.",
        )
    _per_sender.record(sender)


def with_context(db: Session, reports: list[Report]) -> list[ReportOut]:
    job_ids = {report.job_id for report in reports if report.job_id}
    jobs = (
        {
            job.id: job
            for job in db.scalars(
                select(GenerationJob).where(GenerationJob.id.in_(job_ids))
            )
        }
        if job_ids
        else {}
    )
    course_ids = {report.course_id for report in reports if report.course_id}
    courses = (
        {
            course.id: course
            for course in db.scalars(
                select(Course)
                .options(defer(Course.data))
                .where(Course.id.in_(course_ids))
            )
        }
        if course_ids
        else {}
    )
    items = []
    for report in reports:
        item = ReportOut.model_validate(report)
        job = jobs.get(report.job_id or "")
        if job is not None:
            item.job = ReportJob(
                status=job.status,
                topic=job.topic,
                stage=job.stage,
                error=(job.metrics or {}).get("error"),
            )
        course = courses.get(report.course_id or "")
        if course is not None:
            item.course = ReportCourse(
                id=course.id,
                title=course.title,
                visibility=course.visibility,
                visibility_locked=course.visibility_locked,
                owner_user_id=course.owner_user_id,
                sent_by_author=report.user_id is not None
                and report.user_id == course.owner_user_id,
            )
        items.append(item)
    return items


def _get_report(db: Session, report_id: str) -> Report:
    report = db.get(Report, report_id)
    if report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="That report is gone. It may have been deleted.",
        )
    return report


@router.post("", response_model=ReportCreated, status_code=status.HTTP_201_CREATED)
def send_report(
    payload: ReportCreate,
    request: Request,
    db: Session = Depends(get_db),
    user: AuthenticatedUser | None = Depends(get_current_user_optional),
) -> ReportCreated:
    _enforce_send_limit(db, sender_key(request, user))
    report = Report(
        id=str(uuid.uuid4()),
        user_id=user.id if user else None,
        user_agent=(request.headers.get("user-agent") or "")[:300] or None,
        **payload.model_dump(),
    )
    db.add(report)
    db.commit()
    # No message or email here: logs are kept longer and seen by more people.
    logger.info("REPORT_RECEIVED id=%s kind=%s", report.id, report.kind)
    return ReportCreated(id=report.id)


@router.get("/access", response_model=ReportAccess)
def read_access(reader: str | None = Depends(get_reader)) -> ReportAccess:
    return ReportAccess(allowed=reader is not None)


@router.get("", response_model=ReportList)
def list_reports(
    show: Literal["open", "done", "all"] = "open",
    db: Session = Depends(get_db),
    _reader: str = Depends(require_reader),
) -> ReportList:
    query = select(Report).order_by(Report.created_at.desc()).limit(_LIST_LIMIT)
    if show == "open":
        query = query.where(Report.status != "done")
    elif show == "done":
        query = query.where(Report.status == "done")
    open_count = db.scalar(
        select(func.count()).select_from(Report).where(Report.status != "done")
    )
    return ReportList(
        items=with_context(db, list(db.scalars(query))), open_count=open_count or 0
    )


@router.patch("/{report_id}", response_model=ReportOut)
def update_report(
    report_id: str,
    payload: ReportUpdate,
    db: Session = Depends(get_db),
    _reader: str = Depends(require_reader),
) -> ReportOut:
    report = _get_report(db, report_id)
    report.status = payload.status
    db.commit()
    return with_context(db, [report])[0]


@router.post("/{report_id}/notes", response_model=ReportOut)
def add_note(
    report_id: str,
    payload: ReportNoteCreate,
    db: Session = Depends(get_db),
    reader: str = Depends(require_reader),
) -> ReportOut:
    report = _get_report(db, report_id)
    report.notes.append(ReportNote(author=reader, body=payload.body))
    db.commit()
    return with_context(db, [report])[0]


@router.delete("/{report_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_report(
    report_id: str,
    db: Session = Depends(get_db),
    _reader: str = Depends(require_reader),
) -> None:
    db.delete(_get_report(db, report_id))
    db.commit()

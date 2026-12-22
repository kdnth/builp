"""Help reports: anyone can send one, and only the people running the app can
read them.

There are two ways in for a reader. A person signs in with a verified email
listed in ADMIN_EMAILS. A script or assistant sends REPORTS_KEY in the
X-Reports-Key header. With neither set, nobody can read reports.
"""

import logging
import secrets
import time
import uuid
from collections import defaultdict, deque
from datetime import UTC, datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.auth import AuthenticatedUser, get_current_user_optional
from app.config import Settings, get_settings
from app.database import get_db
from app.models import GenerationJob, Report, ReportNote
from app.schemas.report import (
    ReportAccess,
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
_SENDER_LIMIT = 5
_SENDER_WINDOW_SECONDS = 3600
_DAILY_LIMIT = 200

# In memory: the API runs as one process, and a restart only resets the count.
_sent_at: defaultdict[str, deque[float]] = defaultdict(deque)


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
    if (
        user is not None
        and user.email
        and user.email_verified
        and user.email.lower() in settings.admin_email_set
    ):
        return user.email.split("@")[0]
    return None


def require_reader(reader: str | None = Depends(get_reader)) -> str:
    if reader is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This page is only for the people who run builp.",
        )
    return reader


def _sender(request: Request, user: AuthenticatedUser | None) -> str:
    if user is not None:
        return f"user:{user.id}"
    # Railway's proxy sets X-Real-IP.
    address = request.headers.get("x-real-ip") or (
        request.client.host if request.client else "unknown"
    )
    return f"ip:{address}"


def _enforce_send_limit(db: Session, sender: str) -> None:
    now = time.monotonic()
    for key in [k for k, v in _sent_at.items() if now - v[-1] > _SENDER_WINDOW_SECONDS]:
        del _sent_at[key]

    recent = _sent_at.get(sender, deque())
    while recent and now - recent[0] > _SENDER_WINDOW_SECONDS:
        recent.popleft()

    today = db.scalar(
        select(func.count())
        .select_from(Report)
        .where(Report.created_at >= datetime.now(UTC) - timedelta(hours=24))
    )
    if len(recent) >= _SENDER_LIMIT or (today or 0) >= _DAILY_LIMIT:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="We've had a lot of messages just now. Try again in an hour.",
        )
    _sent_at[sender].append(now)


def _with_jobs(db: Session, reports: list[Report]) -> list[ReportOut]:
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
    _enforce_send_limit(db, _sender(request, user))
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
        items=_with_jobs(db, list(db.scalars(query))), open_count=open_count or 0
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
    return _with_jobs(db, [report])[0]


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
    return _with_jobs(db, [report])[0]


@router.delete("/{report_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_report(
    report_id: str,
    db: Session = Depends(get_db),
    _reader: str = Depends(require_reader),
) -> None:
    db.delete(_get_report(db, report_id))
    db.commit()

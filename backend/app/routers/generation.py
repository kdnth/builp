import logging
import math
import uuid
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.agent.llm import GenerationModelConfig, default_free_credit_model_config
from app.agent.run import run_generation_job
from app.auth import AuthenticatedUser, get_current_user, is_admin
from app.authors import get_current_author
from app.config import Settings, get_settings
from app.database import get_db
from app.models import GenerationJob
from app.schemas.generation import CreateGenerationJobRequest, GenerationJobResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/generation-jobs", tags=["generation"])

# Free generation is limited to one course per rolling 24h window per user.
# Only a job that is still running or that produced a course uses the credit:
# a failure is ours, not the learner's. Admins have no limit.
_RATE_LIMIT_WINDOW = timedelta(hours=24)
_CREDIT_STATUSES = ("pending", "running", "succeeded")
# Attempts that made no course still cost money, so they are capped to stop
# a retry loop. A refused topic costs one small call, a failure far more.
_MAX_FREE_ATTEMPTS = {"failed": 3, "refused": 10}

_RECENT_JOBS_WINDOW = timedelta(hours=24)
_RECENT_JOBS_LIMIT = 20

_STALE_JOB_AFTER = timedelta(minutes=15)
_STALE_JOB_ERROR = "Your course stopped partway through. Try again."


def _fail_stale_jobs(*, db: Session, user: AuthenticatedUser) -> None:
    result = db.execute(
        update(GenerationJob)
        .where(
            GenerationJob.owner_user_id == user.id,
            GenerationJob.status.in_(["pending", "running"]),
            GenerationJob.updated_at < datetime.now(UTC) - _STALE_JOB_AFTER,
        )
        .values(status="failed", error=_STALE_JOB_ERROR)
    )
    db.commit()
    if result.rowcount:
        logger.error(
            "GENERATION_FAILED type=Stale count=%s user=%s", result.rowcount, user.id
        )


def _lock_user_jobs(*, db: Session, user: AuthenticatedUser) -> None:
    """Hold until this request commits, so requests sent at the same moment
    cannot all pass the limit check before any of them is stored."""
    if db.get_bind().dialect.name == "postgresql":
        db.execute(select(func.pg_advisory_xact_lock(func.hashtext(user.id))))


def _enforce_free_credit_rate_limit(*, db: Session, user: AuthenticatedUser) -> None:
    window_start = datetime.now(UTC) - _RATE_LIMIT_WINDOW
    recent = list(
        db.scalars(
            select(GenerationJob)
            .where(
                GenerationJob.owner_user_id == user.id,
                GenerationJob.uses_free_credit.is_(True),
                GenerationJob.created_at >= window_start,
            )
            .order_by(GenerationJob.created_at.desc())
        )
    )

    used = next((job for job in recent if job.status in _CREDIT_STATUSES), None)
    if used is not None:
        message = (
            "You've used today's free course."
            if used.status == "succeeded"
            else "You already have a course on the way."
        )
        blocking_job = used
    else:
        blocking_job = None
        for job_status, cap in _MAX_FREE_ATTEMPTS.items():
            attempts = [job for job in recent if job.status == job_status]
            if len(attempts) >= cap:
                # Newest first: this is the one whose expiry frees a slot.
                blocking_job = attempts[cap - 1]
                break
        if blocking_job is None:
            return
        message = (
            "The last few tries didn't work, so we're taking a break. You "
            "still have your free course."
        )

    created_at = blocking_job.created_at
    if created_at.tzinfo is None:  # SQLite drops the time zone.
        created_at = created_at.replace(tzinfo=UTC)
    wait = created_at + _RATE_LIMIT_WINDOW - datetime.now(UTC)
    hours = max(1, math.ceil(wait.total_seconds() / 3600))
    raise HTTPException(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        detail=(
            f"{message} Try again in about {hours} hour{'' if hours == 1 else 's'}."
        ),
    )


def _resolve_model_config(
    payload: CreateGenerationJobRequest,
) -> tuple[GenerationModelConfig, bool]:
    if payload.generation_mode == "free_credit":
        if payload.provider is not None or payload.provider_api_key is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Do not send provider credentials when using free_credit mode.",
            )
        return default_free_credit_model_config(), True

    if payload.provider is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="provider is required when generation_mode is provider_api_key.",
        )

    if payload.provider_api_key is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "provider_api_key is required when generation_mode is provider_api_key."
            ),
        )

    api_key = payload.provider_api_key.get_secret_value().strip()
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "provider_api_key is required when generation_mode is provider_api_key."
            ),
        )

    return GenerationModelConfig(provider=payload.provider, api_key=api_key), False


@router.post(
    "",
    dependencies=[Depends(get_current_author)],
    response_model=GenerationJobResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_generation_job(
    payload: CreateGenerationJobRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
    settings: Settings = Depends(get_settings),
) -> GenerationJob:
    model_config, uses_free_credit = _resolve_model_config(payload)
    if uses_free_credit and not is_admin(user, settings):
        # A job that died with the server must not hold the credit.
        _fail_stale_jobs(db=db, user=user)
        _lock_user_jobs(db=db, user=user)
        _enforce_free_credit_rate_limit(db=db, user=user)

    job = GenerationJob(
        id=str(uuid.uuid4()),
        owner_user_id=user.id,
        status="pending",
        topic=payload.topic,
        audience=payload.audience,
        num_units=payload.num_units,
        lessons_per_unit=payload.lessons_per_unit,
        course_type=payload.course_type,
        language=payload.language,
        learning_goals=payload.learning_goals,
        level=payload.level,
        notes=payload.notes,
        reading_style=payload.reading_style,
        uses_free_credit=uses_free_credit,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    # model_config is passed in-memory to the background task only.
    background_tasks.add_task(run_generation_job, job.id, model_config)
    return job


@router.get("", response_model=list[GenerationJobResponse])
def list_generation_jobs(
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> list[GenerationJob]:
    _fail_stale_jobs(db=db, user=user)
    return (
        db.query(GenerationJob)
        .filter(
            GenerationJob.owner_user_id == user.id,
            GenerationJob.created_at >= datetime.now(UTC) - _RECENT_JOBS_WINDOW,
        )
        .order_by(GenerationJob.created_at.desc())
        .limit(_RECENT_JOBS_LIMIT)
        .all()
    )


@router.get("/{job_id}", response_model=GenerationJobResponse)
def get_generation_job(
    job_id: str,
    db: Session = Depends(get_db),
    user: AuthenticatedUser = Depends(get_current_user),
) -> GenerationJob:
    _fail_stale_jobs(db=db, user=user)
    job = db.get(GenerationJob, job_id)
    if job is None or job.owner_user_id != user.id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="We can't find that course."
        )
    return job

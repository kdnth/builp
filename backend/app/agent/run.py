"""Runs one generation job end to end and persists the result.

This is the function FastAPI's BackgroundTasks calls, after the request
that created the job has already returned. It opens its own DB session
(the request's session is gone by the time this runs) and is the only
place that moves a GenerationJob row from pending -> running ->
succeeded | failed.
"""

import logging
import traceback

import anthropic
from sqlalchemy.orm import Session

from app.agent.budget import TokenBudget, TokenBudgetExceeded, job_token_budget
from app.agent.graph import run_generation
from app.agent.llm import (
    CallUsage,
    GenerationModelConfig,
    default_free_credit_model_config,
)
from app.agent.metrics import (
    DatabaseMetricsReporter,
    StageMetrics,
    summarize_job_metrics,
)
from app.agent.progress import DatabaseProgressReporter
from app.agent.schemas import ScreeningDecision
from app.agent.screening import screen_topic
from app.database import SessionLocal
from app.models import Course as CourseModel
from app.models import GenerationJob

logger = logging.getLogger(__name__)


def _sanitize_error(message: str, *, secrets: list[str]) -> str:
    sanitized = message
    for secret in secrets:
        normalized = secret.strip()
        if normalized:
            sanitized = sanitized.replace(normalized, "[REDACTED]")
    return sanitized


def _job_metrics(db: Session, job_id: str) -> dict | None:
    try:
        return summarize_job_metrics(db, job_id)
    except Exception:
        logger.exception("Could not summarize metrics for job %s", job_id)
        return None


def _friendly_error(exc: Exception, *, own_key: bool) -> str:
    """What the learner reads. It names what they can do, never the cause."""
    if isinstance(exc, anthropic.APIStatusError):
        if "credit balance" in str(exc).lower():
            return (
                "Your Anthropic account is out of credits. Add credits, then try again."
                if own_key
                else "Course generation is unavailable right now. Try again later."
            )
        if exc.status_code in (401, 403):
            return (
                "Anthropic did not accept your API key. Check the key and try again."
                if own_key
                else "Course generation is unavailable right now. Try again later."
            )
        if exc.status_code == 429 or exc.status_code >= 500:
            return "The AI service is busy right now. Try again in a few minutes."
    if isinstance(exc, anthropic.APIConnectionError):
        return "Could not reach the AI service. Try again in a few minutes."
    if isinstance(exc, TokenBudgetExceeded):
        return (
            "This course grew past the size limit for one request. Try fewer "
            "units or lessons."
        )
    return "Something went wrong while writing this course. Try again."


def _fail(
    db: Session,
    job: GenerationJob,
    exc: Exception,
    model_config: GenerationModelConfig,
) -> None:
    """The top-level job boundary: every failure, model error included, must
    land in the job row rather than crash a background thread silently.

    `job.error` is for the learner. For a developer, search the logs for
    GENERATION_FAILED, or read `metrics -> 'error'` on the job row."""
    db.refresh(job)  # The progress reporter moves `stage` in its own session.
    secrets = [model_config.api_key or ""]
    details = {
        "type": type(exc).__name__,
        "message": _sanitize_error(str(exc), secrets=secrets)[:2000],
        "stage": job.stage,
        "own_key": model_config.api_key is not None,
    }
    trace = "".join(traceback.format_exception(exc))
    logger.error(
        "GENERATION_FAILED job=%s stage=%s type=%s own_key=%s\n%s",
        job.id,
        details["stage"],
        details["type"],
        details["own_key"],
        _sanitize_error(trace, secrets=secrets),
    )
    job.status = "failed"
    job.error = _friendly_error(exc, own_key=model_config.api_key is not None)
    job.metrics = {**(_job_metrics(db, job.id) or {}), "error": details}
    db.commit()


def _screen(
    job: GenerationJob,
    model_config: GenerationModelConfig,
    metrics: DatabaseMetricsReporter,
    budget: TokenBudget,
) -> ScreeningDecision:
    calls: list[CallUsage] = []
    passed = False
    try:
        decision = screen_topic(
            topic=job.topic,
            audience=job.audience,
            learning_goals=job.learning_goals,
            notes=job.notes,
            model_config=model_config,
            calls=calls,
            budget=budget,
        )
        passed = True
        return decision
    finally:
        metrics.record_stage(
            StageMetrics(stage="screening", passed=passed, calls=calls)
        )


def run_generation_job(
    job_id: str, model_config: GenerationModelConfig | None = None
) -> None:
    db = SessionLocal()
    active_model_config = model_config or default_free_credit_model_config()
    try:
        job = db.get(GenerationJob, job_id)
        if job is None:
            return

        job.status = "running"
        job.stage = "screening"
        job.lessons_total = job.num_units * job.lessons_per_unit
        job.lessons_completed = 0
        db.commit()

        metrics_reporter = DatabaseMetricsReporter(job.id, SessionLocal)
        budget = TokenBudget(job_token_budget(job.num_units, job.lessons_per_unit))
        try:
            decision = _screen(job, active_model_config, metrics_reporter, budget)
        except Exception as exc:
            _fail(db, job, exc, active_model_config)
            return

        if not decision.allowed:
            job.status = "refused"
            job.refusal_category = decision.category
            job.refusal_reason = decision.reason
            job.metrics = _job_metrics(db, job.id)
            db.commit()
            return

        job.stage = "outline"
        db.commit()

        try:
            course = run_generation(
                topic=job.topic,
                audience=job.audience,
                num_units=job.num_units,
                lessons_per_unit=job.lessons_per_unit,
                course_type=job.course_type,
                language=job.language,
                level=job.level,
                learning_goals=job.learning_goals,
                notes=job.notes,
                reading_style=job.reading_style,
                model_config=active_model_config,
                progress=DatabaseProgressReporter(job.id, SessionLocal),
                metrics=metrics_reporter,
                budget=budget,
            )
        except Exception as exc:
            _fail(db, job, exc, active_model_config)
            return

        if db.get(CourseModel, course.id) is None:
            db.add(
                CourseModel(
                    id=course.id,
                    title=course.title,
                    course_type=course.courseType,
                    data=course.model_dump(mode="json"),
                    owner_user_id=job.owner_user_id,
                )
            )

        job.status = "succeeded"
        job.course_id = course.id
        job.metrics = _job_metrics(db, job.id)
        db.commit()
    finally:
        db.close()

"""Per-step generation metrics.

Every step records one row: how many attempts it needed, which errors it
hit, which activities were dropped, and how many tokens it used. Parallel
lessons each insert their own row. run.py writes the job summary at the end.
"""

import logging
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Literal, Protocol

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.agent.llm import CallUsage
from app.models import GenerationStageMetric

logger = logging.getLogger(__name__)

StageName = Literal["screening", "plan", "lesson"]


@dataclass
class StageMetrics:
    stage: StageName
    passed: bool = True
    attempts: int = 1
    calls: list[CallUsage] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    dropped: list[str] = field(default_factory=list)
    lesson: str | None = None

    def totals(self) -> dict[str, int]:
        return {
            "input_tokens": sum(call.input_tokens for call in self.calls),
            "output_tokens": sum(call.output_tokens for call in self.calls),
            "cache_read_tokens": sum(call.cache_read_tokens for call in self.calls),
            "cache_creation_tokens": sum(
                call.cache_creation_tokens for call in self.calls
            ),
        }


class MetricsReporter(Protocol):
    def record_stage(self, metrics: StageMetrics) -> None: ...


class NoopMetricsReporter:
    def record_stage(self, metrics: StageMetrics) -> None:
        pass


class DatabaseMetricsReporter:
    def __init__(self, job_id: str, session_factory: Callable[[], Session]):
        self._job_id = job_id
        self._session_factory = session_factory

    def record_stage(self, metrics: StageMetrics) -> None:
        # Measurement must never fail a generation job.
        try:
            totals = metrics.totals()
            with self._session_factory() as db:
                db.add(
                    GenerationStageMetric(
                        job_id=self._job_id,
                        stage=metrics.stage,
                        passed=metrics.passed,
                        attempts=metrics.attempts,
                        detail={
                            "calls": [call.as_dict() for call in metrics.calls],
                            "errors": metrics.errors,
                            "dropped": metrics.dropped,
                            "lesson": metrics.lesson,
                        },
                        **totals,
                    )
                )
                db.commit()
        except Exception:
            logger.exception("Could not record stage metrics for job %s", self._job_id)


def summarize_job_metrics(db: Session, job_id: str) -> dict[str, object]:
    """Roll the stage rows of one job into a summary for `generation_jobs`."""
    rows = db.scalars(
        select(GenerationStageMetric).where(GenerationStageMetric.job_id == job_id)
    ).all()

    stages: dict[str, dict[str, int]] = {}
    calls: dict[str, int] = {}
    tokens = {
        "input_tokens": 0,
        "output_tokens": 0,
        "cache_read_tokens": 0,
        "cache_creation_tokens": 0,
    }

    for row in rows:
        stage = stages.setdefault(
            row.stage,
            {"runs": 0, "attempts": 0, "not_passed": 0, "errors": 0, "dropped": 0},
        )
        stage["runs"] += 1
        stage["attempts"] += row.attempts
        if not row.passed:
            stage["not_passed"] += 1
        stage["errors"] += len((row.detail or {}).get("errors", []))
        stage["dropped"] += len((row.detail or {}).get("dropped", []))

        for call in (row.detail or {}).get("calls", []):
            purpose = str(call.get("purpose", "unknown"))
            calls[purpose] = calls.get(purpose, 0) + 1

        for key in tokens:
            tokens[key] += getattr(row, key)

    return {
        "stages": stages,
        "calls": calls,
        "tokens": tokens,
        "recorded_at": datetime.now(UTC).isoformat(),
    }

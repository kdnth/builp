"""A hard token ceiling for one whole job.

The ceiling is sized from what was requested (units x lessons), so a job
that keeps retrying or writes far more than asked stops instead of
spending without limit.

Every call asks `ensure_available` first and reports its usage after. The
check comes before the call, so work that is already paid for is kept: the
lessons that did not fit in the budget are the only ones missing.
"""

import os
from threading import Lock

from app.agent.llm import CallUsage
from app.agent.size import size_limits

DEFAULT_BASE_TOKENS = 40_000
DEFAULT_UNIT_TOKENS = 2_000
DEFAULT_LESSON_TOKENS = 40_000


class TokenBudgetExceeded(Exception):
    def __init__(self, spent: int, limit: int):
        self.spent = spent
        self.limit = limit
        super().__init__(
            f"Generation stopped: used {spent:,} tokens, over the {limit:,} "
            "token budget for this job."
        )


class TokenBudget:
    """One counter shared by every call in a job, parallel ones included."""

    def __init__(self, limit: int):
        self.limit = limit
        self._spent = 0
        self._lock = Lock()

    @property
    def spent(self) -> int:
        with self._lock:
            return self._spent

    def ensure_available(self) -> None:
        spent = self.spent
        if spent >= self.limit:
            raise TokenBudgetExceeded(spent, self.limit)

    def record(self, usage: CallUsage) -> None:
        # input_tokens already includes tokens written to and read from the
        # prompt cache. Reads cost about a tenth, so they are left out.
        spent = usage.input_tokens - usage.cache_read_tokens + usage.output_tokens
        with self._lock:
            self._spent += spent


def _env_int(name: str, default: int) -> int:
    override = os.getenv(name)
    if override and override.strip():
        return int(override.strip())
    return default


def job_token_budget(num_units: int | None, lessons_per_unit: int | None) -> int:
    """The token ceiling for one job, sized from what was requested,
    or from the most we would write when the size was left to us.

    Each allowance leaves room for a retry. It is a safety limit, not a cost
    estimate. The base covers screening and the course plan.
    """
    base = _env_int("COURSE_GEN_TOKEN_BUDGET_BASE", DEFAULT_BASE_TOKENS)
    per_unit = _env_int("COURSE_GEN_TOKEN_BUDGET_PER_UNIT", DEFAULT_UNIT_TOKENS)
    per_lesson = _env_int("COURSE_GEN_TOKEN_BUDGET_PER_LESSON", DEFAULT_LESSON_TOKENS)
    limits = size_limits(num_units, lessons_per_unit)
    return base + per_unit * limits.units + per_lesson * limits.lessons

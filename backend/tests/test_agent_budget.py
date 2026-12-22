import pytest

from app.agent.budget import TokenBudget, TokenBudgetExceeded, job_token_budget
from app.agent.llm import CallUsage


def test_cached_input_is_not_charged_and_nothing_is_counted_twice():
    budget = TokenBudget(10_000)
    # input_tokens is the total: 200 fresh, 300 written to cache, 500 read.
    budget.record(
        CallUsage(
            purpose="lesson",
            tier="standard",
            input_tokens=1000,
            output_tokens=100,
            cache_read_tokens=500,
            cache_creation_tokens=300,
        )
    )

    assert budget.spent == 600


def test_a_spent_budget_stops_the_next_call_not_the_last_one():
    budget = TokenBudget(100)
    budget.ensure_available()
    budget.record(CallUsage(purpose="plan", tier="standard", output_tokens=150))

    with pytest.raises(TokenBudgetExceeded):
        budget.ensure_available()


def test_the_budget_grows_with_the_request_and_can_be_overridden(monkeypatch):
    assert job_token_budget(3, 3) > job_token_budget(1, 1)

    monkeypatch.setenv("COURSE_GEN_TOKEN_BUDGET_BASE", "0")
    monkeypatch.setenv("COURSE_GEN_TOKEN_BUDGET_PER_UNIT", "0")
    monkeypatch.setenv("COURSE_GEN_TOKEN_BUDGET_PER_LESSON", "7")
    assert job_token_budget(2, 3) == 42

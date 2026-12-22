"""Builders for agent objects used across tests."""

from app.agent.schemas import CoursePlan, LessonContent
from tests.fake_anthropic import lesson_answer, plan_answer


def make_plan(num_units: int = 1, num_lessons: int = 1, **overrides) -> CoursePlan:
    return CoursePlan.model_validate(plan_answer(num_units, num_lessons, **overrides))


def make_lesson_content(
    *, activities: list | None = None, sections: list | None = None, code_practice=None
) -> LessonContent:
    """A lesson with one section, unless sections are given."""
    if sections is None:
        sections = [
            {"title": "Section", "markdown": "Text.", "activities": activities or []}
        ]
    return LessonContent.model_validate(
        lesson_answer(sections=sections, code_practice=code_practice)
    )

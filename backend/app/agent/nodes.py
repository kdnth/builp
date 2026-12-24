"""The model-backed steps of generation: plan the course, write a lesson.

There is no review step. A step is tried a second time only when the first
answer cannot be used at all. Anything short of that ships, and the
course's author fixes it in the editor.
"""

import logging
from collections.abc import Callable
from dataclasses import dataclass, field

from app.agent import prompts
from app.agent.budget import TokenBudget
from app.agent.checks import check_function_practice_consistency, clean_lesson_content
from app.agent.llm import (
    CallUsage,
    GenerationModelConfig,
    UnreadableOutput,
    invoke_structured,
)
from app.agent.schemas import (
    CoursePlan,
    GeneratedFunctionPractice,
    LessonContent,
    LessonContentWithGames,
)
from app.agent.size import size_limits
from app.schemas.course import CourseType
from app.schemas.generation import CodePracticeChoice, LearnerLevel, ReadingStyle

logger = logging.getLogger(__name__)

MAX_ATTEMPTS = 2


@dataclass
class StepLog:
    """What a step did, for the metrics. Filled in as the step runs, so it
    is there even when the step raises."""

    attempts: int = 0
    calls: list[CallUsage] = field(default_factory=list)
    errors: list[str] = field(default_factory=list)
    dropped: list[str] = field(default_factory=list)


def _retry_unreadable[T](call: Callable[[], T], log: StepLog) -> T:
    while True:
        log.attempts += 1
        try:
            return call()
        except UnreadableOutput as exc:
            log.errors.append(str(exc)[:500])
            if log.attempts >= MAX_ATTEMPTS:
                raise


def plan_course(
    *,
    topic: str,
    audience: str,
    num_units: int | None,
    lessons_per_unit: int | None,
    course_type: CourseType,
    language: CodePracticeChoice,
    level: LearnerLevel,
    learning_goals: str | None,
    notes: str | None,
    model_config: GenerationModelConfig,
    budget: TokenBudget,
    log: StepLog,
) -> CoursePlan:
    messages = prompts.course_plan_prompt(
        topic=topic,
        audience=audience,
        num_units=num_units,
        lessons_per_unit=lessons_per_unit,
        course_type=course_type,
        language=language,
        level=level,
        learning_goals=learning_goals,
        notes=notes,
    )
    plan = _retry_unreadable(
        lambda: invoke_structured(
            schema=CoursePlan,
            messages=messages,
            tier="standard",
            model_config=model_config,
            purpose="plan",
            calls=log.calls,
            budget=budget,
        ),
        log,
    )
    return fit_plan(plan, num_units, lessons_per_unit, language)


def fit_plan(
    plan: CoursePlan,
    num_units: int | None,
    lessons_per_unit: int | None,
    language: CodePracticeChoice,
) -> CoursePlan:
    """Hold the plan to what was requested, or to our own limits where the
    size was left to us. The size decides what a job costs and the language
    was the user's choice, so neither is left to the model."""
    limits = size_limits(num_units, lessons_per_unit)
    units = []
    left = limits.lessons
    for unit in plan.units[: limits.units]:
        lessons = unit.lessons[: min(limits.lessons_per_unit, left)]
        if lessons:
            units.append(unit.model_copy(update={"lessons": lessons}))
            left -= len(lessons)
    policy = plan.code_practice_policy if language == "auto" else language
    return plan.model_copy(update={"units": units, "code_practice_policy": policy})


def write_lesson(
    *,
    plan: CoursePlan,
    unit_index: int,
    lesson_index: int,
    reading_style: ReadingStyle,
    model_config: GenerationModelConfig,
    budget: TokenBudget,
    log: StepLog,
) -> LessonContent:
    messages = prompts.lesson_content_prompt(
        plan=plan,
        unit_index=unit_index,
        lesson_index=lesson_index,
        reading_style=reading_style,
    )
    schema = LessonContentWithGames if prompts.uses_games(plan) else LessonContent
    content = _retry_unreadable(
        lambda: invoke_structured(
            schema=schema,
            messages=messages,
            tier="standard",
            model_config=model_config,
            purpose="lesson",
            calls=log.calls,
            budget=budget,
        ),
        log,
    )
    content, dropped = clean_lesson_content(content)
    log.dropped += dropped

    practice = content.code_practice
    if practice is not None:
        practice = _working_code_practice(
            practice,
            plan=plan,
            unit_index=unit_index,
            lesson_index=lesson_index,
            reading_style=reading_style,
            model_config=model_config,
            budget=budget,
            log=log,
        )
    return content.model_copy(update={"code_practice": practice})


def _working_code_practice(
    practice: GeneratedFunctionPractice,
    *,
    plan: CoursePlan,
    unit_index: int,
    lesson_index: int,
    reading_style: ReadingStyle,
    model_config: GenerationModelConfig,
    budget: TokenBudget,
    log: StepLog,
) -> GeneratedFunctionPractice | None:
    """A code practice whose own solution fails its tests cannot be passed
    by a learner either. Ask for it once more, then leave it out."""
    language = plan.code_practice_policy
    wanted = plan.units[unit_index].lessons[lesson_index].include_code_practice
    if language == "none" or not wanted:
        return None

    problem = check_function_practice_consistency(practice, language=language)
    if problem is None:
        return practice

    try:
        fixed = invoke_structured(
            schema=GeneratedFunctionPractice,
            messages=prompts.code_practice_fix_prompt(
                plan=plan,
                unit_index=unit_index,
                lesson_index=lesson_index,
                reading_style=reading_style,
                practice=practice,
                problem=problem,
            ),
            tier="standard",
            model_config=model_config,
            purpose="code_practice_fix",
            calls=log.calls,
            budget=budget,
        )
        problem = check_function_practice_consistency(fixed, language=language)
    except Exception as exc:
        # The lesson itself is written and paid for. Keep it.
        logger.warning("Could not fix a code practice: %s", exc)
        problem = str(exc)
    if problem is None:
        return fixed
    log.dropped.append(f"code practice: {problem[:300]}")
    return None

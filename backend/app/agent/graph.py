"""The LangGraph workflow: plan -> write every lesson in parallel -> assemble.

The two model-backed steps are injected (defaulting to app.agent.nodes), so
the fan-out and assembly can be tested without a model.
"""

import logging
import operator
from collections.abc import Callable
from typing import Annotated, TypedDict

from langgraph.graph import END, START, StateGraph
from langgraph.graph.state import CompiledStateGraph
from langgraph.types import Command, Send

from app.agent import nodes as default_nodes
from app.agent.assemble import assemble_course, assemble_lesson, placeholder_lesson
from app.agent.budget import TokenBudget, job_token_budget
from app.agent.llm import GenerationModelConfig, default_free_credit_model_config
from app.agent.metrics import MetricsReporter, NoopMetricsReporter, StageMetrics
from app.agent.nodes import StepLog
from app.agent.progress import NoopProgressReporter, ProgressReporter
from app.agent.schemas import CoursePlan, LessonContent
from app.schemas.course import CodeLanguage, Course, CourseType, Lesson
from app.schemas.generation import CodePracticeChoice, LearnerLevel, ReadingStyle

logger = logging.getLogger(__name__)

PlanFn = Callable[..., CoursePlan]
LessonFn = Callable[..., LessonContent]

# Enough to keep a course quick, low enough for a new API key's rate limit.
MAX_PARALLEL_LESSONS = 5


class LessonRecord(TypedDict):
    unit_index: int
    lesson_index: int
    lesson: Lesson
    error: Exception | None


class GenerationState(TypedDict):
    topic: str
    audience: str
    num_units: int | None
    lessons_per_unit: int | None
    course_type: CourseType
    language: CodePracticeChoice
    level: LearnerLevel
    learning_goals: str | None
    notes: str | None
    reading_style: ReadingStyle
    model_config: GenerationModelConfig
    progress: ProgressReporter
    metrics: MetricsReporter
    budget: TokenBudget
    plan: CoursePlan
    lesson_records: Annotated[list[LessonRecord], operator.add]
    course: Course


def _step_metrics(
    stage: str, log: StepLog, *, passed: bool, lesson: str | None = None
) -> StageMetrics:
    return StageMetrics(
        stage=stage,
        passed=passed,
        attempts=log.attempts,
        calls=log.calls,
        errors=log.errors,
        dropped=log.dropped,
        lesson=lesson,
    )


def build_graph(
    *,
    plan_fn: PlanFn = default_nodes.plan_course,
    lesson_fn: LessonFn = default_nodes.write_lesson,
) -> CompiledStateGraph:
    def node_plan(state: GenerationState) -> Command:
        log = StepLog()
        plan: CoursePlan | None = None
        try:
            plan = plan_fn(
                topic=state["topic"],
                audience=state["audience"],
                num_units=state["num_units"],
                lessons_per_unit=state["lessons_per_unit"],
                course_type=state["course_type"],
                language=state["language"],
                level=state["level"],
                learning_goals=state["learning_goals"],
                notes=state["notes"],
                model_config=state["model_config"],
                budget=state["budget"],
                log=log,
            )
        finally:
            state["metrics"].record_stage(
                _step_metrics("plan", log, passed=plan is not None)
            )

        progress = state["progress"]
        progress.set_lessons_total(sum(len(unit.lessons) for unit in plan.units))
        progress.stage("lessons")
        return Command(
            update={"plan": plan},
            goto=[
                Send(
                    "write_lesson",
                    {
                        "plan": plan,
                        "unit_index": unit_index,
                        "lesson_index": lesson_index,
                        "reading_style": state["reading_style"],
                        "model_config": state["model_config"],
                        "progress": progress,
                        "metrics": state["metrics"],
                        "budget": state["budget"],
                    },
                )
                for unit_index, unit in enumerate(plan.units)
                for lesson_index in range(len(unit.lessons))
            ],
        )

    def node_write_lesson(payload: dict) -> dict:
        plan: CoursePlan = payload["plan"]
        unit_index, lesson_index = payload["unit_index"], payload["lesson_index"]
        planned = plan.units[unit_index].lessons[lesson_index]
        policy = plan.code_practice_policy
        code_language: CodeLanguage = policy if policy != "none" else "javascript"

        log = StepLog()
        error: Exception | None = None
        try:
            content = lesson_fn(
                plan=plan,
                unit_index=unit_index,
                lesson_index=lesson_index,
                reading_style=payload["reading_style"],
                model_config=payload["model_config"],
                budget=payload["budget"],
                log=log,
            )
            lesson = assemble_lesson(
                planned.title.strip() or "Untitled lesson", content, code_language
            )
        except Exception as exc:
            # One lesson must not take the others down with it. `assemble`
            # decides whether enough of the course was written.
            logger.warning("Could not write lesson %r: %s", planned.title, exc)
            error = exc
            lesson = placeholder_lesson(planned)

        payload["metrics"].record_stage(
            _step_metrics("lesson", log, passed=error is None, lesson=planned.title)
        )
        payload["progress"].lesson_completed()
        record: LessonRecord = {
            "unit_index": unit_index,
            "lesson_index": lesson_index,
            "lesson": lesson,
            "error": error,
        }
        return {"lesson_records": [record]}

    def node_assemble(state: GenerationState) -> dict:
        state["progress"].stage("assembling")
        records = sorted(
            state["lesson_records"], key=lambda r: (r["unit_index"], r["lesson_index"])
        )
        errors = [record["error"] for record in records if record["error"]]
        if len(errors) * 2 > len(records):
            raise errors[0]

        plan = state["plan"]
        unit_lessons: list[list[Lesson]] = [[] for _ in plan.units]
        for record in records:
            unit_lessons[record["unit_index"]].append(record["lesson"])
        return {
            "course": assemble_course(
                plan, unit_lessons, course_type=state["course_type"]
            )
        }

    graph = StateGraph(GenerationState)
    graph.add_node("plan_course", node_plan)
    graph.add_node("write_lesson", node_write_lesson)
    graph.add_node("assemble", node_assemble)
    graph.add_edge(START, "plan_course")
    graph.add_edge("write_lesson", "assemble")
    graph.add_edge("assemble", END)
    return graph.compile()


def run_generation(
    *,
    topic: str,
    audience: str,
    num_units: int | None,
    lessons_per_unit: int | None,
    course_type: CourseType = "programming",
    language: CodePracticeChoice = "javascript",
    level: LearnerLevel = "beginner",
    learning_goals: str | None = None,
    notes: str | None = None,
    reading_style: ReadingStyle = "single",
    model_config: GenerationModelConfig | None = None,
    progress: ProgressReporter | None = None,
    metrics: MetricsReporter | None = None,
    budget: TokenBudget | None = None,
    graph: CompiledStateGraph | None = None,
) -> Course:
    compiled = graph or build_graph()
    result = compiled.invoke(
        {
            "topic": topic,
            "audience": audience,
            "num_units": num_units,
            "lessons_per_unit": lessons_per_unit,
            "course_type": course_type,
            "language": language,
            "level": level,
            "learning_goals": learning_goals,
            "notes": notes,
            "reading_style": reading_style,
            "model_config": model_config or default_free_credit_model_config(),
            "progress": progress or NoopProgressReporter(),
            "metrics": metrics or NoopMetricsReporter(),
            "budget": budget
            or TokenBudget(job_token_budget(num_units, lessons_per_unit)),
            "lesson_records": [],
        },
        {"max_concurrency": MAX_PARALLEL_LESSONS},
    )
    return result["course"]

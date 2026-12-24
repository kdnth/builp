"""Turn generated output into the real Course shape.

The model writes content; code assigns identity. Ids are bookkeeping the
model has no reason to get right, so they are assigned here.
"""

import uuid

from app.agent import schemas as gen
from app.covers import default_cover
from app.schemas import course as course_schema


def _new_id() -> str:
    return str(uuid.uuid4())


def _title(text: str, fallback: str) -> str:
    return text.strip() or fallback


CourseActivity = (
    course_schema.MatchingActivity
    | course_schema.MultipleChoiceActivity
    | course_schema.OrderingActivity
    | course_schema.CategorizeActivity
    | course_schema.NumericActivity
)


def _assemble_activity(activity: gen.GeneratedActivity) -> CourseActivity:
    if isinstance(activity, gen.GeneratedMatchingActivity):
        return course_schema.MatchingActivity(
            type="matching",
            id=_new_id(),
            explanation=activity.explanation or None,
            pairs=[
                course_schema.MatchingPair(
                    id=_new_id(), term=pair.term, definition=pair.definition
                )
                for pair in activity.pairs
            ],
        )

    if isinstance(activity, gen.GeneratedOrderingActivity):
        return course_schema.OrderingActivity(
            type="ordering",
            id=_new_id(),
            explanation=activity.explanation or None,
            basis=activity.basis,
            items=activity.items,
        )

    if isinstance(activity, gen.GeneratedCategorizeActivity):
        return course_schema.CategorizeActivity(
            type="categorize",
            id=_new_id(),
            explanation=activity.explanation or None,
            categories=activity.categories,
            items=[
                course_schema.CategorizeItem(
                    id=_new_id(), text=item.text, category=item.category
                )
                for item in activity.items
            ],
        )

    if isinstance(activity, gen.GeneratedNumericActivity):
        return course_schema.NumericActivity(
            type="numeric",
            id=_new_id(),
            explanation=activity.explanation or None,
            question=activity.question,
            answer=activity.answer,
            tolerance=activity.tolerance,
            unit=activity.unit or None,
        )

    return course_schema.MultipleChoiceActivity(
        type="multipleChoice",
        id=_new_id(),
        explanation=activity.explanation or None,
        passage=activity.passage or None,
        question=activity.question,
        options=activity.options,
        correctIndex=activity.correct_index,
    )


def _assemble_code_practice(
    practice: gen.GeneratedFunctionPractice, language: course_schema.CodeLanguage
) -> course_schema.FunctionCodePractice:
    return course_schema.FunctionCodePractice(
        type="function",
        id=_new_id(),
        title=_title(practice.title, "Code practice"),
        language=language,
        functionSignature=practice.function_signature,
        description=practice.description,
        testSuite=[
            course_schema.TestCase(input=tc.input, expectedOutput=tc.expected_output)
            for tc in practice.test_suite
        ],
    )


def assemble_lesson(
    title: str,
    content: gen.LessonContent,
    language: course_schema.CodeLanguage,
) -> course_schema.Lesson:
    """One page for each written section, a check page after a section that
    has activities, and the code practice after the last section."""
    pages: list[course_schema.LessonPage] = []

    for index, section in enumerate(content.sections):
        pages.append(
            course_schema.WrittenPage(
                kind="written",
                written=course_schema.WrittenLesson(
                    id=_new_id(),
                    title=_title(section.title, title),
                    markdown=section.markdown,
                ),
            )
        )

        is_last_section = index == len(content.sections) - 1
        if is_last_section and content.code_practice is not None:
            pages.append(
                course_schema.CodePage(
                    kind="code",
                    practice=_assemble_code_practice(content.code_practice, language),
                )
            )

        if section.activities:
            pages.append(
                course_schema.InteractivePage(
                    kind="interactive",
                    practice=course_schema.InteractivePractice(
                        id=_new_id(),
                        title=f"{_title(section.title, title)} check",
                        activities=[
                            _assemble_activity(activity)
                            for activity in section.activities
                        ],
                    ),
                )
            )

    return course_schema.Lesson(id=_new_id(), title=title, pages=pages)


def placeholder_lesson(planned: gen.PlannedLesson) -> course_schema.Lesson:
    """Stands in for a lesson that could not be written, so one failed call
    does not cost the learner the rest of the course."""
    title = _title(planned.title, "Untitled lesson")
    return course_schema.Lesson(
        id=_new_id(),
        title=title,
        pages=[
            course_schema.WrittenPage(
                kind="written",
                written=course_schema.WrittenLesson(
                    id=_new_id(),
                    title=title,
                    markdown=(
                        f"**Goal:** {planned.goal}\n\n"
                        "We couldn't write this lesson. If this is your course, tap "
                        "**Edit course** to add it."
                    ),
                ),
            )
        ],
    )


def assemble_course(
    plan: gen.CoursePlan,
    unit_lessons: list[list[course_schema.Lesson]],
    *,
    course_type: course_schema.CourseType,
) -> course_schema.Course:
    """`unit_lessons[i]` are the lessons for `plan.units[i]`, in order."""
    units = [
        course_schema.Unit(
            id=_new_id(), title=_title(unit.title, f"Unit {index}"), lessons=lessons
        )
        for index, (unit, lessons) in enumerate(
            zip(plan.units, unit_lessons, strict=True), start=1
        )
    ]
    course_id, title = _new_id(), _title(plan.title, "Untitled course")
    cover = default_cover(course_id, title)
    if plan.cover_art != "letter":
        cover.art = plan.cover_art
    return course_schema.Course(
        id=course_id,
        title=title,
        cover=cover,
        courseType=course_type,
        units=units,
    )

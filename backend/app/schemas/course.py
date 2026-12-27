from typing import Annotated, Any, Literal

from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    model_validator,
)

from app.covers import Cover, readable_cover

# Field names below match the course JSON contract shared with the frontend
# (frontend/src/schemas/course.ts) exactly, camelCase included, so the two
# schemas stay easy to compare side by side. The backend is the source of
# truth: it never trusts the frontend's own validation.

CodeLanguage = Literal["javascript", "python"]
CourseType = Literal["programming", "general"]


class TestCase(BaseModel):
    model_config = ConfigDict(extra="ignore")

    input: list[Any]
    expectedOutput: Any


class WrittenLesson(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    markdown: str


class FunctionCodePractice(BaseModel):
    model_config = ConfigDict(extra="ignore")

    type: Literal["function"]
    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    language: CodeLanguage = "javascript"
    functionSignature: str = Field(min_length=1)
    description: str
    testSuite: list[TestCase] = Field(min_length=1)


class ComponentCodePractice(BaseModel):
    model_config = ConfigDict(extra="ignore")

    type: Literal["component"]
    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    starterFiles: dict[str, str]
    dependencies: dict[str, str]


CodePractice = Annotated[
    FunctionCodePractice | ComponentCodePractice,
    Field(discriminator="type"),
]


class MatchingPair(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(min_length=1)
    term: str = Field(min_length=1)
    definition: str = Field(min_length=1)


class MatchingActivity(BaseModel):
    model_config = ConfigDict(extra="ignore")

    type: Literal["matching"]
    id: str = Field(min_length=1)
    description: str | None = None
    explanation: str | None = None
    pairs: list[MatchingPair] = Field(min_length=1)


class Blank(BaseModel):
    model_config = ConfigDict(extra="ignore")

    position: int = Field(ge=0)
    accepted: list[str] = Field(min_length=1)


class FillBlankActivity(BaseModel):
    model_config = ConfigDict(extra="ignore")

    type: Literal["fillBlank"]
    id: str = Field(min_length=1)
    description: str | None = None
    explanation: str | None = None
    text: str = Field(min_length=1)
    blanks: list[Blank] = Field(min_length=1)


class MultipleChoiceActivity(BaseModel):
    model_config = ConfigDict(extra="ignore")

    type: Literal["multipleChoice"]
    id: str = Field(min_length=1)
    description: str | None = None
    explanation: str | None = None
    passage: str | None = Field(
        default=None, description="Markdown shown above the question."
    )
    question: str = Field(min_length=1)
    options: list[str] = Field(min_length=2)
    optionExplanations: list[str] | None = None
    correctIndex: int = Field(ge=0)


class OrderingActivity(BaseModel):
    """`items` are stored in the correct order. The viewer shuffles them."""

    model_config = ConfigDict(extra="ignore")

    type: Literal["ordering"]
    id: str = Field(min_length=1)
    description: str | None = None
    explanation: str | None = None
    basis: str = Field(
        min_length=1, description="What the order follows, e.g. 'chronological'."
    )
    items: list[str] = Field(min_length=3, max_length=8)


class CategorizeItem(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(min_length=1)
    text: str = Field(min_length=1)
    category: str = Field(min_length=1)


class CategorizeActivity(BaseModel):
    model_config = ConfigDict(extra="ignore")

    type: Literal["categorize"]
    id: str = Field(min_length=1)
    description: str | None = None
    explanation: str | None = None
    categories: list[str] = Field(min_length=2, max_length=4)
    items: list[CategorizeItem] = Field(min_length=3, max_length=8)


class NumericActivity(BaseModel):
    model_config = ConfigDict(extra="ignore")

    type: Literal["numeric"]
    id: str = Field(min_length=1)
    description: str | None = None
    explanation: str | None = None
    question: str = Field(min_length=1)
    answer: float
    tolerance: float = Field(default=0, ge=0)
    unit: str | None = None


class ScenarioChoice(BaseModel):
    model_config = ConfigDict(extra="ignore")

    text: str = Field(min_length=1)
    outcome: str = Field(min_length=1, description="What happens if you pick this.")


class ScenarioScene(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(min_length=1)
    text: str = Field(min_length=1)
    choices: list[ScenarioChoice] = Field(min_length=2, max_length=4)
    correctIndex: int = Field(ge=0)


class ScenarioActivity(BaseModel):
    """A short story. The best choice in a scene leads to the next one."""

    model_config = ConfigDict(extra="ignore")

    type: Literal["scenario"]
    id: str = Field(min_length=1)
    description: str | None = None
    explanation: str | None = None
    setup: str = Field(min_length=1)
    scenes: list[ScenarioScene] = Field(min_length=1, max_length=5)


class SpotMistakeActivity(BaseModel):
    """`segments` read as one passage, and one of them is wrong."""

    model_config = ConfigDict(extra="ignore")

    type: Literal["spotMistake"]
    id: str = Field(min_length=1)
    description: str | None = None
    explanation: str | None = None
    segments: list[str] = Field(min_length=3, max_length=8)
    mistakeIndex: int = Field(ge=0)
    correction: str = Field(min_length=1)


class EstimateActivity(BaseModel):
    """A guess on a slider. Within `tolerance` of the answer is close enough."""

    model_config = ConfigDict(extra="ignore")

    type: Literal["estimate"]
    id: str = Field(min_length=1)
    description: str | None = None
    explanation: str | None = None
    question: str = Field(min_length=1)
    min: float
    max: float
    step: float = Field(gt=0)
    answer: float
    tolerance: float = Field(ge=0)
    unit: str | None = None


def estimate_problem(
    *, low: float, high: float, step: float, answer: float, tolerance: float
) -> str | None:
    """Why no spot on the slider would count as right, or None."""
    if not low < answer < high:
        return "the answer is not between the two ends of the slider"
    if step > high - low:
        return "the slider step is bigger than the slider"
    nearest = low + round((answer - low) / step) * step
    if abs(nearest - answer) > tolerance + 1e-9:
        return "the slider steps over the answer"
    return None


InteractiveActivity = Annotated[
    MatchingActivity
    | FillBlankActivity
    | MultipleChoiceActivity
    | OrderingActivity
    | CategorizeActivity
    | NumericActivity
    | ScenarioActivity
    | SpotMistakeActivity
    | EstimateActivity,
    Field(discriminator="type"),
]


class InteractivePractice(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    activities: list[InteractiveActivity] = Field(min_length=1)


class WrittenPage(BaseModel):
    model_config = ConfigDict(extra="ignore")

    kind: Literal["written"]
    written: WrittenLesson


class CodePage(BaseModel):
    model_config = ConfigDict(extra="ignore")

    kind: Literal["code"]
    practice: CodePractice


class InteractivePage(BaseModel):
    model_config = ConfigDict(extra="ignore")

    kind: Literal["interactive"]
    practice: InteractivePractice


LessonPage = Annotated[
    WrittenPage | CodePage | InteractivePage,
    Field(discriminator="kind"),
]


class Lesson(BaseModel):
    """A lesson is an ordered list of pages. Courses written before pages
    existed carry `writtenLesson` and the two practice lists instead, and
    `lesson_pages` turns either shape into the same list."""

    model_config = ConfigDict(extra="ignore")

    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    pages: list[LessonPage] | None = None
    writtenLesson: WrittenLesson | None = None
    codePractices: list[CodePractice] = []
    interactivePractices: list[InteractivePractice] = []

    @model_validator(mode="after")
    def _has_content(self) -> "Lesson":
        if self.pages is not None:
            if not self.pages:
                raise ValueError("pages cannot be empty")
        elif self.writtenLesson is None:
            raise ValueError("a lesson needs pages, or a writtenLesson")
        return self


class Unit(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    lessons: list[Lesson] = Field(min_length=1)


class Course(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(min_length=1)
    title: str = Field(min_length=1)
    courseType: CourseType = "programming"
    units: list[Unit] = Field(min_length=1)
    forkedFromId: str | None = None
    # None until someone picks one. See app/covers.py for what shows then.
    cover: Annotated[Cover | None, BeforeValidator(readable_cover)] = None


class CourseAuthor(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    name: str
    verified: bool


class UpdateAuthorRequest(BaseModel):
    name: str = Field(max_length=200)


CourseVisibility = Literal["public", "link", "private"]


class CourseSummary(BaseModel):
    id: str
    title: str
    course_type: CourseType = "programming"
    unit_count: int
    lesson_count: int
    tags: list[str] = []
    owner_user_id: str | None = None
    author: CourseAuthor | None = None
    saved: bool = False
    visibility: CourseVisibility
    visibility_locked: bool = False
    cover: Cover


class PaginatedCourses(BaseModel):
    items: list[CourseSummary]
    total: int


class CourseDetail(Course):
    """Course content plus the DB-side metadata that was never part of the
    JSON contract: tags, authorship and privacy. Kept separate from Course itself so
    the upload/generation path (which only ever produces course content)
    doesn't need to know these fields exist."""

    tags: list[str] = []
    owner_user_id: str | None = None
    author: CourseAuthor | None = None
    saved: bool = False
    visibility: CourseVisibility
    visibility_locked: bool = False
    # Whether the person asking may change it: an admin, or the author of a
    # course that isn't locked.
    can_set_visibility: bool = False


class UpdateTagsRequest(BaseModel):
    tags: list[str]


class UpdateVisibilityRequest(BaseModel):
    visibility: CourseVisibility
    # Only for admins, and only with "private". Left out, an admin making
    # someone else's course private locks it.
    locked: bool | None = None


def lesson_pages(lesson: Lesson) -> list[LessonPage]:
    """The pages of a lesson, in order, whichever shape it was written in."""
    if lesson.pages:
        return lesson.pages

    pages: list[LessonPage] = []
    if lesson.writtenLesson is not None:
        pages.append(WrittenPage(kind="written", written=lesson.writtenLesson))
    pages += [
        CodePage(kind="code", practice=practice) for practice in lesson.codePractices
    ]
    pages += [
        InteractivePage(kind="interactive", practice=practice)
        for practice in lesson.interactivePractices
    ]
    return pages


def _activities(lesson: Lesson) -> list[InteractiveActivity]:
    return [
        activity
        for page in lesson_pages(lesson)
        if isinstance(page, InteractivePage)
        for activity in page.practice.activities
    ]


def ensure_unique_ids(course: Course) -> Course:
    """Rename repeated ids in place: the second "l1" becomes "l1-2".

    Progress is stored per lesson id, and answers per activity id, so a
    repeated id marks two things complete at once or locks a lesson for
    good. The result only depends on the course, so a stored course with
    repeated ids reads the same way every time.
    """

    def unique(value: str, seen: set[str], taken: set[str]) -> str:
        candidate, number = value, 2
        while candidate in seen or (candidate != value and candidate in taken):
            candidate = f"{value}-{number}"
            number += 1
        seen.add(candidate)
        return candidate

    def rename(items: list) -> None:
        taken = {item.id for item in items}
        seen: set[str] = set()
        for item in items:
            item.id = unique(item.id, seen, taken)

    rename(course.units)
    lessons = [lesson for unit in course.units for lesson in unit.lessons]
    rename(lessons)
    for lesson in lessons:
        pages = lesson_pages(lesson)
        rename([page.practice for page in pages if not isinstance(page, WrittenPage)])
        activities = _activities(lesson)
        rename(activities)
        for activity in activities:
            if isinstance(activity, MatchingActivity):
                rename(activity.pairs)
            elif isinstance(activity, CategorizeActivity):
                rename(activity.items)
            elif isinstance(activity, ScenarioActivity):
                rename(activity.scenes)
    return course


def _activity_problem(activity: InteractiveActivity) -> str | None:
    if isinstance(activity, MultipleChoiceActivity):
        if activity.correctIndex >= len(activity.options):
            return "the correct answer is not one of the options"
    elif isinstance(activity, CategorizeActivity):
        for item in activity.items:
            if item.category not in activity.categories:
                return (
                    f'"{item.text}" is in "{item.category}", which is not one of '
                    "the categories"
                )
    elif isinstance(activity, ScenarioActivity):
        for number, scene in enumerate(activity.scenes, start=1):
            if scene.correctIndex >= len(scene.choices):
                return f"the best choice in scene {number} is not one of the choices"
    elif isinstance(activity, SpotMistakeActivity):
        if activity.mistakeIndex >= len(activity.segments):
            return "the mistake is not one of the sentences"
    elif isinstance(activity, EstimateActivity):
        return estimate_problem(
            low=activity.min,
            high=activity.max,
            step=activity.step,
            answer=activity.answer,
            tolerance=activity.tolerance,
        )
    elif isinstance(activity, FillBlankActivity):
        count = activity.text.count("{{blank}}")
        if count != len(activity.blanks):
            return f"the text has {count} blanks but {len(activity.blanks)} answers"
    return None


def course_problems(course: Course) -> list[str]:
    """Mistakes that would stop a learner from ever finishing a lesson.
    Checked when a course is written, never when it is read."""
    problems: list[str] = []
    for unit in course.units:
        for lesson in unit.lessons:
            for number, activity in enumerate(_activities(lesson), start=1):
                problem = _activity_problem(activity)
                if problem:
                    problems.append(
                        f"{unit.title} > {lesson.title}, activity {number}: {problem}."
                    )
    return problems

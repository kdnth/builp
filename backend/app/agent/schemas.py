"""What the model is asked to write, and how its output is read.

Ids, positions, and other bookkeeping the model has no reason to get right
are assigned by code afterwards, in app/agent/assemble.py.

Two rules keep one small slip from failing a whole course:

1. Required fields are few, and limits ("at most 4 sections") live in the
   prompt and in code that trims, not in validation that raises.
2. Reading is tolerant. A nested value sent as a JSON-encoded string is
   decoded, and an activity that still does not fit its shape is dropped on
   its own. The course author can add or fix activities in the editor.
"""

import json
import logging
from typing import Annotated, Any, Literal, get_args

from pydantic import (
    BaseModel,
    BeforeValidator,
    Field,
    JsonValue,
    TypeAdapter,
    ValidationError,
    WithJsonSchema,
)

from app.covers import ART_GUIDE, COVER_ARTS, CoverArt

logger = logging.getLogger(__name__)

MAX_LESSON_ACTIVITIES = 8
MAX_LESSON_SECTIONS = 4


def _decode_json_string(value: object) -> object:
    """Models sometimes send a nested list or object as a JSON string."""
    if isinstance(value, str):
        try:
            return json.loads(value)
        except json.JSONDecodeError:
            return value
    return value


def _decode_container(value: object) -> object:
    """Like _decode_json_string, but only accepts a list or object back, so
    ordinary text such as "3" is left alone."""
    decoded = _decode_json_string(value)
    return decoded if isinstance(decoded, list | dict) else value


# The model writes a JSON string; the pipeline gets any JSON value. A schema
# node that allows "anything" is rejected by structured outputs.
JsonEncodedValue = Annotated[
    JsonValue,
    BeforeValidator(_decode_json_string),
    WithJsonSchema(
        {
            "type": "string",
            "description": (
                "JSON-encoded value. Examples: '3', '\"hello\"', 'true', "
                "'null', '[1, 2]', '{\"a\": 1}'."
            ),
        }
    ),
]

LessonProfile = Literal[
    "conceptual",
    "procedural",
    "quantitative",
    "narrative",
    "language",
    "programming",
]
CodePracticePolicy = Literal["none", "python", "javascript"]


# --- Step 1: the course plan (one call) ---------------------------------


class PlannedLesson(BaseModel):
    title: str
    goal: str = Field(description="What the learner can do after this lesson.")
    profile: Annotated[
        LessonProfile,
        BeforeValidator(
            lambda value: value if value in get_args(LessonProfile) else "conceptual"
        ),
    ] = Field(description="The kind of lesson this is.")
    include_code_practice: bool = Field(
        description="Whether this lesson has a runnable code exercise. Always "
        "false when the course's code_practice_policy is 'none'."
    )


class PlannedUnit(BaseModel):
    title: str
    goal: str = Field(description="What this unit covers, and why it comes here.")
    lessons: Annotated[list[PlannedLesson], BeforeValidator(_decode_container)] = Field(
        min_length=1
    )


class GlossaryTerm(BaseModel):
    term: str
    definition: str = Field(description="One line, in plain words.")


class CoursePlan(BaseModel):
    title: str
    audience: str = Field(
        description="Who this course is for, and what they already know."
    )
    units: Annotated[list[PlannedUnit], BeforeValidator(_decode_container)] = Field(
        min_length=1, description="In the order a learner should take them."
    )
    glossary: Annotated[list[GlossaryTerm], BeforeValidator(_decode_container)] = Field(
        description="Up to 20 key terms. Every lesson uses these words with "
        "these meanings."
    )
    conventions: str = Field(
        description="Units, notation, spelling variant, or dialect this course "
        "uses. Empty when none matter."
    )
    code_practice_policy: CodePracticePolicy = Field(
        description="Which language runnable code practices use, or 'none'."
    )
    cover_art: Annotated[
        CoverArt,
        BeforeValidator(lambda value: value if value in COVER_ARTS else "letter"),
    ] = Field(
        default="letter",
        description="The drawing on the cover that best suits this course's "
        f"subject. {ART_GUIDE}",
    )


# --- Step 2: lesson content (one call per lesson) -----------------------


def _type_field(name: str) -> Any:
    """`const` is not enforced by structured outputs, `enum` is."""
    return Field(json_schema_extra={"enum": [name]})


class GeneratedTestCase(BaseModel):
    input: Annotated[list[JsonEncodedValue], BeforeValidator(_decode_container)] = (
        Field(
            description="Function arguments, each JSON-encoded as a string. "
            "Examples: '1', '\"hello\"', 'true', '[1, 2]'."
        )
    )
    expected_output: JsonEncodedValue = Field(
        description="JSON-encoded return value of calling the reference "
        "solution with `input`."
    )


class GeneratedFunctionPractice(BaseModel):
    title: str
    function_signature: str = Field(
        description="e.g. 'add(a, b)', 'isPalindrome(s)', or 'is_palindrome(s)'."
    )
    description: str = Field(description="Instructions shown to the learner.")
    reference_solution: str = Field(
        description="A complete, correct function that implements "
        "function_signature. Used only to check the tests. Never shown to the "
        "learner."
    )
    test_suite: Annotated[
        list[GeneratedTestCase], BeforeValidator(_decode_container)
    ] = Field(min_length=1)


class GeneratedMatchingPair(BaseModel):
    term: str
    definition: str


class _GeneratedActivityBase(BaseModel):
    explanation: str = Field(
        default="",
        description="One or two sentences telling the learner why the answer "
        "is right, shown after they answer.",
    )


class GeneratedMatchingActivity(_GeneratedActivityBase):
    type: Literal["matching"] = _type_field("matching")
    pairs: Annotated[
        list[GeneratedMatchingPair], BeforeValidator(_decode_container)
    ] = Field(min_length=2)


class GeneratedMultipleChoiceActivity(_GeneratedActivityBase):
    type: Literal["multipleChoice"] = _type_field("multipleChoice")
    passage: str = Field(
        default="",
        description="A short case, quote, or data table in markdown, shown "
        "above the question. Empty when the question does not need one.",
    )
    question: str
    options: Annotated[list[str], BeforeValidator(_decode_container)] = Field(
        min_length=2
    )
    correct_index: int = Field(
        description="0-based index into `options` of the correct answer."
    )


class GeneratedOrderingActivity(_GeneratedActivityBase):
    type: Literal["ordering"] = _type_field("ordering")
    basis: str = Field(
        min_length=1,
        description="What decides the order, e.g. 'chronological', 'process "
        "steps', 'smallest to largest'.",
    )
    items: Annotated[list[str], BeforeValidator(_decode_container)] = Field(
        min_length=3,
        max_length=8,
        description="3 to 8 items in the one correct order. The learner sees "
        "them shuffled.",
    )


class GeneratedCategorizeItem(BaseModel):
    text: str
    category: str = Field(description="Must be one of the activity's categories.")


class GeneratedCategorizeActivity(_GeneratedActivityBase):
    type: Literal["categorize"] = _type_field("categorize")
    categories: Annotated[list[str], BeforeValidator(_decode_container)] = Field(
        min_length=2, max_length=4, description="2 to 4 categories."
    )
    items: Annotated[
        list[GeneratedCategorizeItem], BeforeValidator(_decode_container)
    ] = Field(min_length=3, max_length=8, description="3 to 8 items.")


class GeneratedNumericActivity(_GeneratedActivityBase):
    type: Literal["numeric"] = _type_field("numeric")
    question: str
    answer: float = Field(description="The correct number.")
    answer_expression: str = Field(
        description="A Python expression that computes `answer` from the "
        "numbers in the question, e.g. '(120 - 100) / 100 * 100'. The server "
        "runs it to check your answer. Only arithmetic and the math module."
    )
    tolerance: float = Field(
        default=0,
        ge=0,
        description="How far from `answer` still counts as correct, e.g. 0.01 "
        "for a rounded answer.",
    )
    unit: str = Field(
        default="", description="The unit of the answer, e.g. 'percent', or empty."
    )


class GeneratedScenarioChoice(BaseModel):
    text: str = Field(description="What the learner could do, in a few words.")
    outcome: str = Field(
        description="What happens next because of it, in one or two sentences. "
        "For a poor choice, the consequence shows why it was poor."
    )


class GeneratedScenarioScene(BaseModel):
    text: str = Field(
        description="The situation now, in one to three sentences, ending where "
        "the learner has to decide."
    )
    choices: Annotated[
        list[GeneratedScenarioChoice], BeforeValidator(_decode_container)
    ] = Field(min_length=2, max_length=4, description="2 to 4 choices.")
    correct_index: int = Field(
        description="0-based index into `choices` of the best one. The story "
        "goes on from there."
    )


class GeneratedScenarioActivity(_GeneratedActivityBase):
    type: Literal["scenario"] = _type_field("scenario")
    setup: str = Field(
        description="Who the learner is and what is going on, in one or two "
        "sentences that start with 'You'."
    )
    scenes: Annotated[
        list[GeneratedScenarioScene], BeforeValidator(_decode_container)
    ] = Field(min_length=1, max_length=5, description="2 or 3 scenes, in order.")


class GeneratedSpotMistakeActivity(_GeneratedActivityBase):
    type: Literal["spotMistake"] = _type_field("spotMistake")
    segments: Annotated[list[str], BeforeValidator(_decode_container)] = Field(
        min_length=3,
        max_length=8,
        description="4 to 6 full sentences that read as one short passage. "
        "Exactly one says something wrong.",
    )
    mistake_index: int = Field(
        description="0-based index into `segments` of the wrong sentence."
    )
    correction: str = Field(description="That sentence, put right.")


class GeneratedEstimateActivity(_GeneratedActivityBase):
    type: Literal["estimate"] = _type_field("estimate")
    question: str
    slider_min: float = Field(description="The low end of the slider.")
    slider_max: float = Field(description="The high end of the slider.")
    slider_step: float = Field(description="How far one step of the slider moves.")
    answer: float = Field(description="The true value, between the two ends.")
    tolerance: float = Field(
        ge=0,
        description="How far from `answer` still counts as close enough. About "
        "5 percent of the slider.",
    )
    unit: str = Field(default="", description="e.g. 'years', or empty for a year.")


GeneratedActivity = Annotated[
    GeneratedMatchingActivity
    | GeneratedMultipleChoiceActivity
    | GeneratedOrderingActivity
    | GeneratedCategorizeActivity
    | GeneratedNumericActivity,
    Field(discriminator="type"),
]

GeneratedActivityOrGame = Annotated[
    GeneratedMatchingActivity
    | GeneratedMultipleChoiceActivity
    | GeneratedOrderingActivity
    | GeneratedCategorizeActivity
    | GeneratedNumericActivity
    | GeneratedScenarioActivity
    | GeneratedSpotMistakeActivity
    | GeneratedEstimateActivity,
    Field(discriminator="type"),
]

_ACTIVITY_ADAPTER: TypeAdapter[GeneratedActivity] = TypeAdapter(GeneratedActivity)
_GAME_ADAPTER: TypeAdapter[GeneratedActivityOrGame] = TypeAdapter(
    GeneratedActivityOrGame
)

# A field only one activity type has, for output that left `type` out.
_TELLTALE_FIELDS = {
    "pairs": "matching",
    "correct_index": "multipleChoice",
    "basis": "ordering",
    "categories": "categorize",
    "answer_expression": "numeric",
    "scenes": "scenario",
    "segments": "spotMistake",
    "slider_min": "estimate",
}


def _readable(value: object, adapter: TypeAdapter) -> object:
    """Keep every activity that fits its shape and drop the rest."""
    decoded = _decode_container(value)
    if not isinstance(decoded, list):
        return []

    kept: list[object] = []
    for item in decoded:
        item = _decode_container(item)
        if isinstance(item, dict) and "type" not in item:
            for field, activity_type in _TELLTALE_FIELDS.items():
                if field in item:
                    item = {**item, "type": activity_type}
                    break
        try:
            kept.append(adapter.validate_python(item))
        except ValidationError as exc:
            logger.warning("Dropped an unreadable generated activity: %s", exc)
    return kept


def _readable_activities(value: object) -> object:
    return _readable(value, _ACTIVITY_ADAPTER)


def _readable_activities_and_games(value: object) -> object:
    return _readable(value, _GAME_ADAPTER)


def _readable_code_practice(value: object) -> object:
    decoded = _decode_container(value)
    if decoded is None or isinstance(decoded, GeneratedFunctionPractice):
        return decoded
    try:
        return GeneratedFunctionPractice.model_validate(decoded)
    except ValidationError as exc:
        logger.warning("Dropped an unreadable generated code practice: %s", exc)
        return None


class GeneratedSection(BaseModel):
    title: str = Field(description="A short heading for this part of the lesson.")
    markdown: str = Field(
        min_length=1, description="This part of the lesson, in markdown."
    )
    activities: Annotated[
        list[GeneratedActivity], BeforeValidator(_readable_activities)
    ] = Field(
        default_factory=list,
        description="Checks the learner does right after this section. They "
        "test this section only. Can be empty.",
    )


class LessonContent(BaseModel):
    sections: Annotated[list[GeneratedSection], BeforeValidator(_decode_container)] = (
        Field(
            min_length=1,
            description="The lesson, split into the parts a learner reads in order.",
        )
    )
    code_practice: Annotated[
        GeneratedFunctionPractice | None, BeforeValidator(_readable_code_practice)
    ] = Field(description="A runnable code exercise, or null when there is none.")


class GeneratedSectionWithGames(GeneratedSection):
    activities: Annotated[
        list[GeneratedActivityOrGame], BeforeValidator(_readable_activities_and_games)
    ] = Field(
        default_factory=list,
        description="Checks and games the learner does right after this "
        "section. They test this section only. Can be empty.",
    )


class LessonContentWithGames(LessonContent):
    """For courses without code. Kept apart because the API limits how much a
    schema can hold, and a coding lesson is better off with a smaller one."""

    sections: Annotated[
        list[GeneratedSectionWithGames], BeforeValidator(_decode_container)
    ] = Field(
        min_length=1,
        description="The lesson, split into the parts a learner reads in order.",
    )


# --- Screening ----------------------------------------------------------


RefusalCategory = Literal[
    "none",
    "operational_harm",
    "individual_medical_advice",
    "individual_legal_advice",
    "individual_financial_advice",
    "sexual_content",
    "hate_or_harassment",
]


class ScreeningDecision(BaseModel):
    allowed: bool = Field(
        description="True when this app can teach the topic as a course."
    )
    category: RefusalCategory = Field(
        default="none",
        description="Why the topic is refused. 'none' when it is allowed.",
    )
    reason: str = Field(
        default="",
        description="One sentence for the learner, in plain words, saying "
        "what cannot be generated. Empty when the topic is allowed.",
    )

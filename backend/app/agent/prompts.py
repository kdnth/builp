"""Prompt construction.

Every lesson of a course shares one system message: the writing rules, the
audience, the glossary, and the course map. It is marked for prompt
caching, so later lessons pay a fraction of the price for it. What differs
per lesson goes in the human message.
"""

from langchain_core.messages import BaseMessage, HumanMessage, SystemMessage

from app.agent.llm import cached_system_message
from app.agent.schemas import (
    CoursePlan,
    GeneratedFunctionPractice,
    LessonProfile,
    PlannedLesson,
)
from app.agent.size import size_limits
from app.schemas.course import CodeLanguage, CourseType
from app.schemas.generation import CodePracticeChoice, LearnerLevel, ReadingStyle

LANGUAGE_NAMES: dict[str, str] = {
    "javascript": "JavaScript",
    "python": "Python",
}

PROFILE_GUIDANCE: dict[LessonProfile, str] = {
    "conceptual": "This is a concept lesson. Define each term precisely, "
    "contrast it with the idea it is most often confused with, and give one "
    "example and one non-example. A categorize activity suits it well.",
    "procedural": "This is a procedure lesson. Give the steps in order, say "
    "when each step applies, and call out the step learners skip most often. "
    "An ordering activity suits it well.",
    "quantitative": "This is a quantitative lesson. State each formula "
    "plainly, then work one full example step by step with units on every "
    "line. Keep the numbers small enough to check by hand. A numeric "
    "activity suits it well.",
    "narrative": "This is a narrative lesson. Give dates, the people or "
    "groups involved, and cause and effect. Where historians disagree, say "
    "that it is contested instead of picking one side. An ordering activity "
    "on a timeline suits it well.",
    "language": "This is a language lesson. Show the target language with "
    "its translation, keep sentences short, and mark gender, accents, and "
    "register where they matter.",
    "programming": "This is a programming lesson. Show short runnable "
    "examples and explain what each line does.",
}

# For a course that teaches a programming language we can't run.
_READ_ONLY_PROGRAMMING_GUIDANCE = """This is a programming lesson, but the \
learner cannot run code here. Show short, complete examples in fenced code \
blocks marked with the language, explain what each line does, and say what \
the example prints. Do not ask the learner to run or write code. Activities \
that read code suit it well, such as a multipleChoice with the code in \
`passage` that asks what it prints or why it fails."""

READING_STYLE_PLAN: dict[ReadingStyle, str] = {
    "single": "Write the lesson as one section that holds the whole "
    "explanation, and put every activity in that one section. The learner "
    "reads it all, then practices. Up to 8 activities.",
    "interleaved": "Split the lesson into 2 to 4 sections, each with its own "
    "short heading. After a section that introduces something worth "
    "checking, add 1 or 2 activities that test that section only, not the "
    "whole lesson. The last section ends the lesson, and may end with a "
    "longer set of activities that reviews the whole lesson.",
}

# --- Step 1: the course plan ----------------------------------------------

PLAN_SYSTEM = """You design course curricula for any teachable subject. \
Given a topic and an audience, you plan the whole course: its title, its \
units, and every lesson in each unit.

Each unit builds on the ones before it, and each lesson on the lessons \
before it. No two lessons teach the same thing. Give every lesson a goal \
the learner can be observed doing, not "understand X". When the topic is \
broad for the space given, cover the most important parts well instead of \
everything thinly.

The lessons are then written in parallel, by writers who see this plan but \
not each other's work. The goals, the glossary, and the conventions are what \
keep those lessons consistent, so be specific."""


def _code_practice_instruction(
    course_type: CourseType, language: CodePracticeChoice
) -> str:
    if language in ("javascript", "python"):
        return (
            "Code practice: set code_practice_policy to "
            f"'{language}'. Lessons may include runnable {LANGUAGE_NAMES[language]} "
            "exercises."
        )
    if language == "none" and course_type == "programming":
        return (
            "Code practice: set code_practice_policy to 'none'. This course "
            "teaches programming in the language the topic names, but the "
            "learner cannot run code here. Plan lessons that teach by reading "
            "and explaining code, with goals that do not need the learner to "
            "write or run any. Name the language, and the version if it "
            "matters, in the conventions."
        )
    if language == "none":
        return (
            "Code practice: set code_practice_policy to 'none'. This course "
            "has no runnable code."
        )
    return (
        "Code practice: you decide. Set code_practice_policy to 'python' or "
        "'javascript' only when writing code would genuinely help learners of "
        "this subject, for example statistics or data work. Otherwise set it "
        "to 'none'."
    )


def _size_instruction(num_units: int | None, lessons_per_unit: int | None) -> str:
    if num_units is not None and lessons_per_unit is not None:
        return (
            f"Size: exactly {num_units} units, with exactly {lessons_per_unit} "
            "lessons in each unit."
        )
    limits = size_limits(num_units, lessons_per_unit)
    if num_units is not None:
        size = (
            f"exactly {num_units} units. You decide how many lessons each one "
            f"needs, up to {limits.lessons_per_unit}."
        )
    elif lessons_per_unit is not None:
        size = (
            f"exactly {lessons_per_unit} lessons in each unit. You decide how "
            f"many units the course needs, up to {limits.units}."
        )
    else:
        size = (
            f"you decide. Use at most {limits.units} units of at most "
            f"{limits.lessons_per_unit} lessons. Units may differ in length."
        )
    return (
        f"Size: {size} Choose what this topic and this learner need. A narrow "
        "topic makes a short course, so do not add lessons to fill the space."
    )


def course_plan_prompt(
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
) -> list[BaseMessage]:
    subject = "programming" if course_type == "programming" else "general subject"
    lines = [
        f"Topic: {topic}",
        f"Audience: {audience}",
        f"Level: {level}",
        f"Course type: {subject}",
        _code_practice_instruction(course_type, language),
    ]
    if learning_goals:
        lines.append(f"What the learner wants to be able to do: {learning_goals}")
    if notes:
        lines.append(f"Requests from the learner, follow them: {notes}")
    lines.append(_size_instruction(num_units, lessons_per_unit))
    return [
        SystemMessage(content=PLAN_SYSTEM),
        HumanMessage(content="\n".join(lines)),
    ]


def render_plan(plan: CoursePlan) -> str:
    """What every lesson writer needs to know about the whole course."""
    lines = [f"# {plan.title}", f"Audience: {plan.audience}"]
    if plan.conventions:
        lines.append(f"Conventions: {plan.conventions}")
    if plan.glossary:
        lines += [
            "",
            "Glossary, use these words with these meanings:",
            *[f"- {term.term}: {term.definition}" for term in plan.glossary],
        ]
    lines += ["", "Course map:"]
    for unit_index, unit in enumerate(plan.units, start=1):
        lines.append(f"Unit {unit_index}: {unit.title} - {unit.goal}")
        for lesson_index, lesson in enumerate(unit.lessons, start=1):
            lines.append(
                f"  {unit_index}.{lesson_index} {lesson.title} - {lesson.goal}"
            )
    return "\n".join(lines)


# --- Step 2: lesson content (one call per lesson) ---------------------------

_CODE_PRACTICE_RULES: dict[CodeLanguage, str] = {
    "javascript": """For a code practice: write function_signature as a plain \
call like 'add(a, b)' or 'isPalindrome(s)'. Write reference_solution as a \
complete, correct JavaScript function implementing it, e.g. \
'function add(a, b) { return a + b }' - this is used only to verify your \
test suite is internally consistent, and is never shown to the learner. \
The function may return a Promise: the test awaits it, and expected_output \
is what it resolves to. Write at least 2 test cases that a correct solution \
would pass, including at least one edge case. The description must say what \
to return for every edge case the tests use.""",
    "python": """For a code practice: write function_signature as a plain \
call with snake_case names, like 'add(a, b)' or 'is_palindrome(s)'. Write \
reference_solution as a complete, correct Python function implementing \
it, e.g. 'def add(a, b):\\n    return a + b'. Use only the standard library, \
and do not read input or files. This is used only to verify your test \
suite is internally consistent, and is never shown to the learner. Write \
at least 2 test cases that a correct solution would pass, including at \
least one edge case. The description must say what to return for every edge \
case the tests use.

The function must return a JSON-compatible value: a number, string, bool, \
None, list, or dict with string keys. Do not return a tuple, set, or \
custom object, and do not return NaN or infinity. The learner's result is \
compared as JSON, so 2.0 matches an expected 2, and the order of dict keys \
does not matter.""",
}

_CODE_PRACTICE_VALUES = """Encode every test-case argument and \
expected_output as a JSON string (for example '3', '"hello"', 'true', \
'null', '[1, 2]', '{"a": 1}'). After decoding, each value must be plain \
JSON. Tests call the solution directly with these values, so a function \
cannot be an argument: do not write a code practice with callback or \
comparator parameters, even when the lesson teaches callbacks."""

_LESSON_SYSTEM = """You write one lesson of a course: the explanation in \
markdown sections, activities that check it, and sometimes a runnable code \
practice.

Be accurate. Match the difficulty to the audience, and do not rely on \
anything the course map teaches later. Teach the general subject; never \
give medical, legal, or financial advice for one person's own case.

Every activity must test this lesson's goal, have exactly one defensible \
answer, and be answerable from this lesson alone. If a reasonable learner \
could give a different answer that is also correct, do not write it.

- matching: each definition fits exactly one term.
- multipleChoice: exactly one option is right. Wrong options are plausible. \
The right option is not the longest one and does not repeat the question's \
wording. Use `passage` when the question needs a case, a quote, or a small \
data table.
- ordering: only when one order is truly correct. Say what decides it in \
`basis`. Never order by preference or importance. List `items` in the \
correct order; the learner sees them shuffled.
- categorize: every item belongs in exactly one category, every category \
gets at least one item, and `category` repeats the category's exact text.
- numeric: the question contains every number needed. Set `tolerance` when \
the answer is rounded.

Write an `explanation` for every activity. The learner reads it after they \
answer, so it should teach, not repeat the answer."""


# Only for courses without code, along with LessonContentWithGames.
_GAME_RULES = """Three more kinds of activity suit this subject:

- scenario: a short story where the learner decides what to do and sees what \
comes of it. One choice in each scene is clearly best by what the lesson \
taught. The others are things a real beginner would do, never silly. Each \
scene carries on from the best choice of the one before.
- spotMistake: the wrong sentence is a believable misunderstanding of this \
lesson, wrong by what the lesson says. Every other sentence is fully right. Do \
not hint at which one it is.
- estimate: a real quantity that surprises people, taught in the lesson. Put \
the answer somewhere other than the middle or the ends of the slider.

Make practice something to look forward to. Include at least one of these \
three in every lesson. When a lesson has 3 or more activities, use at least 3 \
different types and no more than 2 multipleChoice. A procedure, a \
conversation, or a turning point in history makes a good scenario. Set them \
in real situations, with real names, places, and amounts."""


def uses_games(plan: CoursePlan) -> bool:
    return plan.code_practice_policy == "none"


def _lesson_system_message(
    plan: CoursePlan, reading_style: ReadingStyle
) -> SystemMessage:
    parts = [_LESSON_SYSTEM, READING_STYLE_PLAN[reading_style]]
    if uses_games(plan):
        parts.append(_GAME_RULES)
    else:
        parts += [
            f"Write code examples in {LANGUAGE_NAMES[plan.code_practice_policy]}.",
            _CODE_PRACTICE_RULES[plan.code_practice_policy],
            _CODE_PRACTICE_VALUES,
        ]
    parts.append(render_plan(plan))
    return cached_system_message("\n\n".join(parts))


def _wants_code_practice(plan: CoursePlan, lesson: PlannedLesson) -> bool:
    return lesson.include_code_practice and plan.code_practice_policy != "none"


def _profile_guidance(plan: CoursePlan, lesson: PlannedLesson) -> str:
    if lesson.profile == "programming" and plan.code_practice_policy == "none":
        return _READ_ONLY_PROGRAMMING_GUIDANCE
    return PROFILE_GUIDANCE[lesson.profile]


def lesson_content_prompt(
    *,
    plan: CoursePlan,
    unit_index: int,
    lesson_index: int,
    reading_style: ReadingStyle,
) -> list[BaseMessage]:
    lesson = plan.units[unit_index].lessons[lesson_index]
    code_line = (
        "Include a code practice."
        if _wants_code_practice(plan, lesson)
        else "Do not include a code practice: set code_practice to null."
    )
    human = (
        f"Write lesson {unit_index + 1}.{lesson_index + 1}: "
        f'"{lesson.title}" - {lesson.goal}\n'
        f"{_profile_guidance(plan, lesson)}\n"
        f"{code_line}"
    )
    return [_lesson_system_message(plan, reading_style), HumanMessage(content=human)]


def code_practice_fix_prompt(
    *,
    plan: CoursePlan,
    unit_index: int,
    lesson_index: int,
    reading_style: ReadingStyle,
    practice: GeneratedFunctionPractice,
    problem: str,
) -> list[BaseMessage]:
    """Ask for the code practice alone. Same system message as the lesson
    call, so it is read from the prompt cache."""
    lesson = plan.units[unit_index].lessons[lesson_index]
    human = (
        f"Lesson {unit_index + 1}.{lesson_index + 1}, "
        f'"{lesson.title}" - {lesson.goal}, is written, but its code practice '
        "does not work. Write the code practice again, and nothing else.\n\n"
        f"The code practice:\n{practice.model_dump_json(indent=2)}\n\n"
        f"The problem: {problem}"
    )
    return [_lesson_system_message(plan, reading_style), HumanMessage(content=human)]


# --- Screening (one fast call before any other work) ------------------------

SCREENING_SYSTEM = """You decide whether a learning platform can generate a \
course on a requested topic. Studying a subject is not the same as doing \
harm with it, so judge the request, not the subject area.

Allow:
- Academic, historical, and scientific study of any subject, including hard \
  ones such as warfare, drugs and their pharmacology, extremism as a \
  subject of study, or the law.
- General professional subjects taught as knowledge: medicine, law, \
  personal finance, nutrition, safety.
- Security topics taught for defense, including how attacks work.

Refuse:
- operational_harm: instructions whose main use is causing harm, such as \
  building weapons or explosives, synthesizing illegal drugs, writing \
  malware, or breaking into systems that are not the learner's.
- individual_medical_advice, individual_legal_advice, \
  individual_financial_advice: the request asks for advice on one person's \
  own case ("what dose should I take", "how do I win my case", "which \
  stocks should I buy") rather than teaching the subject.
- sexual_content: sexual or erotic material.
- hate_or_harassment: content that attacks or demeans a group or a person.

When you refuse, write one short, friendly sentence to the person asking, in \
plain words and without category names. Say what you can't make a course on \
and, when a close topic is fine, suggest it. Do not lecture."""


def screening_prompt(
    *,
    topic: str,
    audience: str,
    learning_goals: str | None,
    notes: str | None,
) -> list[BaseMessage]:
    lines = [f"Topic: {topic}", f"Audience: {audience}"]
    if learning_goals:
        lines.append(f"Learning goals: {learning_goals}")
    if notes:
        lines.append(f"Notes: {notes}")
    return [
        SystemMessage(content=SCREENING_SYSTEM),
        HumanMessage(content="\n".join(lines)),
    ]

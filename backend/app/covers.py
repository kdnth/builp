"""Book covers. A cover is a drawing from a fixed set and one of five colors.

The frontend draws them (frontend/src/features/books/coverArt.tsx), so a new
drawing is added in both places. Nothing here calls a model: the course plan
names a drawing, and any course without one gets it from its title.
"""

import re
import zlib
from typing import Literal, get_args

from pydantic import BaseModel

CoverArt = Literal[
    "loop",
    "grid",
    "nested",
    "dots",
    "lambda",
    "database",
    "network",
    "chip",
    "browser",
    "code",
    "graph",
    "coin",
    "bars",
    "shapes",
    "atom",
    "flask",
    "virus",
    "heart",
    "leaf",
    "paw",
    "moon",
    "globe",
    "speech",
    "music",
    "palette",
    "camera",
    "food",
    "ball",
    "column",
    "scales",
    "quill",
    "letter",
]
CoverColor = Literal["yellow", "red", "green", "blue", "purple"]

COVER_ARTS: tuple[str, ...] = get_args(CoverArt)
COVER_COLORS: tuple[str, ...] = get_args(CoverColor)


class Cover(BaseModel):
    art: CoverArt
    color: CoverColor


# What each drawing suits, for the model that plans a course.
ART_GUIDE = (
    "loop: async work, cycles, feedback. grid: tables, dynamic programming, "
    "spreadsheets. nested: functions inside functions, recursion, layers. "
    "dots: arrays, lists, sets, patterns. lambda: lambdas, functional "
    "programming. database: data storage, SQL. network: graphs, the internet, "
    "systems. chip: hardware, AI. browser: websites, web apps, design of "
    "interfaces. code: any other programming. graph: economics, trends. coin: "
    "money, business. bars: statistics, data. shapes: math, geometry. atom: "
    "physics. flask: chemistry, general science. virus: disease, cells, "
    "microbes. heart: health, the body, relationships. leaf: plants, nature, "
    "climate. paw: pets, animals. moon: space, astronomy. globe: geography, "
    "travel, politics. "
    "speech: languages, talking. music: music, instruments. palette: art, "
    "design. camera: photography, film. food: cooking, nutrition. ball: "
    "sports, fitness, games. column: history, philosophy, architecture. "
    "scales: law, ethics. quill: writing, literature. letter: nothing else "
    "fits."
)

# Specific subjects come first: "Higher-Order Functions in Python" is about
# functions inside functions before it is about code.
_KEYWORDS: tuple[tuple[CoverArt, str], ...] = (
    ("lambda", "lambda|functional programming"),
    ("nested", "higher[- ]order|recursi(?:on|ve)|closure|decorator"),
    ("loop", "async|await|promise|fetch(?:ing)?|event loop|loop|cycle"),
    ("grid", "dynamic programming|spreadsheet|excel|matri(?:x|ces)|table"),
    ("dots", "array|list|tuple|dictionar(?:y|ies)|collection"),
    ("database", "database|sql|postgres(?:ql)?|mongodb|redis"),
    ("chip", "machine learning|ai|neural network|llm|hardware|robot(?:ic)?|circuit"),
    ("network", "network(?:ing)?|kubernetes|docker|system design|cloud|git"),
    ("browser", "html|css|react|vue|svelte|frontend|web|website|ux|ui"),
    ("code", "python|javascript|typescript|java|rust|golang|programming|coding|api"),
    ("bars", "statistic|probability|data|survey"),
    ("graph", "economic|supply and demand|inflation|market|trading|stock"),
    ("coin", "money|budget(?:ing)?|finance|investing|business|tax(?:es)?|marketing"),
    ("shapes", "math(?:ematic)?|geometry|algebra|calculus|trigonometry"),
    ("atom", "physics|quantum|energy|atom|gravity|electricity"),
    ("flask", "chemistry|chemical|science|lab"),
    ("virus", "vaccine|virus|bacteria|cell|immune|disease|biology|dna|genetic"),
    ("heart", "health|anatomy|medical|medicine|nursing|first aid|heart|relationship"),
    ("leaf", "plant|garden(?:ing)?|tree|climate|ecolog(?:y|ical)|nature"),
    ("paw", "dog|cat|pupp(?:y|ie)|kitten|pet|animal|wildlife|horse|bird"),
    ("moon", "moon|space|astronomy|planet|star|solar"),
    ("music", "music|guitar|piano|drum|chord|singing|jazz|song"),
    (
        "speech",
        "spanish|french|german|japanese|korean|chinese|italian|language|speaking",
    ),
    ("camera", "photo(?:graphy)?|camera|film|video"),
    ("palette", "art|paint(?:ing)?|draw(?:ing)?|design|color"),
    ("food", "cook(?:ing)?|bak(?:e|ing)|food|recipe|nutrition|coffee|wine|kitchen"),
    ("ball", "sport|soccer|football|basketball|tennis|fitness|yoga|chess|game"),
    ("scales", "law|legal|ethic|justice|constitution|rights"),
    ("quill", "writ(?:e|ing)|poetry|poem|novel|literature|shakespeare|grammar|essay"),
    ("column", "history|ancient|rome|roman|greek|philosophy|empire|war"),
    ("globe", "geograph(?:y|ic)|travel|countr(?:y|ies)|world|politic|map"),
)
_PATTERNS = tuple(
    (art, re.compile(rf"\b(?:{words})s?\b", re.IGNORECASE)) for art, words in _KEYWORDS
)


def art_for_title(title: str) -> CoverArt:
    for art, pattern in _PATTERNS:
        if pattern.search(title):
            return art
    return "letter"


def default_cover(course_id: str, title: str) -> Cover:
    """Always the same cover for the same course, so it never changes between
    visits. crc32 because Python's own hash() differs per process."""
    color = COVER_COLORS[zlib.crc32(course_id.encode()) % len(COVER_COLORS)]
    return Cover(art=art_for_title(title), color=color)


def readable_cover(value: object) -> object:
    """A cover that can't be read means no cover, never a broken course."""
    if isinstance(value, Cover):
        return value
    if (
        isinstance(value, dict)
        and value.get("art") in COVER_ARTS
        and value.get("color") in COVER_COLORS
    ):
        return Cover(art=value["art"], color=value["color"])
    return None


def cover_for(course_id: str, title: str, data: object) -> Cover:
    stored = readable_cover(data.get("cover")) if isinstance(data, dict) else None
    return stored if isinstance(stored, Cover) else default_cover(course_id, title)

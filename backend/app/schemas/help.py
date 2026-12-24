from typing import Annotated, Literal

from pydantic import BaseModel, Field, StringConstraints

HelpQuestion = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)
]


class HelpAsk(BaseModel):
    question: HelpQuestion
    # What the person asked just before, so "how much is it?" makes sense.
    earlier: list[HelpQuestion] = Field(default_factory=list, max_length=3)


class HelpLink(BaseModel):
    label: str
    to: str


class HelpAnswer(BaseModel):
    id: str
    question: str
    text: str
    link: HelpLink | None


class HelpReply(BaseModel):
    # "unknown": about builp, but nothing we've written covers it.
    kind: Literal["answer", "unknown", "off_topic"]
    answers: list[HelpAnswer]

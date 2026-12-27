from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, SecretStr, model_validator

from app.schemas.course import CourseType

JobStatus = Literal["pending", "running", "succeeded", "failed", "refused"]
# "units" is no longer reported. Jobs from before the change still carry it.
GenerationStage = Literal["screening", "outline", "units", "lessons", "assembling"]
# "auto" lets the model decide, "none" forbids code practice entirely. A
# programming course in a language we can't run is "none", and its topic says
# which language.
CodePracticeChoice = Literal["javascript", "python", "none", "auto"]
LearnerLevel = Literal["beginner", "intermediate", "advanced"]
ReadingStyle = Literal["single", "interleaved"]
MAX_CONTEXT_FIELD_LENGTH = 1000
GenerationMode = Literal["free_credit", "provider_api_key"]
SupportedProvider = Literal["anthropic"]


class CreateGenerationJobRequest(BaseModel):
    topic: str = Field(min_length=1)
    audience: str = Field(min_length=1)
    # None lets the model decide, within app/agent/size.py.
    num_units: int | None = Field(ge=1, le=10, default=None)
    lessons_per_unit: int | None = Field(ge=1, le=8, default=None)
    course_type: CourseType = "programming"
    language: CodePracticeChoice | None = None
    learning_goals: str | None = Field(
        default=None, max_length=MAX_CONTEXT_FIELD_LENGTH
    )
    level: LearnerLevel = "beginner"
    notes: str | None = Field(default=None, max_length=MAX_CONTEXT_FIELD_LENGTH)
    reading_style: ReadingStyle | None = None
    generation_mode: GenerationMode = "free_credit"
    provider: SupportedProvider | None = None
    provider_api_key: SecretStr | None = None

    @model_validator(mode="after")
    def _defaults_per_course_type(self) -> "CreateGenerationJobRequest":
        """A programming course says whether its code runs, and in what. A
        general course lets the model decide, and reads with quick checks by
        default."""
        if self.course_type == "programming":
            if self.language is None:
                self.language = "javascript"
            elif self.language == "auto":
                raise ValueError(
                    "A programming course needs language javascript, python or none."
                )
            if self.reading_style is None:
                self.reading_style = "single"
        else:
            if self.language is None:
                self.language = "auto"
            if self.reading_style is None:
                self.reading_style = "interleaved"
        return self


class GenerationJobResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    status: JobStatus
    topic: str
    audience: str
    num_units: int | None
    lessons_per_unit: int | None
    course_type: CourseType
    language: CodePracticeChoice
    learning_goals: str | None
    level: LearnerLevel
    notes: str | None
    reading_style: ReadingStyle
    stage: GenerationStage | None
    lessons_total: int | None
    lessons_completed: int
    uses_free_credit: bool
    course_id: str | None
    error: str | None
    refusal_category: str | None
    refusal_reason: str | None
    created_at: datetime
    updated_at: datetime

"""Model access for course generation and the help chat.

Three tiers: `fast` screens the topic, `standard` plans and writes, and `help`
answers someone who is waiting, so it gives up quickly. Anthropic
is the only supported provider: it backs both the server-managed
free-credit path and the BYO-API-key path.
"""

import logging
import os
from dataclasses import dataclass, field
from functools import lru_cache
from typing import TYPE_CHECKING, Literal

from anthropic import BadRequestError
from dotenv import load_dotenv
from langchain_anthropic import ChatAnthropic
from langchain_core.language_models.chat_models import BaseChatModel
from langchain_core.messages import BaseMessage, SystemMessage
from pydantic import BaseModel

if TYPE_CHECKING:
    from app.agent.budget import TokenBudget

# Chat model integrations read API keys from process environment variables.
# pydantic-settings parsing .env in app/config.py does not automatically set
# os.environ, so load .env again at the point these integrations are built.
load_dotenv()

logger = logging.getLogger(__name__)

ModelTier = Literal["fast", "standard", "help"]
SupportedProvider = Literal["anthropic"]
CallPurpose = Literal["screen", "plan", "lesson", "code_practice_fix", "help"]

# A lesson is a few thousand tokens. The limit leaves room for thinking and
# stops a runaway answer. The timeout stops one hung call from holding a job.
_MAX_TOKENS: dict[ModelTier, int] = {"fast": 2_000, "standard": 32_000, "help": 200}
_TIMEOUT_SECONDS: dict[ModelTier, float] = {
    "fast": 300.0,
    "standard": 300.0,
    "help": 10.0,
}
_MAX_RETRIES: dict[ModelTier, int] = {"fast": 3, "standard": 3, "help": 1}


@dataclass(frozen=True)
class CallUsage:
    """Token counts for one model call, for cost and quality measurement."""

    purpose: CallPurpose
    tier: ModelTier
    input_tokens: int = 0
    output_tokens: int = 0
    cache_read_tokens: int = 0
    cache_creation_tokens: int = 0

    def as_dict(self) -> dict[str, object]:
        return {
            "purpose": self.purpose,
            "tier": self.tier,
            "input_tokens": self.input_tokens,
            "output_tokens": self.output_tokens,
            "cache_read_tokens": self.cache_read_tokens,
            "cache_creation_tokens": self.cache_creation_tokens,
        }


@dataclass(frozen=True)
class GenerationModelConfig:
    provider: SupportedProvider
    api_key: str | None = field(default=None, repr=False)


_PROVIDER_TIER_MODELS: dict[SupportedProvider, dict[ModelTier, str]] = {
    "anthropic": {
        "fast": "claude-haiku-4-5",
        "standard": "claude-sonnet-5",
        "help": "claude-haiku-4-5",
    },
}


def default_free_credit_model_config() -> GenerationModelConfig:
    # Free credits use the server-managed key path (Anthropic).
    return GenerationModelConfig(provider="anthropic")


@lru_cache
def _get_cached_model(provider: SupportedProvider, tier: ModelTier) -> BaseChatModel:
    return _build_model(provider=provider, tier=tier, api_key=None)


def get_model(*, tier: ModelTier, model_config: GenerationModelConfig) -> BaseChatModel:
    # Never cache user-provided API key models: cache entries would retain
    # those keys beyond a single request, violating ephemeral-key handling.
    if model_config.api_key is None:
        return _get_cached_model(model_config.provider, tier)
    return _build_model(
        provider=model_config.provider, tier=tier, api_key=model_config.api_key
    )


def _build_model(
    *, provider: SupportedProvider, tier: ModelTier, api_key: str | None
) -> BaseChatModel:
    model_name = _model_name_for(provider, tier)
    kwargs: dict[str, object] = {
        "model_name": model_name,
        "max_retries": _MAX_RETRIES[tier],
        "max_tokens": _MAX_TOKENS[tier],
        "timeout": _TIMEOUT_SECONDS[tier],
    }
    # Not every model accepts an effort setting, so it is only sent to the
    # default standard model, never to one named in an env override.
    if tier == "standard" and model_name == _PROVIDER_TIER_MODELS[provider][tier]:
        kwargs["effort"] = "medium"
    if api_key:
        kwargs["api_key"] = api_key
    return ChatAnthropic(**kwargs)


def _model_name_for(provider: SupportedProvider, tier: ModelTier) -> str:
    env_var = f"COURSE_GEN_MODEL_{provider.upper()}_{tier.upper()}"
    override = os.getenv(env_var)
    if override and override.strip():
        return override.strip()
    return _PROVIDER_TIER_MODELS[provider][tier]


def cached_system_message(text: str) -> SystemMessage:
    """Anthropic supports explicit prompt-caching breakpoints."""
    return SystemMessage(
        content=[{"type": "text", "text": text, "cache_control": {"type": "ephemeral"}}]
    )


def _usage_from_message(
    message: object, *, purpose: CallPurpose, tier: ModelTier
) -> CallUsage:
    usage = getattr(message, "usage_metadata", None) or {}
    details = usage.get("input_token_details") or {}
    return CallUsage(
        purpose=purpose,
        tier=tier,
        input_tokens=usage.get("input_tokens", 0),
        output_tokens=usage.get("output_tokens", 0),
        cache_read_tokens=details.get("cache_read", 0),
        cache_creation_tokens=details.get("cache_creation", 0),
    )


class UnreadableOutput(ValueError):
    """The model answered, but not in the shape that was asked for."""


def _rejects_structured_outputs(exc: BadRequestError) -> bool:
    message = str(exc).lower()
    return any(
        word in message
        for word in ("output_config", "output_format", "schema", "grammar")
    )


def invoke_structured[T: BaseModel](
    *,
    schema: type[T],
    messages: list[BaseMessage],
    tier: ModelTier,
    model_config: GenerationModelConfig,
    purpose: CallPurpose,
    calls: list[CallUsage],
    budget: "TokenBudget | None" = None,
) -> T:
    """One structured-output call. Its token usage is appended to `calls`
    and, when `budget` is given, counted against the job's ceiling.

    `json_schema` makes the API hold the model to the schema while it
    writes. Tool calling only suggests the schema, which is how wrongly
    shaped output used to reach the user as a validation error. It stays as
    a fallback for a model or schema the API refuses.
    """
    if budget is not None:
        budget.ensure_available()

    model = get_model(tier=tier, model_config=model_config)
    try:
        result = model.with_structured_output(
            schema, method="json_schema", include_raw=True
        ).invoke(messages)
    except BadRequestError as exc:
        if not _rejects_structured_outputs(exc):
            raise
        logger.warning("Structured outputs refused, using tool calling: %s", exc)
        result = model.with_structured_output(
            schema, method="function_calling", include_raw=True
        ).invoke(messages)

    usage = _usage_from_message(result.get("raw"), purpose=purpose, tier=tier)
    calls.append(usage)
    if budget is not None:
        budget.record(usage)

    parsed = result.get("parsed")
    if parsed is None:
        raise UnreadableOutput(
            f"Model did not return a valid {schema.__name__}: "
            f"{result.get('parsing_error')}"
        )
    return parsed

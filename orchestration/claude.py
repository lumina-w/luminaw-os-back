"""Run a business agent on the Claude API. Every call is a Run with model, tokens, cost and outcome, and is
refused when the agent is paused, over its monthly budget or the API key is missing."""

import logging
from decimal import Decimal

import anthropic
from django.conf import settings
from django.db.models import Sum
from django.utils import timezone

from governance.models import Agent
from work.models import Run

logger = logging.getLogger(__name__)

DEFAULT_MODEL = "claude-opus-5-5"
MAX_TOKENS = 16000
# USD per million tokens (input, output). Unknown models are billed at the default model's rates.
PRICING = {
    "claude-fable-5-2": (Decimal("8"), Decimal("40")),
    "claude-opus-5-5": (Decimal("4"), Decimal("20")),
    "claude-opus-5": (Decimal("5"), Decimal("25")),
    "claude-opus-4-8": (Decimal("5"), Decimal("25")),
    "claude-sonnet-5-5": (Decimal("2"), Decimal("10")),
    "claude-sonnet-5": (Decimal("2"), Decimal("10")),
    "claude-haiku-5-5": (Decimal("0.10"), Decimal("0.50")),
}
FALLBACK_BETA = "server-side-fallback-2026-07-01"


class AgentRunError(Exception):
    """The agent could not run or its answer was unusable; the message is shown to people."""


def cost(model, input_tokens, output_tokens):
    price_in, price_out = PRICING.get(model, PRICING[DEFAULT_MODEL])
    return (price_in * input_tokens + price_out * output_tokens) / Decimal(1_000_000)


def worker_agent(capability):
    return Agent.objects.filter(capability=capability, runtime=Agent.Runtime.WORKER).select_related("user").first()


def month_spend(agent):
    start = timezone.localtime().replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    return Run.objects.filter(agent=agent, started_at__gte=start).aggregate(total=Sum("cost_usd"))["total"] or Decimal(0)


def _max_tokens(agent, model):
    if agent.budget_per_run_usd is None:
        return MAX_TOKENS
    _, price_out = PRICING.get(model, PRICING[DEFAULT_MODEL])
    affordable = int(agent.budget_per_run_usd * Decimal(1_000_000) / price_out)
    if affordable < 1024:
        raise AgentRunError("The per-run budget is too small for a useful answer.")
    return min(MAX_TOKENS, affordable)


def system_prompt(agent, context):
    parts = [f"You are {agent.name}, an agent of Lúmina W's business operating system (Lúmina OS)."]
    if agent.objectives:
        parts.append(f"Your objectives and responsibilities:\n{agent.objectives}")
    if agent.instructions:
        parts.append(f"Operating instructions:\n{agent.instructions}")
    parts.append(
        "Work only from the facts given. When a fact is missing, say so instead of guessing. "
        "Production deploys, data deletion, credentials, money and contracts always need a human decision; "
        "never propose doing them on your own."
    )
    if context:
        parts.append(f"Context:\n{context}")
    return "\n\n".join(parts)


def ask(agent, prompt, schema, *, title, context="", task=None, action="", client=None):
    """Ask the agent for a structured answer (a pydantic model). Returns (answer, run)."""
    if agent is None:
        raise AgentRunError("No worker agent has this capability yet. Register one in AI agents.")
    blocked = agent.dispatch_block()
    if blocked:
        raise AgentRunError(blocked)
    if not settings.ANTHROPIC_API_KEY and client is None:
        raise AgentRunError("ANTHROPIC_API_KEY is not set.")
    if agent.budget_per_month_usd is not None and month_spend(agent) >= agent.budget_per_month_usd:
        raise AgentRunError("The agent reached its monthly budget.")
    model = agent.model or DEFAULT_MODEL
    max_tokens = _max_tokens(agent, model)
    run = Run.objects.create(agent=agent, task=task, source=Run.Source.WORKER, status=Run.Status.RUNNING, model=model, title=title[:200], action=action)
    try:
        client = client or anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
        response = client.beta.messages.parse(
            model=model,
            max_tokens=max_tokens,
            system=system_prompt(agent, context),
            messages=[{"role": "user", "content": prompt}],
            output_config={"effort": "medium"},
            output_format=schema,
            betas=[FALLBACK_BETA],
            fallbacks="default",
        )
    except anthropic.APIStatusError as exc:
        return _failed(run, f"Claude API answered {exc.status_code}.")
    except anthropic.APIConnectionError:
        return _failed(run, "The Claude API could not be reached.")
    usage = response.usage
    run.model = response.model or model
    run.input_tokens, run.output_tokens = usage.input_tokens, usage.output_tokens
    run.cost_usd = cost(run.model, usage.input_tokens, usage.output_tokens)
    if response.stop_reason == "refusal":
        return _failed(run, "Claude declined the request.")
    if response.stop_reason == "max_tokens" or response.parsed_output is None:
        return _failed(run, "The answer was cut off or did not match the expected format.")
    run.status, run.finished_at = Run.Status.SUCCEEDED, timezone.now()
    run.logs = response.parsed_output.model_dump_json(indent=2)[:20000]
    if agent.budget_per_run_usd is not None and run.cost_usd > agent.budget_per_run_usd:
        run.error = "This run cost more than the per-run budget."
    run.save()
    return response.parsed_output, run


def _failed(run, message):
    run.status, run.error, run.finished_at = Run.Status.FAILED, message[:300], timezone.now()
    run.save()
    raise AgentRunError(message)

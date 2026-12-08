"""Run a business agent on the Claude API. Every call is a Run with model, tokens, cost and outcome, and is
refused when the agent is paused, over its monthly budget or the API key is missing."""

import json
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
# Prompt cache prices relative to the model's input price.
CACHE_READ_FACTOR = Decimal("0.1")
CACHE_WRITE_FACTOR = Decimal("1.25")


class AgentRunError(Exception):
    """The agent could not run or its answer was unusable; the message is shown to people."""


def cost(model, input_tokens, output_tokens, cache_read_tokens=0, cache_write_tokens=0):
    price_in, price_out = PRICING.get(model, PRICING[DEFAULT_MODEL])
    cached = price_in * (CACHE_READ_FACTOR * cache_read_tokens + CACHE_WRITE_FACTOR * cache_write_tokens)
    return (price_in * input_tokens + price_out * output_tokens + cached) / Decimal(1_000_000)


def runs_today(agent):
    start = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)
    return Run.objects.filter(agent=agent, source=Run.Source.WORKER, started_at__gte=start).count()


def model_for(agent, action):
    """The action's route when the owner set one, else the agent's model, else the default."""
    from autonomy.models import ModelRoute

    route = ModelRoute.objects.filter(action=action, enabled=True).values_list("model", flat=True).first() if action else None
    return route or agent.model or DEFAULT_MODEL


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
    _check_can_run(agent, client)
    model = model_for(agent, action)
    max_tokens = _max_tokens(agent, model)
    run = Run.objects.create(agent=agent, task=task, source=Run.Source.WORKER, status=Run.Status.RUNNING, model=model, title=title[:200], action=action)
    try:
        client = client or anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
        response = client.beta.messages.parse(
            model=model,
            max_tokens=max_tokens,
            # The system prompt (instructions and knowledge context) repeats across runs: cache it.
            system=[{"type": "text", "text": system_prompt(agent, context), "cache_control": {"type": "ephemeral"}}],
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
    run.cache_read_tokens = getattr(usage, "cache_read_input_tokens", 0) or 0
    run.cache_write_tokens = getattr(usage, "cache_creation_input_tokens", 0) or 0
    run.cost_usd = cost(run.model, usage.input_tokens, usage.output_tokens, run.cache_read_tokens, run.cache_write_tokens)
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


def _check_can_run(agent, client):
    if agent is None:
        raise AgentRunError("No worker agent has this capability yet. Register one in AI agents.")
    blocked = agent.dispatch_block()
    if blocked:
        raise AgentRunError(blocked)
    if not settings.ANTHROPIC_API_KEY and client is None:
        raise AgentRunError("ANTHROPIC_API_KEY is not set.")
    if agent.budget_per_month_usd is not None and month_spend(agent) >= agent.budget_per_month_usd:
        raise AgentRunError("The agent reached its monthly budget.")
    if agent.daily_run_limit is not None and runs_today(agent) >= agent.daily_run_limit:
        raise AgentRunError("The agent reached its daily run limit.")


MAX_TOOL_ROUNDS = 6
CONVERSE_MAX_TOKENS = 4096


def converse(agent, messages, tools, run_tool, *, title, context="", action="", client=None):
    """Let the agent answer a conversation, calling tools as it needs them.

    `tools` are Messages API tool definitions and `run_tool(name, input)` runs one and returns its text. The whole
    answer, every round of tool calls included, is one run, so cost, tokens and budgets cover all of it.
    Returns (text, run).
    """
    _check_can_run(agent, client)
    model = model_for(agent, action)
    max_tokens = min(CONVERSE_MAX_TOKENS, _max_tokens(agent, model))
    run = Run.objects.create(
        agent=agent, source=Run.Source.WORKER, status=Run.Status.RUNNING, model=model, title=title[:200], action=action,
        input_tokens=0, output_tokens=0, cache_read_tokens=0, cache_write_tokens=0, cost_usd=Decimal(0),
    )
    client = client or anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)
    messages, calls = list(messages), []
    for _ in range(MAX_TOOL_ROUNDS):
        try:
            response = client.beta.messages.create(
                model=model,
                max_tokens=max_tokens,
                system=[{"type": "text", "text": system_prompt(agent, context), "cache_control": {"type": "ephemeral"}}],
                tools=tools,
                messages=messages,
                output_config={"effort": "medium"},
                betas=[FALLBACK_BETA],
                fallbacks="default",
            )
        except anthropic.APIStatusError as exc:
            return _failed(run, f"Claude API answered {exc.status_code}.")
        except anthropic.APIConnectionError:
            return _failed(run, "The Claude API could not be reached.")
        usage = response.usage
        read = getattr(usage, "cache_read_input_tokens", 0) or 0
        written = getattr(usage, "cache_creation_input_tokens", 0) or 0
        run.model = response.model or model
        run.input_tokens += usage.input_tokens
        run.output_tokens += usage.output_tokens
        run.cache_read_tokens += read
        run.cache_write_tokens += written
        run.cost_usd += cost(run.model, usage.input_tokens, usage.output_tokens, read, written)
        if response.stop_reason == "refusal":
            return _failed(run, "Claude declined the request.")
        if response.stop_reason == "max_tokens":
            return _failed(run, "The answer was cut off.")
        # Thinking blocks must go back unchanged, so the assistant turn is appended whole.
        messages.append({"role": "assistant", "content": response.content})
        if response.stop_reason == "pause_turn":
            continue
        uses = [block for block in response.content if block.type == "tool_use"]
        if not uses:
            text = "\n\n".join(block.text for block in response.content if block.type == "text").strip()
            if not text:
                return _failed(run, "The agent gave no answer.")
            run.status, run.finished_at = Run.Status.SUCCEEDED, timezone.now()
            run.logs = json.dumps({"tools": calls, "answer": text}, ensure_ascii=False, indent=2, default=str)[:20000]
            if agent.budget_per_run_usd is not None and run.cost_usd > agent.budget_per_run_usd:
                run.error = "This run cost more than the per-run budget."
            run.save()
            return text, run
        results = []
        for use in uses:
            try:
                output, failed = str(run_tool(use.name, dict(use.input or {}))), False
            except Exception as exc:  # noqa: BLE001
                logger.warning("claude.converse tool failed tool=%s error=%s", use.name, type(exc).__name__)
                output, failed = "The tool failed. Answer without it or hand the conversation to a person.", True
            calls.append({"tool": use.name, "input": use.input, "failed": failed})
            results.append({"type": "tool_result", "tool_use_id": use.id, "content": output[:20000], "is_error": failed})
        messages.append({"role": "user", "content": results})
        if agent.budget_per_run_usd is not None and run.cost_usd > agent.budget_per_run_usd:
            return _failed(run, "The answer went over the per-run budget.")
    return _failed(run, "The agent used too many tool calls for one answer.")

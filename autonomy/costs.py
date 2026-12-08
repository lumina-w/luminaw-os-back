"""AI cost: where the month's spend went, what the prompt cache saved, budget alerts, and which actions could
run on a cheaper model without losing quality."""

from collections import defaultdict
from decimal import Decimal

from django.db.models import Avg, Count, Q, Sum

from finance.services import month_end, month_start
from governance.models import Agent, CompanySettings
from infra.alerts import raise_alert, resolve_alert
from orchestration import claude
from work.models import Run

from autonomy.models import ModelRoute, RunReview

ALERT_SHARE = Decimal("0.8")
CENT = Decimal("0.01")
# A cheaper model is suggested for an action that ran this often, this well, on a model at least this many times dearer.
SUGGEST_MIN_RUNS = 10
SUGGEST_MIN_SUCCESS = 0.95
SUGGEST_MIN_SCORE = 4.0
CHEAPER = {"claude-fable-5-2": "claude-opus-5-5", "claude-opus-5-5": "claude-sonnet-5-5", "claude-opus-5": "claude-sonnet-5-5", "claude-opus-4-8": "claude-sonnet-5-5", "claude-sonnet-5-5": "claude-haiku-5-5", "claude-sonnet-5": "claude-haiku-5-5"}


def _money(value):
    return str((value or Decimal(0)).quantize(CENT))


def cache_savings(runs):
    """What the cached input tokens would have cost at the full input price, minus what they cost read from the cache."""
    saved = Decimal(0)
    for model, tokens in runs.values_list("model").annotate(total=Sum("cache_read_tokens")):
        price_in, _ = claude.PRICING.get(model, claude.PRICING[claude.DEFAULT_MODEL])
        saved += price_in * (1 - claude.CACHE_READ_FACTOR) * (tokens or 0) / Decimal(1_000_000)
    return saved


def suggestions(runs):
    routed = set(ModelRoute.objects.filter(enabled=True).values_list("action", flat=True))
    rows = []
    for action, model in runs.exclude(action="").exclude(model="").values_list("action", "model").distinct():
        cheaper = CHEAPER.get(model)
        if cheaper is None or action in routed:
            continue
        group = runs.filter(action=action, model=model)
        stats = group.aggregate(total=Count("pk"), ok=Count("pk", filter=Q(status=Run.Status.SUCCEEDED)), spend=Sum("cost_usd"))
        score = RunReview.objects.filter(run__in=group).aggregate(value=Avg("score"))["value"]
        if stats["total"] < SUGGEST_MIN_RUNS or stats["ok"] / stats["total"] < SUGGEST_MIN_SUCCESS or (score is not None and score < SUGGEST_MIN_SCORE):
            continue
        price_now = sum(claude.PRICING.get(model, claude.PRICING[claude.DEFAULT_MODEL]))
        price_then = sum(claude.PRICING[cheaper])
        rows.append(
            {
                "action": action, "model": model, "suggested_model": cheaper, "runs": stats["total"], "success_rate": round(stats["ok"] / stats["total"], 4),
                "average_score": round(score, 2) if score is not None else None, "spend_usd": _money(stats["spend"]),
                "estimated_saving_usd": _money((stats["spend"] or Decimal(0)) * (1 - price_then / price_now)),
            }
        )
    return sorted(rows, key=lambda row: -Decimal(row["estimated_saving_usd"]))


def report(month):
    """The month's AI spend by agent, action and model, cache savings, budgets and cheaper-model suggestions."""
    start = month_start(month)
    runs = Run.objects.filter(started_at__date__gte=start, started_at__date__lte=month_end(start)).exclude(cost_usd=0, model="")
    total = runs.aggregate(value=Sum("cost_usd"))["value"] or Decimal(0)
    budget = CompanySettings.current().ai_budget_per_month_usd
    agents = []
    for agent in Agent.objects.filter(runs__in=runs).distinct():
        spent = runs.filter(agent=agent).aggregate(value=Sum("cost_usd"))["value"] or Decimal(0)
        agents.append(
            {
                "agent": agent.pk, "name": agent.name, "autonomy_level": agent.autonomy_level, "spend_usd": _money(spent),
                "budget_usd": _money(agent.budget_per_month_usd) if agent.budget_per_month_usd is not None else None,
                "budget_share": round(spent / agent.budget_per_month_usd, 4) if agent.budget_per_month_usd else None,
                "runs": runs.filter(agent=agent).count(),
            }
        )
    by = defaultdict(list)
    for field in ("action", "model"):
        for key, spend, count in runs.exclude(**{field: ""}).values_list(field).annotate(spend=Sum("cost_usd"), total=Count("pk")).order_by("-spend"):
            by[field].append({field: key, "spend_usd": _money(spend), "runs": count})
    return {
        "month": start.isoformat(),
        "spend_usd": _money(total),
        "budget_usd": _money(budget) if budget is not None else None,
        "budget_share": round(total / budget, 4) if budget else None,
        "cache_read_tokens": runs.aggregate(value=Sum("cache_read_tokens"))["value"] or 0,
        "cache_saving_usd": _money(cache_savings(runs)),
        "agents": sorted(agents, key=lambda row: -Decimal(row["spend_usd"])),
        "by_action": by["action"],
        "by_model": by["model"],
        "suggestions": suggestions(runs),
    }


def check_budgets(today):
    """Open an alert for every agent, and for the company, at 80% or more of its monthly AI budget; close it below."""
    opened = 0
    for agent in Agent.objects.exclude(budget_per_month_usd=None):
        key = f"ai-budget-agent-{agent.pk}"
        spent = claude.month_spend(agent)
        if agent.budget_per_month_usd and spent >= agent.budget_per_month_usd * ALERT_SHARE:
            raise_alert(key, "ai_budget", f"{agent.name} used {spent / agent.budget_per_month_usd:.0%} of its AI budget", severity="medium", detail=f"{_money(spent)} of {_money(agent.budget_per_month_usd)} USD this month.")
            opened += 1
        else:
            resolve_alert(key)
    budget = CompanySettings.current().ai_budget_per_month_usd
    start = month_start(today)
    spent = Run.objects.filter(started_at__date__gte=start).aggregate(value=Sum("cost_usd"))["value"] or Decimal(0)
    if budget and spent >= budget * ALERT_SHARE:
        raise_alert("ai-budget-company", "ai_budget", f"AI spend is at {spent / budget:.0%} of the monthly budget", severity="high", detail=f"{_money(spent)} of {_money(budget)} USD this month.")
        opened += 1
    else:
        resolve_alert("ai-budget-company")
    return opened

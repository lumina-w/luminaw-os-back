"""Agent evaluation and autonomy: scorecards from runs and human reviews, eligibility for levels 3 and 4,
promotions the owner approves with limits, and the guard that lowers an agent that stops meeting them."""

from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Avg, Count, Q, Sum
from django.utils import timezone

from governance.audit import record
from governance.models import Agent, ChangeRecord
from infra.alerts import raise_alert, resolve_alert
from work.engine import TaskStateError
from work.events import publish
from work.models import Run

from autonomy.models import AgentEvaluation, Promotion, RunReview

WINDOW_DAYS = 60
GUARD_DAYS = 30
RULES = {
    Agent.Autonomy.LIMITED: {"min_runs": 20, "min_success": 0.9, "min_reviews": 5, "min_score": 4.0, "max_correction": 0.2, "days_at_previous": 0},
    Agent.Autonomy.OPERATIONAL: {"min_runs": 50, "min_success": 0.95, "min_reviews": 10, "min_score": 4.3, "max_correction": 0.1, "days_at_previous": 30},
}
CENT = Decimal("0.0001")


def _ratio(part, whole, places=4):
    return round(part / whole, places) if whole else None


def scorecard(agent, start, end):
    """Runs, success, cost, tokens and human corrections of one agent between two dates (inclusive)."""
    runs = Run.objects.filter(agent=agent, started_at__date__gte=start, started_at__date__lte=end)
    finished = runs.filter(status__in=Run.FINISHED)
    totals = finished.aggregate(
        cost=Sum("cost_usd"), input=Sum("input_tokens"), output=Sum("output_tokens"), cached=Sum("cache_read_tokens"),
        succeeded=Count("pk", filter=Q(status=Run.Status.SUCCEEDED)), failed=Count("pk", filter=Q(status=Run.Status.FAILED)),
    )
    reviews = RunReview.objects.filter(run__in=runs)
    by_outcome = dict(reviews.values_list("outcome").annotate(total=Count("pk")))
    reviewed = reviews.count()
    accepted = by_outcome.get(RunReview.Outcome.ACCEPTED, 0)
    corrected = by_outcome.get(RunReview.Outcome.CORRECTED, 0)
    rejected = by_outcome.get(RunReview.Outcome.REJECTED, 0)
    interventions = sum(1 for items in finished.exclude(interventions=[]).values_list("interventions", flat=True) if items)
    cost = totals["cost"] or Decimal(0)
    count = finished.count()
    useful = accepted + corrected
    return {
        "start": start.isoformat(),
        "end": end.isoformat(),
        "runs": count,
        "succeeded": totals["succeeded"],
        "failed": totals["failed"],
        "success_rate": _ratio(totals["succeeded"], count),
        "cost_usd": str(cost.quantize(CENT)),
        "cost_per_success_usd": str((cost / totals["succeeded"]).quantize(CENT)) if totals["succeeded"] else None,
        "cost_per_outcome_usd": str((cost / useful).quantize(CENT)) if useful else None,
        "input_tokens": totals["input"] or 0,
        "output_tokens": totals["output"] or 0,
        "cache_read_tokens": totals["cached"] or 0,
        "reviews": reviewed,
        "average_score": round(reviews.aggregate(value=Avg("score"))["value"], 2) if reviewed else None,
        "accepted": accepted,
        "corrected": corrected,
        "rejected": rejected,
        "interventions": interventions,
        "correction_rate": _ratio(corrected + rejected, reviewed),
    }


def recent(agent, days=WINDOW_DAYS, today=None):
    today = today or timezone.localdate()
    return scorecard(agent, today - timedelta(days=days - 1), today)


def _days_at_level(agent, level, today):
    promotion = agent.promotions.filter(status=Promotion.Status.APPROVED, to_level=level).order_by("-decided_at").first()
    return (today - timezone.localdate(promotion.decided_at)).days if promotion and agent.autonomy_level >= level else 0


def eligibility(agent, level, today=None):
    """Whether the agent's recent record supports the level, check by check."""
    today = today or timezone.localdate()
    rules = RULES.get(level)
    if rules is None:
        return {"level": level, "eligible": True, "checks": [], "scorecard": recent(agent, today=today)}
    card = recent(agent, today=today)
    checks = [
        ("runtime", "worker or github", agent.runtime, agent.runtime in (Agent.Runtime.WORKER, Agent.Runtime.GITHUB)),
        ("min_runs", rules["min_runs"], card["runs"], card["runs"] >= rules["min_runs"]),
        ("min_success", rules["min_success"], card["success_rate"], (card["success_rate"] or 0) >= rules["min_success"]),
        ("min_reviews", rules["min_reviews"], card["reviews"], card["reviews"] >= rules["min_reviews"]),
        ("min_score", rules["min_score"], card["average_score"], (card["average_score"] or 0) >= rules["min_score"]),
        ("max_correction", rules["max_correction"], card["correction_rate"], card["correction_rate"] is not None and card["correction_rate"] <= rules["max_correction"]),
    ]
    if rules["days_at_previous"]:
        days = _days_at_level(agent, level - 1, today)
        checks.append(("days_at_previous", rules["days_at_previous"], days, days >= rules["days_at_previous"]))
    rows = [{"key": key, "required": required, "actual": actual, "ok": ok} for key, required, actual, ok in checks]
    return {"level": level, "eligible": all(row["ok"] for row in rows), "checks": rows, "scorecard": card}


def request_promotion(agent, user, *, to_level, justification, budget_per_month_usd, daily_run_limit, budget_per_run_usd=None, expires_on=None):
    if to_level not in RULES:
        raise TaskStateError("Promotions go to limited (3) or operational (4) autonomy.")
    if to_level != agent.autonomy_level + 1:
        raise TaskStateError("An agent rises one level at a time.")
    if agent.promotions.filter(status=Promotion.Status.REQUESTED).exists():
        raise TaskStateError("This agent already has a promotion waiting for a decision.")
    promotion = Promotion.objects.create(
        agent=agent, from_level=agent.autonomy_level, to_level=to_level, justification=justification, evidence=eligibility(agent, to_level),
        budget_per_month_usd=budget_per_month_usd, budget_per_run_usd=budget_per_run_usd, daily_run_limit=daily_run_limit,
        expires_on=expires_on, requested_by=user,
    )
    publish("agent.promotion_requested", source="autonomy", actor=user, instance=promotion, payload={"agent": agent.name, "to_level": to_level})
    return promotion


def approve(promotion, user, *, override_reason="", note=""):
    """Raise the agent with the promotion's limits. Without eligibility the owner must say why."""
    if promotion.status != Promotion.Status.REQUESTED:
        raise TaskStateError("Only a requested promotion can be approved or rejected.")
    agent = promotion.agent
    if agent.autonomy_level != promotion.from_level:
        raise TaskStateError("The agent's level changed since the request; request it again.")
    current = eligibility(agent, promotion.to_level)
    if not current["eligible"] and not override_reason.strip():
        raise TaskStateError("The agent is not eligible; explain why you approve it anyway.")
    with transaction.atomic():
        agent.autonomy_level = promotion.to_level
        agent.budget_per_month_usd, agent.daily_run_limit = promotion.budget_per_month_usd, promotion.daily_run_limit
        if promotion.budget_per_run_usd is not None:
            agent.budget_per_run_usd = promotion.budget_per_run_usd
        agent.save(update_fields=["autonomy_level", "budget_per_month_usd", "daily_run_limit", "budget_per_run_usd"])
        promotion.status, promotion.decided_by, promotion.decided_at = Promotion.Status.APPROVED, user, timezone.now()
        promotion.override_reason, promotion.decision_note, promotion.evidence = override_reason, note, current
        promotion.save()
        record(user, ChangeRecord.Action.UPDATE, "agents", instance=agent, note=f"Autonomy raised to {promotion.to_level}")
    resolve_alert(f"autonomy-{agent.pk}")
    publish("agent.promoted", source="autonomy", actor=user, instance=promotion, payload={"agent": agent.name, "level": promotion.to_level})
    return promotion


def reject(promotion, user, note):
    if promotion.status != Promotion.Status.REQUESTED:
        raise TaskStateError("Only a requested promotion can be approved or rejected.")
    promotion.status, promotion.decided_by, promotion.decided_at, promotion.decision_note = Promotion.Status.REJECTED, user, timezone.now(), note
    promotion.save(update_fields=["status", "decided_by", "decided_at", "decision_note"])
    return promotion


def lower(agent, reason, user=None, level=Agent.Autonomy.CONTROLLED):
    """Take an agent back to controlled execution (or lower), closing its approved promotions."""
    if agent.autonomy_level <= level:
        return False
    now = timezone.now()
    with transaction.atomic():
        previous = agent.autonomy_level
        agent.autonomy_level = level
        agent.save(update_fields=["autonomy_level"])
        agent.promotions.filter(status=Promotion.Status.APPROVED, to_level__gt=level).update(status=Promotion.Status.REVERTED, reverted_at=now, revert_reason=reason[:300])
        record(user, ChangeRecord.Action.UPDATE, "agents", instance=agent, note=f"Autonomy lowered from {previous} to {level}: {reason}"[:300])
    if user is None:
        raise_alert(f"autonomy-{agent.pk}", "autonomy", f"{agent.name} went back to controlled execution", severity="high", detail=reason)
    publish("agent.autonomy_lowered", source="autonomy", actor=user, instance=agent, payload={"agent": agent.name, "from": previous, "to": level, "reason": reason[:300]})
    return True


def guard(today=None):
    """Daily: lower every agent at level 3 or 4 whose promotion expired, whose budget ran out or whose record fell below its level."""
    from orchestration.claude import month_spend

    today = today or timezone.localdate()
    lowered = []
    for agent in Agent.objects.filter(autonomy_level__gte=Agent.Autonomy.LIMITED).select_related("user"):
        rules = RULES[min(agent.autonomy_level, Agent.Autonomy.OPERATIONAL)]
        active = agent.promotions.filter(status=Promotion.Status.APPROVED).order_by("-decided_at").first()
        card = recent(agent, days=GUARD_DAYS, today=today)
        reason = ""
        if active and active.expires_on and active.expires_on < today:
            reason = f"The promotion expired on {active.expires_on.isoformat()}."
        elif agent.budget_per_month_usd is not None and month_spend(agent) >= agent.budget_per_month_usd:
            reason = "It spent its monthly budget."
        elif card["runs"] >= 5 and (card["success_rate"] or 0) < rules["min_success"]:
            reason = f"Its success rate fell to {card['success_rate']:.0%} in {GUARD_DAYS} days."
        elif card["reviews"] >= 3 and card["correction_rate"] is not None and card["correction_rate"] > rules["max_correction"]:
            reason = f"People corrected {card['correction_rate']:.0%} of its reviewed runs in {GUARD_DAYS} days."
        if reason and lower(agent, reason):
            lowered.append(agent)
        elif not reason:
            resolve_alert(f"autonomy-{agent.pk}")
    return lowered


def snapshot(period):
    """Store the month's scorecard of every agent with runs."""
    from finance.services import month_end

    end = month_end(period)
    stored = 0
    for agent in Agent.objects.filter(runs__started_at__date__gte=period, runs__started_at__date__lte=end).distinct():
        AgentEvaluation.objects.update_or_create(agent=agent, period=period, defaults={"figures": scorecard(agent, period, end)})
        stored += 1
    return stored

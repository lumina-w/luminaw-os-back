"""Queue actions of the business agents. Each works without Claude where it can (facts first) and uses the
agent only for judgment and writing; an unavailable agent fails the attempt so the queue retries it."""

from datetime import timedelta
from typing import Literal

from django.conf import settings
from django.core.mail import send_mail
from django.db.models import Count, Sum
from django.utils import timezone
from pydantic import BaseModel, ConfigDict

from governance.models import Approval
from hub.models import PullRequest, Repository, SecurityAlert
from infra.alerts import raise_alert, resolve_alert
from infra.models import Alert, Subscription
from os_ui.models import Product, PublishState
from work.actions import ActionError, Param, register
from work.events import publish
from work.models import Objective, Run, Task

from orchestration import claude, knowledge
from orchestration.models import Briefing


class IssueDraft(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str
    body: str
    acceptance_criteria: list[str]


@register(
    "agents.draft_issue",
    label="Draft a GitHub issue (product agent)",
    description="The product agent turns the task's idea into an issue with acceptance criteria, for the owner to publish.",
    params={"repository": Param("str", "Repository (owner/name)")},
)
def draft_issue(task, params):
    agent = claude.worker_agent("product")
    repo = Repository.objects.filter(full_name=params["repository"]).select_related("product").first()
    product = task.product or (repo.product if repo else None)
    prompt = (
        f"Idea: {task.title}\n\n{task.description}\n\n"
        f"Write a GitHub issue for {params['repository']} with a clear title, a body that explains the why and the "
        "expected behavior, and testable acceptance criteria. Follow the repository's CLAUDE.md conventions."
    )
    try:
        draft, run = claude.ask(agent, prompt, IssueDraft, title=f"Issue draft: {task.title}", context=knowledge.context_for(product, query=task.title), task=task, action="agents.draft_issue")
    except claude.AgentRunError as exc:
        raise ActionError(str(exc)) from exc
    return {"repository": params["repository"], "draft": draft.model_dump(), "published": None, "run": run.pk}


def briefing_facts(now=None):
    now = now or timezone.now()
    since = now - timedelta(hours=24)
    month_start = timezone.localtime(now).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    failing = list(Repository.objects.filter(ci_status=Repository.CI.FAILURE, archived=False).values_list("full_name", flat=True))
    return {
        "date": timezone.localdate(now).isoformat(),
        "products_active": Product.objects.filter(state=PublishState.ACTIVE).count(),
        "ci_failing": failing,
        "open_pull_requests": PullRequest.objects.count(),
        "deploy_or_uptime_alerts": list(Alert.objects.filter(resolved_at=None).values_list("title", flat=True)[:20]),
        "security_alerts": {row["severity"]: row["total"] for row in SecurityAlert.objects.values("severity").annotate(total=Count("id"))},
        "pending_approvals": Approval.objects.filter(status=Approval.Status.PENDING).count(),
        "plans_waiting": Objective.objects.filter(status=Objective.Status.PROPOSED).count(),
        "tasks_done_24h": Task.objects.filter(status=Task.Status.DONE, completed_at__gte=since).count(),
        "tasks_failed_24h": list(Task.objects.filter(status=Task.Status.FAILED, updated_at__gte=since).values_list("title", flat=True)[:20]),
        "agent_runs_24h": Run.objects.filter(started_at__gte=since).exclude(agent=None).count(),
        "ai_cost_month_usd": str(Run.objects.filter(started_at__gte=month_start).aggregate(total=Sum("cost_usd"))["total"] or 0),
        "renewals_14d": [
            f"{item.provider} {item.service} {item.renewal_date.isoformat()}"
            for item in Subscription.objects.filter(active=True, renewal_date__range=(timezone.localdate(now), timezone.localdate(now) + timedelta(days=14)))
        ],
    }


def plain_briefing(facts):
    lines = [f"Lúmina OS daily briefing, {facts['date']}"]
    lines.append(f"Products active: {facts['products_active']}. Open pull requests: {facts['open_pull_requests']}.")
    lines.append("CI failing: " + (", ".join(facts["ci_failing"]) or "none") + ".")
    lines.append("Open operations alerts: " + ("; ".join(facts["deploy_or_uptime_alerts"]) or "none") + ".")
    security = ", ".join(f"{count} {severity}" for severity, count in facts["security_alerts"].items())
    lines.append(f"Security alerts: {security or 'none'}.")
    lines.append(f"Waiting for you: {facts['pending_approvals']} approvals, {facts['plans_waiting']} plans.")
    lines.append(f"Last 24 h: {facts['tasks_done_24h']} tasks done, {len(facts['tasks_failed_24h'])} failed, {facts['agent_runs_24h']} agent runs.")
    lines.append(f"AI cost this month: {facts['ai_cost_month_usd']} USD.")
    if facts["renewals_14d"]:
        lines.append("Renewals in 14 days: " + "; ".join(facts["renewals_14d"]) + ".")
    return "\n".join(lines)


class BriefingText(BaseModel):
    model_config = ConfigDict(extra="forbid")

    headline: str
    highlights: list[str]
    risks: list[str]
    decisions_for_the_owner: list[str]


def compose_briefing(now=None, client=None):
    """Build today's briefing; the operations agent writes it when available, the facts alone otherwise."""
    facts = briefing_facts(now)
    summary, run = plain_briefing(facts), None
    agent = claude.worker_agent("operations")
    if agent is not None:
        try:
            text, run = claude.ask(
                agent,
                f"Write today's operations briefing for the owner from these facts (JSON):\n{facts}",
                BriefingText,
                title=f"Daily briefing {facts['date']}",
                action="agents.daily_briefing",
                client=client,
            )
            sections = [text.headline]
            for title, items in (("Highlights", text.highlights), ("Risks", text.risks), ("Decisions for you", text.decisions_for_the_owner)):
                if items:
                    sections.append(f"{title}:\n" + "\n".join(f"- {item}" for item in items))
            summary = "\n\n".join(sections) + f"\n\nFacts:\n{plain_briefing(facts)}"
        except claude.AgentRunError:
            pass
    briefing, _ = Briefing.objects.update_or_create(date=facts["date"], defaults={"facts": facts, "summary": summary, "run": run})
    recipients = settings.OS_BRIEFING_EMAILS
    if recipients:
        send_mail(f"Lúmina OS briefing {facts['date']}", summary, None, recipients, fail_silently=False)
        briefing.emailed_to = recipients
        briefing.save(update_fields=["emailed_to"])
    publish("briefing.published", source="orchestration", instance=briefing, payload={"date": facts["date"], "emailed": bool(recipients)})
    return briefing


@register("agents.daily_briefing", label="Daily briefing (operations agent)", description="Products, CI, deploys, PRs, alerts, costs and pending approvals, summarized for the owner.")
def daily_briefing(task, params):
    briefing = compose_briefing()
    return {"briefing": briefing.pk, "date": briefing.date.isoformat(), "written_by_agent": briefing.run_id is not None}


class AlertPriority(BaseModel):
    model_config = ConfigDict(extra="forbid")

    alert_id: int
    priority: Literal["critical", "high", "medium", "low"]
    rationale: str


class Triage(BaseModel):
    model_config = ConfigDict(extra="forbid")

    alerts: list[AlertPriority]


def _key(alert):
    return f"security:{alert.repository_id}:{alert.kind}:{alert.number}"


def triage(client=None):
    """One prioritized alert task per open critical or high security alert; fixed alerts close theirs."""
    current = list(SecurityAlert.objects.filter(severity__in=["critical", "high"]).select_related("repository__product"))
    keys = {_key(alert) for alert in current}
    for stale in Alert.objects.filter(kind=Alert.Kind.SECURITY, resolved_at=None).exclude(key__in=keys):
        resolve_alert(stale.key)
    open_keys = set(Alert.objects.filter(kind=Alert.Kind.SECURITY, resolved_at=None).values_list("key", flat=True))
    pending = [alert for alert in current if _key(alert) not in open_keys]
    if not pending:
        return []
    judged = {}
    agent = claude.worker_agent("appsec")
    if agent is not None:
        listing = "\n".join(f"{alert.pk}: [{alert.severity}] {alert.kind} in {alert.repository.full_name}: {alert.summary}" for alert in pending)
        try:
            answer, _ = claude.ask(agent, f"Prioritize these open security alerts and give a one-line rationale each:\n{listing}", Triage, title="Security triage", action="agents.appsec_triage", client=client)
            judged = {item.alert_id: item for item in answer.alerts}
        except claude.AgentRunError:
            judged = {}
    created = []
    for alert in pending:
        verdict = judged.get(alert.pk)
        opened, _ = raise_alert(
            _key(alert),
            Alert.Kind.SECURITY,
            f"Fix {alert.get_kind_display().lower()} alert in {alert.repository.full_name}: {alert.summary}",
            severity=verdict.priority if verdict else alert.severity,
            detail=f"{verdict.rationale if verdict else ''} {alert.url}".strip(),
            product=alert.repository.product_id,
        )
        created.append(opened)
    return created


@register("agents.appsec_triage", label="Security triage (AppSec agent)", description="Turns open critical and high security alerts into prioritized tasks.")
def appsec_triage(task, params):
    return {"tasks_created": len(triage())}


@register("agents.index_knowledge", label="Index knowledge", description="Refresh the docs, standards and CLAUDE.md index agents read.")
def index_knowledge(task, params):
    written = knowledge.index()
    if written is None:
        raise ActionError("The GitHub App is not configured.")
    return {"documents_written": written}

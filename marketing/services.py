"""Marketing lifecycle: content review and approval, publishing, and what each campaign and channel produced."""

import hashlib
import hmac
import json
import logging
from collections import defaultdict
from datetime import timedelta
from decimal import Decimal
from urllib.parse import urlsplit

import httpx
from django.conf import settings
from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from commercial.services import owner_user
from finance.services import Totals
from governance.models import Agent
from integrations.models import ExternalAccount
from orchestration.claude import worker_agent
from os_ui.models import Opportunity
from work import engine
from work.engine import TaskStateError
from work.events import publish
from work.models import Department, Task

from marketing.models import Campaign, ChannelMetric, ContentItem, SocialAccount

logger = logging.getLogger(__name__)

PUBLISH_TIMEOUT = 15
EDITABLE = (ContentItem.Status.IDEA, ContentItem.Status.DRAFT, ContentItem.Status.REJECTED, ContentItem.Status.FAILED)
PAYING = {"active", "past_due"}


def agent_publishes_alone():
    """The marketing agent publishes without approval only once the owner promoted it to limited autonomy (level 3)."""
    agent = worker_agent(Agent.Capability.MARKETING)
    return agent is not None and agent.autonomy_level >= Agent.Autonomy.LIMITED


def submit(item, user=None):
    """Send a piece for approval. An agent draft is approved at once when the marketing agent was promoted."""
    if item.status not in EDITABLE:
        raise TaskStateError("Only an idea, a draft, a rejected or a failed piece can be submitted.")
    if not item.body.strip():
        raise TaskStateError("Write the piece before submitting it.")
    if item.drafted_by_agent and agent_publishes_alone():
        item.status, item.approved_by, item.approved_at, item.review_note = ContentItem.Status.APPROVED, None, timezone.now(), "Approved by the marketing agent's autonomy level."
        item.save(update_fields=["status", "approved_by", "approved_at", "review_note", "updated_at"])
        return item
    item.status, item.review_note = ContentItem.Status.IN_REVIEW, ""
    item.save(update_fields=["status", "review_note", "updated_at"])
    publish("content.submitted", source="marketing", product=item.product, actor=user, instance=item, payload={"title": item.title, "channel": item.channel})
    return item


def approve(item, user):
    if item.status != ContentItem.Status.IN_REVIEW:
        raise TaskStateError("Only a piece waiting for approval can be approved or rejected.")
    item.status, item.approved_by, item.approved_at = ContentItem.Status.APPROVED, user, timezone.now()
    item.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])
    return item


def reject(item, user, note):
    if item.status != ContentItem.Status.IN_REVIEW:
        raise TaskStateError("Only a piece waiting for approval can be approved or rejected.")
    item.status, item.review_note = ContentItem.Status.REJECTED, note[:300]
    item.save(update_fields=["status", "review_note", "updated_at"])
    return item


def mark_published(item, *, url="", external_id="", when=None, user=None):
    if item.status not in (ContentItem.Status.APPROVED, ContentItem.Status.FAILED):
        raise TaskStateError("Only an approved piece can be published.")
    item.status, item.published_at = ContentItem.Status.PUBLISHED, when or timezone.now()
    item.published_url, item.external_id, item.publish_error = url[:400], external_id[:120], ""
    item.save(update_fields=["status", "published_at", "published_url", "external_id", "publish_error", "updated_at"])
    if item.publish_task_id and item.publish_task.status in (Task.Status.TODO, Task.Status.IN_PROGRESS, Task.Status.BLOCKED):
        engine.complete(item.publish_task, user, evidence=[{"label": item.title[:80], "url": item.published_url}] if item.published_url else None)
    publish("content.published", source="marketing", product=item.product, instance=item, payload={"title": item.title, "channel": item.channel, "url": item.published_url})
    return item


def signature(body):
    secret = settings.MARKETING_WEBHOOK_SECRET.encode()
    return "sha256=" + hmac.new(secret, body, hashlib.sha256).hexdigest()


def _webhook(item, client):
    account = item.social_account
    if urlsplit(account.webhook_url).scheme != "https":
        raise TaskStateError("The publishing webhook must use HTTPS.")
    if not settings.MARKETING_WEBHOOK_SECRET:
        raise TaskStateError("MARKETING_WEBHOOK_SECRET is not set.")
    body = json.dumps(
        {
            "content_id": item.pk, "channel": item.channel, "handle": account.handle, "kind": item.kind, "title": item.title,
            "text": item.body, "language": item.language, "scheduled_for": item.scheduled_for.isoformat() if item.scheduled_for else None,
        },
        ensure_ascii=False,
    ).encode()
    response = client.post(account.webhook_url, content=body, headers={"Content-Type": "application/json", "X-Lumina-Signature": signature(body)}, timeout=PUBLISH_TIMEOUT)
    response.raise_for_status()
    answer = response.json() if response.content else {}
    return str(answer.get("url") or ""), str(answer.get("id") or "")


def _manual_task(item):
    if item.publish_task_id:
        return
    where = str(item.social_account) if item.social_account_id else item.get_channel_display()
    owner = item.created_by or owner_user()
    item.publish_task = engine.spawn(
        title=f"Publish on {where}: {item.title}"[:200], department=Department.MARKETING, product=item.product, assignee=owner,
        description=f"{item.body}\n\nThen record the published link in Marketing.", due_date=timezone.localdate(), created_by=owner,
    )
    item.save(update_fields=["publish_task", "updated_at"])


def publish_item(item, client=None):
    """Publish one approved piece: through its account's webhook, or as a task for a person."""
    account = item.social_account
    if account is None or not account.active or account.publisher == SocialAccount.Publisher.MANUAL:
        _manual_task(item)
        return item
    own = client is None
    client = client or httpx.Client(follow_redirects=False)
    try:
        url, external_id = _webhook(item, client)
    except (httpx.HTTPError, ValueError, TaskStateError) as exc:
        logger.warning("marketing.publish failed content=%s: %s", item.pk, exc)
        item.status, item.publish_error = ContentItem.Status.FAILED, (str(exc) if isinstance(exc, TaskStateError) else "The publishing webhook did not accept the piece.")[:300]
        item.save(update_fields=["status", "publish_error", "updated_at"])
        return item
    finally:
        if own:
            client.close()
    return mark_published(item, url=url, external_id=external_id)


def publish_due(now=None, client=None):
    """Publish every approved piece whose time came. Returns how many were handled."""
    now = now or timezone.now()
    due = ContentItem.objects.filter(status=ContentItem.Status.APPROVED, scheduled_for__lte=now, publish_task=None).select_related("social_account", "product", "created_by")
    handled = 0
    for item in due:
        with transaction.atomic():
            locked = ContentItem.objects.select_for_update().filter(pk=item.pk, status=ContentItem.Status.APPROVED, publish_task=None).first()
            if locked is None:
                continue
        publish_item(item, client)
        handled += 1
    return handled


def _cop(amount, currency, on_date):
    totals = Totals()
    totals.add(amount, currency, on_date)
    return Decimal(totals.data()["cop"])


def _ratio(amount, count):
    return str((amount / count).quantize(Decimal("0.01"))) if count else None


def attribution(start, end):
    """Per campaign and per channel: spend in COP, leads, product sign-ups and paying accounts by UTM campaign,
    opportunities and won value, and the cost per lead and per paying account."""
    metrics = ChannelMetric.objects.filter(date__gte=start, date__lte=end)
    campaigns = []
    for campaign in Campaign.objects.filter(starts_on__lte=end).exclude(ends_on__lt=start).select_related("product"):
        rows = metrics.filter(campaign=campaign)
        spend = sum((_cop(row.spend, row.currency, row.date) for row in rows), Decimal(0))
        leads = rows.aggregate(total=Sum("leads"))["total"] or 0
        conversions = rows.aggregate(total=Sum("conversions"))["total"] or 0
        accounts = ExternalAccount.objects.none()
        if campaign.utm_campaign:
            accounts = ExternalAccount.objects.filter(acquisition__campaign=campaign.utm_campaign, source_created_at__date__gte=start, source_created_at__date__lte=end)
        signups, paying = accounts.count(), accounts.filter(current_subscription_status__in=PAYING).count()
        opportunities = Opportunity.objects.filter(campaign=campaign)
        won = opportunities.filter(stage=Opportunity.Stage.WON)
        won_value = sum((_cop(row.amount, row.currency, row.updated_at.date()) for row in won if row.amount is not None), Decimal(0))
        campaigns.append(
            {
                "id": campaign.pk, "name": campaign.name, "product": campaign.product.name if campaign.product_id else None, "status": campaign.status,
                "utm_campaign": campaign.utm_campaign, "spend_cop": str(spend.quantize(Decimal("0.01"))), "leads": leads, "conversions": conversions,
                "signups": signups, "paying_accounts": paying, "opportunities": opportunities.count(), "won": won.count(),
                "won_value_cop": str(won_value.quantize(Decimal("0.01"))), "cost_per_lead_cop": _ratio(spend, leads), "cost_per_paying_account_cop": _ratio(spend, paying),
                "return_on_spend": str((won_value / spend).quantize(Decimal("0.01"))) if spend else None,
            }
        )
    channels = defaultdict(lambda: {"impressions": 0, "clicks": 0, "leads": 0, "conversions": 0, "spend": Decimal(0)})
    for row in metrics:
        bucket = channels[row.channel]
        for field in ("impressions", "clicks", "leads", "conversions"):
            bucket[field] += getattr(row, field)
        bucket["spend"] += _cop(row.spend, row.currency, row.date)
    by_channel = [
        {
            "channel": channel, "impressions": data["impressions"], "clicks": data["clicks"], "leads": data["leads"], "conversions": data["conversions"],
            "spend_cop": str(data["spend"].quantize(Decimal("0.01"))), "click_rate": str(Decimal(data["clicks"] * 100 / data["impressions"]).quantize(Decimal("0.01"))) if data["impressions"] else None,
            "cost_per_lead_cop": _ratio(data["spend"], data["leads"]),
        }
        for channel, data in sorted(channels.items())
    ]
    sources = defaultdict(int)
    for acquisition in ExternalAccount.objects.filter(source_created_at__date__gte=start, source_created_at__date__lte=end).values_list("acquisition", flat=True):
        sources[(acquisition or {}).get("source") or "direct"] += 1
    return {
        "start": start.isoformat(), "end": end.isoformat(), "campaigns": campaigns, "channels": by_channel,
        "signups_by_source": [{"source": source, "signups": count} for source, count in sorted(sources.items(), key=lambda pair: -pair[1])],
    }

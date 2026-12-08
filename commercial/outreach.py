"""The sales agent's work on inbound leads.

A lead that arrives through a product page is qualified by the commercial worker agent, which writes the first
email from the product's documentation and the facts the lead gave. Follow-ups go out three and seven days
later during working hours in Colombia. The sequence stops when the lead unsubscribes, when someone moves it to
converted or disqualified, or after the last follow-up. The agent sends on its own only when a sender is
configured, its autonomy is controlled execution or higher and the owner did not put `commercial.lead_outreach`
in its approval rules; otherwise every email is kept as a draft for the owner.
"""

import logging
from datetime import timedelta
from typing import Literal

from django.conf import settings
from django.core import signing
from django.core.mail import EmailMessage
from django.db import transaction
from django.utils import timezone
from pydantic import BaseModel, ConfigDict, Field

from governance.models import Agent
from knowledgebase.models import Entry
from orchestration import claude, knowledge
from os_ui.models import Lead
from work.models import AgentMessage

from commercial.models import LeadEmail, LeadOutreach

logger = logging.getLogger(__name__)

ACTION = "commercial.lead_outreach"
FOLLOW_UP_DAYS = (3, 7)
MAX_EMAILS = 1 + len(FOLLOW_UP_DAYS)
CLOSED_STAGES = (Lead.Stage.CONVERTED, Lead.Stage.DISQUALIFIED)
# Follow-ups go out on weekdays between 08:00 and 18:00 Colombia time (UTC-5).
WORKING_HOURS_UTC = range(13, 23)
CONTEXT_CHARS = 40_000
UNSUBSCRIBE_SALT = "commercial.lead-unsubscribe"

WRITING = """Write as a person on Lúmina W's sales team writes to someone who asked about the product. Rules:
- Plain text, short paragraphs, 80 to 150 words for a first email and 40 to 90 for a follow-up.
- The lead's language: Spanish as written in Colombia, unless they wrote in English.
- Use the facts they gave (company, region, sites, people, current records system, what they asked) and one or
  two concrete things the product does for that situation, taken only from the documentation provided.
- Sound like a real colleague: specific, calm and direct. No buzzwords, no exclamation marks, no emojis, no
  bullet lists, no headings, no "I hope this finds you well", no flattery, no generic openers.
- Close with one easy next step, such as a 20-minute call or a short demo this week, and ask when suits them.
- Never invent prices, discounts, clients, integrations or features the documentation does not state.
- Do not write a greeting sign-off or signature; it is added after your text."""

UNSUBSCRIBE_LINE = {
    "es": "Si prefieres que no te escriba más, puedes indicarlo aquí: {url}",
    "en": "If you would rather not hear from me again, let me know here: {url}",
}


class FirstTouch(BaseModel):
    model_config = ConfigDict(extra="forbid")

    score: int = Field(ge=0, le=100, description="How well the lead fits the product, 0 to 100.")
    fit: bool = Field(description="True when the product can really help them and an email is worth sending.")
    summary: str = Field(description="Two or three sentences for the owner: who they are, what they need, why this score.")
    recommended_plan: str = Field(description="The plan or offer to propose, as the documentation names it; blank if unclear.")
    language: Literal["es", "en"]
    subject: str = Field(description="Subject line, under 60 characters, no clickbait.")
    body: str = Field(description="The email body following the writing rules; blank when fit is false.")
    office_note: str = Field(description="One short sentence in Spanish for the owner's office channel about this lead.")


class FollowUp(BaseModel):
    model_config = ConfigDict(extra="forbid")

    subject: str
    body: str


def agent():
    return claude.worker_agent(Agent.Capability.COMMERCIAL)


def may_send(sales):
    return bool(
        settings.SALES_FROM_EMAIL
        and sales.autonomy_level >= Agent.Autonomy.CONTROLLED
        and ACTION not in (sales.approval_rules or [])
    )


def unsubscribe_url(lead):
    if not settings.OS_PUBLIC_URL:
        return ""
    token = signing.dumps({"lead": lead.pk}, salt=UNSUBSCRIBE_SALT)
    return f"{settings.OS_PUBLIC_URL}/api/public/v1/leads/unsubscribe/?t={token}"


def lead_from_token(token):
    try:
        data = signing.loads(token, salt=UNSUBSCRIBE_SALT)
    except signing.BadSignature:
        return None
    return Lead.objects.filter(pk=data.get("lead")).first()


def stop(lead, reason, now=None):
    outreach = LeadOutreach.objects.filter(lead=lead, stopped_at__isnull=True).first()
    if outreach is None:
        return False
    outreach.stopped_at, outreach.stop_reason, outreach.next_email_at = now or timezone.now(), reason, None
    outreach.save(update_fields=["stopped_at", "stop_reason", "next_email_at", "updated_at"])
    return True


def _facts(lead):
    rows = [
        ("Name", lead.name),
        ("Company", lead.company),
        ("Region", lead.region),
        ("Operation type", lead.operation_type),
        ("Sites", lead.site_count),
        ("People", lead.person_count),
        ("Current records system", lead.records_system),
        ("Plan of interest", lead.plan_interest),
        ("Interest", lead.interest),
        ("Buying stage", lead.declared_stage),
        ("Form locale", lead.locale),
        ("Their message", lead.message),
    ]
    product = lead.product or lead.service
    rows.insert(0, ("Asked about", getattr(product, "name", "")))
    return "\n".join(f"{label}: {value}" for label, value in rows if value not in (None, ""))


def _context(lead):
    product = lead.product
    parts = []
    if product is not None:
        parts.append(f"Product: {product.name}\n{product.description}\n{product.public_description_es or product.public_description_en}")
        parts.append(knowledge.context_for(product=product, query=product.name, limit_chars=CONTEXT_CHARS, sources=[Entry.Source.GITHUB]))  # emails leave the company: product docs only
    elif lead.service is not None:
        parts.append(f"Service: {lead.service.name}\n{getattr(lead.service, 'description', '')}")
    return "\n\n".join(part for part in parts if part)


def _compose(body, lead, language):
    parts = [body.strip()]
    signature = settings.SALES_SIGNATURE.replace("\\n", "\n").strip()
    if signature:
        parts.append(signature)
    url = unsubscribe_url(lead)
    if url:
        parts.append(UNSUBSCRIBE_LINE.get(language, UNSUBSCRIBE_LINE["es"]).format(url=url))
    return "\n\n".join(parts)


def _deliver(lead, outreach, step, subject, body, run, send):
    email = LeadEmail.objects.create(lead=lead, step=step, subject=subject[:200], body=_compose(body, lead, outreach.language), run=run, status=LeadEmail.Status.DRAFT)
    if not send:
        return email
    headers = {}
    url = unsubscribe_url(lead)
    if url:
        headers["List-Unsubscribe"] = f"<{url}>"
        headers["List-Unsubscribe-Post"] = "List-Unsubscribe=One-Click"
    message = EmailMessage(
        email.subject,
        email.body,
        settings.SALES_FROM_EMAIL,
        [lead.email],
        reply_to=[settings.SALES_REPLY_TO] if settings.SALES_REPLY_TO else None,
        headers=headers,
    )
    try:
        message.send()
    except Exception as exc:  # noqa: BLE001
        logger.warning("commercial.outreach send failed lead=%s step=%s error=%s", lead.pk, step, type(exc).__name__)
        email.status, email.error = LeadEmail.Status.FAILED, str(exc)[:300]
        email.save(update_fields=["status", "error"])
        return email
    now = timezone.now()
    email.status, email.sent_at = LeadEmail.Status.SENT, now
    email.save(update_fields=["status", "sent_at"])
    outreach.emails_sent = step
    outreach.next_email_at = now + timedelta(days=FOLLOW_UP_DAYS[step - 1]) if step <= len(FOLLOW_UP_DAYS) else None
    if outreach.next_email_at is None:
        outreach.stopped_at, outreach.stop_reason = now, "sequence_finished"
    outreach.save()
    return email


def _note(sales, text, lead):
    if text.strip():
        AgentMessage.objects.create(agent=sales, direction=AgentMessage.Direction.FROM_AGENT, text=f"{text.strip()} (lead #{lead.pk})")


def first_touch(lead_id, client=None):
    """Qualify a new lead and write, then send or keep as a draft, its first email."""
    lead = Lead.objects.select_related("product", "service").filter(pk=lead_id).first()
    sales = agent()
    if lead is None or sales is None or LeadOutreach.objects.filter(lead=lead).exists() or lead.stage in CLOSED_STAGES:
        return None
    try:
        answer, run = claude.ask(
            sales,
            f"A new lead arrived. Qualify it and write the first email.\n\n{WRITING}\n\nLead:\n{_facts(lead)}",
            FirstTouch,
            title=f"Lead: {lead.company or lead.name}",
            context=_context(lead),
            action=ACTION,
            client=client,
        )
    except claude.AgentRunError as exc:
        logger.warning("commercial.outreach qualify failed lead=%s error=%s", lead.pk, exc)
        return None
    with transaction.atomic():
        outreach = LeadOutreach.objects.create(
            lead=lead,
            score=answer.score,
            fit=answer.fit,
            summary=answer.summary,
            recommended_plan=answer.recommended_plan[:120],
            language=answer.language,
        )
        if not answer.fit or not answer.body.strip():
            outreach.stopped_at, outreach.stop_reason = timezone.now(), "not_a_fit"
            outreach.save(update_fields=["stopped_at", "stop_reason"])
            _note(sales, answer.office_note, lead)
            return outreach
    _deliver(lead, outreach, 1, answer.subject, answer.body, run, may_send(sales))
    _note(sales, answer.office_note, lead)
    return outreach


def _due(now):
    if now.weekday() >= 5 or now.hour not in WORKING_HOURS_UTC:
        return LeadOutreach.objects.none()
    return LeadOutreach.objects.select_related("lead", "lead__product").filter(
        stopped_at__isnull=True, next_email_at__lte=now, emails_sent__gte=1, emails_sent__lt=MAX_EMAILS
    )


def follow_ups(now=None, client=None):
    """Send the follow-ups that are due. Returns how many emails were written."""
    now = now or timezone.now()
    sales = agent()
    if sales is None:
        return 0
    written = 0
    for outreach in _due(now):
        lead = outreach.lead
        if lead.stage in CLOSED_STAGES:
            stop(lead, f"lead_{lead.stage}", now)
            continue
        step = outreach.emails_sent + 1
        earlier = "\n\n".join(f"Email {email.step} ({email.sent_at:%Y-%m-%d}):\n{email.body}" for email in lead.emails.filter(status=LeadEmail.Status.SENT))
        last = step == MAX_EMAILS
        prompt = (
            f"Write follow-up {step - 1} of {MAX_EMAILS - 1} to this lead, who has not answered yet. Add one new, useful "
            f"point instead of repeating the earlier emails{', and close politely, leaving the door open' if last else ''}.\n\n"
            f"{WRITING}\n\nLead:\n{_facts(lead)}\n\nYour notes on them: {outreach.summary}\n\nEmails already sent:\n{earlier}"
        )
        try:
            answer, run = claude.ask(sales, prompt, FollowUp, title=f"Follow-up {step - 1}: {lead.company or lead.name}", context=_context(lead), action=ACTION, client=client)
        except claude.AgentRunError as exc:
            logger.warning("commercial.outreach follow-up failed lead=%s error=%s", lead.pk, exc)
            break
        email = _deliver(lead, outreach, step, answer.subject, answer.body, run, may_send(sales))
        if email.status == LeadEmail.Status.DRAFT:
            outreach.next_email_at = None
            outreach.save(update_fields=["next_email_at", "updated_at"])
        written += 1
    return written

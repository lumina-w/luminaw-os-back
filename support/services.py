"""Support lifecycle: tickets and their service levels, satisfaction, churn risk and the cancellation process."""

from datetime import timedelta

from django.db import transaction
from django.db.models import Avg, Count, Q
from django.utils import timezone

from commercial.models import Contract
from commercial.services import owner_user
from governance.audit import record
from governance.models import ChangeRecord
from integrations.models import CommercialEvent, ExternalAccount
from os_ui.models import Client, CommercialRelationship, Opportunity
from work import engine
from work.engine import TaskStateError
from work.events import publish
from work.models import Department, Priority, Task

from .models import Cancellation, ChurnRisk, Onboarding, SatisfactionResponse, SupportPolicy, Ticket, TicketMessage

CANCEL_EVENTS = ("subscription.cancellation_scheduled", "subscription.canceled")
RISK_WINDOW_DAYS = 90
HIGH, MEDIUM = 60, 30


def due_dates(priority, start):
    first, resolution = SupportPolicy.current().hours(priority)
    return start + timedelta(hours=first), start + timedelta(hours=resolution)


def open_ticket(*, user=None, **fields):
    now = timezone.now()
    ticket = Ticket(created_by=user if getattr(user, "is_authenticated", False) else None, **fields)
    ticket.first_response_due, ticket.resolution_due = due_dates(ticket.priority, now)
    if ticket.account_id and not ticket.client_id:
        ticket.client_id = ticket.account.client_id
    ticket.save()
    TicketMessage.objects.create(ticket=ticket, from_customer=True, body=ticket.body)
    publish("ticket.created", source="support", product=ticket.product, actor=user, instance=ticket, payload={"subject": ticket.subject, "priority": ticket.priority, "category": ticket.category})
    return ticket


def reprioritize(ticket, priority):
    """A new priority recomputes the deadlines from when the ticket was opened."""
    ticket.priority = priority
    ticket.first_response_due, ticket.resolution_due = due_dates(priority, ticket.created_at)
    ticket.save(update_fields=["priority", "first_response_due", "resolution_due", "updated_at"])


def add_message(ticket, user, body, *, internal=False, from_customer=False):
    if ticket.status == Ticket.Status.CLOSED:
        raise TaskStateError("A closed ticket takes no more messages; reopen it first.")
    message = TicketMessage.objects.create(ticket=ticket, author=None if from_customer else user, body=body, internal=internal and not from_customer, from_customer=from_customer)
    fields = ["updated_at"]
    if from_customer:
        ticket.status = Ticket.Status.OPEN
        fields.append("status")
    elif not internal:
        if ticket.first_responded_at is None:
            ticket.first_responded_at = message.created_at
            fields.append("first_responded_at")
        ticket.status = Ticket.Status.WAITING
        fields.append("status")
    elif ticket.status == Ticket.Status.NEW:
        ticket.status = Ticket.Status.OPEN
        fields.append("status")
    ticket.save(update_fields=fields)
    return message


def resolve(ticket, user):
    if ticket.status not in Ticket.OPEN_STATUSES:
        raise TaskStateError("Only an open ticket can be resolved.")
    ticket.status, ticket.resolved_at = Ticket.Status.RESOLVED, timezone.now()
    ticket.save(update_fields=["status", "resolved_at", "updated_at"])
    if ticket.breach_task_id and ticket.breach_task.status in Task.OPEN:
        engine.complete(ticket.breach_task, user)
    return ticket


def close(ticket):
    if ticket.status != Ticket.Status.RESOLVED:
        raise TaskStateError("Only a resolved ticket can be closed.")
    ticket.status = Ticket.Status.CLOSED
    ticket.save(update_fields=["status", "updated_at"])
    return ticket


def reopen(ticket):
    if ticket.status not in (Ticket.Status.RESOLVED, Ticket.Status.CLOSED):
        raise TaskStateError("Only a resolved or closed ticket can be reopened.")
    ticket.status, ticket.resolved_at = Ticket.Status.OPEN, None
    ticket.save(update_fields=["status", "resolved_at", "updated_at"])
    return ticket


PRIORITY_OF = {Ticket.Priority.LOW: Priority.LOW, Ticket.Priority.MEDIUM: Priority.MEDIUM, Ticket.Priority.HIGH: Priority.HIGH, Ticket.Priority.CRITICAL: Priority.CRITICAL}


def escalate(ticket, user):
    """A reported bug or incident becomes an engineering task linked to the ticket."""
    if ticket.engineering_task_id:
        raise TaskStateError("This ticket is already linked to an engineering task.")
    if ticket.category not in (Ticket.Category.BUG, Ticket.Category.INCIDENT):
        raise TaskStateError("Only a bug or an incident goes to engineering.")
    task = engine.spawn(
        title=f"{ticket.get_category_display()}: {ticket.subject}"[:200], department=Department.ENGINEERING, product=ticket.product,
        priority=PRIORITY_OF[ticket.priority], created_by=user,
        description=f"Reported by a customer (support ticket {ticket.pk}).\n\n{ticket.body}" + (f"\n\nTriage: {ticket.triage_summary}" if ticket.triage_summary else ""),
    )
    ticket.engineering_task = task
    if ticket.status == Ticket.Status.NEW:
        ticket.status = Ticket.Status.OPEN
    ticket.save(update_fields=["engineering_task", "status", "updated_at"])
    return task


def check_service_levels(now=None):
    """Mark open tickets that missed their first answer or their resolution, once, with a task to act on it."""
    now = now or timezone.now()
    late = Ticket.objects.filter(status__in=Ticket.OPEN_STATUSES, breached=False).filter(
        Q(first_responded_at=None, first_response_due__lt=now) | Q(resolution_due__lt=now)
    )
    count = 0
    for ticket in late.select_related("assignee", "product"):
        missed = "first answer" if ticket.first_responded_at is None and ticket.first_response_due and ticket.first_response_due < now else "resolution"
        assignee = ticket.assignee or owner_user()
        ticket.breach_task = engine.spawn(
            title=f"Support deadline missed ({missed}): {ticket.subject}"[:200], department=Department.CUSTOMER_SUCCESS, product=ticket.product,
            assignee=assignee, priority=PRIORITY_OF[ticket.priority], due_date=timezone.localdate(), created_by=assignee,
            description=f"Ticket {ticket.pk} from {ticket.requester_name} missed its {missed} deadline.",
        )
        ticket.breached = True
        ticket.save(update_fields=["breached", "breach_task", "updated_at"])
        publish("ticket.sla_breached", source="support", product=ticket.product, instance=ticket, payload={"subject": ticket.subject, "missed": missed})
        count += 1
    return count


def satisfaction(start, end, product=None):
    rows = SatisfactionResponse.objects.filter(responded_at__date__gte=start, responded_at__date__lte=end)
    if product is not None:
        rows = rows.filter(product=product)
    csat = rows.filter(kind=SatisfactionResponse.Kind.CSAT)
    nps = rows.filter(kind=SatisfactionResponse.Kind.NPS)
    csat_count, nps_count = csat.count(), nps.count()
    promoters, detractors = nps.filter(score__gte=9).count(), nps.filter(score__lte=6).count()
    return {
        "csat_responses": csat_count,
        "csat_average": round(csat.aggregate(value=Avg("score"))["value"], 2) if csat_count else None,
        "csat_satisfied_share": round(csat.filter(score__gte=4).count() / csat_count, 4) if csat_count else None,
        "nps_responses": nps_count,
        "nps": round((promoters - detractors) * 100 / nps_count, 1) if nps_count else None,
        "promoters": promoters,
        "detractors": detractors,
    }


def overview(today=None, scope=lambda queryset: queryset):
    today = today or timezone.localdate()
    start = today - timedelta(days=30)
    tickets = scope(Ticket.objects.all())
    open_tickets = tickets.filter(status__in=Ticket.OPEN_STATUSES)
    answered = tickets.filter(created_at__date__gte=start).exclude(first_responded_at=None)
    response_hours = [(row.first_responded_at - row.created_at).total_seconds() / 3600 for row in answered.only("first_responded_at", "created_at")]
    return {
        "open": open_tickets.count(),
        "by_priority": dict(open_tickets.values_list("priority").annotate(total=Count("pk"))),
        "by_category": dict(tickets.filter(created_at__date__gte=start).values_list("category").annotate(total=Count("pk"))),
        "breached_open": open_tickets.filter(breached=True).count(),
        "created_30d": tickets.filter(created_at__date__gte=start).count(),
        "resolved_30d": tickets.filter(resolved_at__date__gte=start).count(),
        "median_first_response_hours": round(sorted(response_hours)[len(response_hours) // 2], 1) if response_hours else None,
        "satisfaction_30d": satisfaction(start, today),
        "onboardings_active": scope(Onboarding.objects.filter(status=Onboarding.Status.ACTIVE)).count(),
        "churn_risk": dict(scope(ChurnRisk.objects.all()).values_list("level").annotate(total=Count("pk"))),
        "cancellations_open": scope(Cancellation.objects.exclude(status__in=Cancellation.CLOSED)).count(),
    }


def _level(score):
    return ChurnRisk.Level.HIGH if score >= HIGH else ChurnRisk.Level.MEDIUM if score >= MEDIUM else ChurnRisk.Level.LOW


def _customer_signals(*, tickets, responses):
    signals = []
    urgent = tickets.filter(status__in=Ticket.OPEN_STATUSES, priority__in=[Ticket.Priority.HIGH, Ticket.Priority.CRITICAL]).count()
    if urgent:
        signals.append({"key": "urgent_tickets", "points": min(20, 10 * urgent), "detail": str(urgent)})
    breached = tickets.filter(breached=True).count()
    if breached:
        signals.append({"key": "missed_deadlines", "points": 10, "detail": str(breached)})
    if tickets.count() >= 5:
        signals.append({"key": "many_tickets", "points": 10, "detail": str(tickets.count())})
    unhappy = responses.filter(Q(kind=SatisfactionResponse.Kind.CSAT, score__lte=2) | Q(kind=SatisfactionResponse.Kind.NPS, score__lte=6)).count()
    if unhappy:
        signals.append({"key": "low_satisfaction", "points": 20, "detail": str(unhappy)})
    return signals


def _save_risk(lookup, defaults, now):
    score = min(100, sum(item["points"] for item in defaults["signals"]))
    if score == 0:
        ChurnRisk.objects.filter(**lookup).delete()
        return None
    previous = ChurnRisk.objects.filter(**lookup).values_list("level", flat=True).first()
    risk, _ = ChurnRisk.objects.update_or_create(**lookup, defaults={**defaults, "score": score, "level": _level(score), "computed_at": now})
    if risk.level == ChurnRisk.Level.HIGH and previous != ChurnRisk.Level.HIGH:
        publish("customer.churn_risk_high", source="support", product=risk.product, instance=risk, payload={"customer": risk.customer, "score": score})
    return risk


def compute_churn_risk(now=None):
    """Score every live product account and every client with an active relationship. Returns how many carry risk."""
    now = now or timezone.now()
    since = now - timedelta(days=RISK_WINDOW_DAYS)
    kept = set()
    accounts = ExternalAccount.objects.filter(erased=False, deleted_at=None).exclude(current_subscription_status__in=["canceled", "expired"]).select_related("source__product", "client")
    for account in accounts:
        signals = _customer_signals(
            tickets=Ticket.objects.filter(account=account, created_at__gte=since),
            responses=SatisfactionResponse.objects.filter(account=account, responded_at__gte=since),
        )
        if account.current_subscription_status == "past_due":
            signals.append({"key": "past_due", "points": 30, "detail": ""})
        if account.status != "active":
            signals.append({"key": "account_not_active", "points": 20, "detail": account.status})
        scheduled = CommercialEvent.objects.filter(source=account.source, account_id=account.external_id, type="subscription.cancellation_scheduled", occurred_at__gte=since).order_by("-occurred_at").first()
        if scheduled and not CommercialEvent.objects.filter(source=account.source, account_id=account.external_id, type="subscription.reactivated", occurred_at__gt=scheduled.occurred_at).exists():
            signals.append({"key": "cancellation_scheduled", "points": 40, "detail": scheduled.occurred_at.date().isoformat()})
        name = account.client.name if account.client_id else f"{account.source.name} {account.external_id}"
        risk = _save_risk({"account": account}, {"client": account.client, "product": account.source.product, "customer": name[:160], "signals": signals}, now)
        if risk:
            kept.add(risk.pk)
    clients = Client.objects.filter(pk__in=CommercialRelationship.objects.values("client")).exclude(pk__in=ExternalAccount.objects.exclude(client=None).values("client"))
    for client in clients:
        signals = _customer_signals(
            tickets=Ticket.objects.filter(client=client, created_at__gte=since),
            responses=SatisfactionResponse.objects.filter(client=client, responded_at__gte=since),
        )
        soon = now.date() + timedelta(days=60)
        for contract in Contract.objects.filter(client=client, status=Contract.Status.ACTIVE, auto_renew=False, renewal_date__lte=soon):
            if not contract.follow_on_opportunities.filter(kind=Opportunity.Kind.RENEWAL).exclude(stage=Opportunity.Stage.LOST).exists():
                signals.append({"key": "renewal_without_opportunity", "points": 20, "detail": contract.title[:120]})
        product = CommercialRelationship.objects.filter(client=client).exclude(product=None).values_list("product", flat=True).first()
        risk = _save_risk({"account": None, "client": client}, {"product_id": product, "customer": client.name, "signals": signals}, now)
        if risk:
            kept.add(risk.pk)
    ChurnRisk.objects.exclude(pk__in=kept).delete()
    return len(kept)


def _customer_of(account, source):
    if account is not None and account.client_id:
        return account.client.name
    return f"{source.name} {account.external_id if account else ''}".strip()


def open_cancellations(now=None):
    """Turn each cancellation the products reported into the cancellation process, and close the ones the customer reversed."""
    now = now or timezone.now()
    opened = []
    for event in CommercialEvent.objects.filter(type__in=CANCEL_EVENTS, cancellation=None).select_related("source__product").order_by("sequence"):
        account = ExternalAccount.objects.filter(source=event.source, external_id=event.account_id).select_related("client").first()
        existing = Cancellation.objects.filter(account=account, event__isnull=False).exclude(status__in=Cancellation.CLOSED).first() if account else None
        if existing is not None:
            if event.type == "subscription.canceled" and existing.scheduled:
                existing.scheduled = False
                existing.save(update_fields=["scheduled"])
            continue
        with transaction.atomic():
            cancellation = Cancellation.objects.create(
                event=event, account=account, client=account.client if account else None, product=event.source.product,
                customer=_customer_of(account, event.source)[:160], scheduled=event.type == "subscription.cancellation_scheduled", reported_at=event.occurred_at,
            )
            if cancellation.client_id:
                record(owner_user(), ChangeRecord.Action.UPDATE, "clients", instance=cancellation.client, product_id=cancellation.product_id, note=f"Cancellation reported by {event.source.name}")
            cancellation.crm_updated_at = now
            cancellation.save(update_fields=["crm_updated_at"])
            owner = owner_user()
            engine.spawn(
                title=f"Cancellation analysis: {cancellation.customer}"[:200], department=Department.CUSTOMER_SUCCESS, product=cancellation.product,
                action="agents.cancellation_analysis", params={"cancellation": cancellation.pk}, created_by=owner, max_attempts=2,
            )
            publish("customer.cancellation_reported", source="support", product=cancellation.product, instance=cancellation, payload={"customer": cancellation.customer, "scheduled": cancellation.scheduled})
        opened.append(cancellation)
    for cancellation in Cancellation.objects.exclude(status__in=Cancellation.CLOSED).exclude(account=None).select_related("account__source"):
        account = cancellation.account
        if CommercialEvent.objects.filter(source=account.source, account_id=account.external_id, type="subscription.reactivated", occurred_at__gt=cancellation.reported_at).exists():
            close_cancellation(cancellation, Cancellation.Status.RECOVERED, "The customer reactivated the subscription.")
    return opened


def start_recovery(cancellation, user):
    """Open the recovery opportunity the commercial agent writes a proposal for."""
    if cancellation.status in Cancellation.CLOSED:
        raise TaskStateError("This cancellation is already closed.")
    if cancellation.opportunity_id:
        return cancellation.opportunity
    if cancellation.product_id is None:
        raise TaskStateError("Link the cancellation to a product first.")
    owner = user if getattr(user, "is_authenticated", False) else owner_user()
    cancellation.opportunity = Opportunity.objects.create(
        party_name=cancellation.customer, client=cancellation.client, product=cancellation.product, stage=Opportunity.Stage.CONVERSATION,
        kind=Opportunity.Kind.RECOVERY, owner=owner, next_action=f"Recover {cancellation.customer} after the cancellation"[:500],
        follow_up_date=timezone.localdate(),
    )
    cancellation.status = Cancellation.Status.RECOVERY
    cancellation.save(update_fields=["opportunity", "status"])
    return cancellation.opportunity


def close_cancellation(cancellation, outcome, note=""):
    if cancellation.status in Cancellation.CLOSED:
        raise TaskStateError("This cancellation is already closed.")
    if outcome not in Cancellation.CLOSED:
        raise TaskStateError("A cancellation closes as recovered or lost.")
    cancellation.status, cancellation.result_note, cancellation.closed_at = outcome, note, timezone.now()
    cancellation.save(update_fields=["status", "result_note", "closed_at"])
    if cancellation.opportunity_id and cancellation.opportunity.is_open:
        cancellation.opportunity.stage = Opportunity.Stage.WON if outcome == Cancellation.Status.RECOVERED else Opportunity.Stage.LOST
        cancellation.opportunity.save(update_fields=["stage", "updated_at"])
    if outcome == Cancellation.Status.RECOVERED:
        publish("customer.recovered", source="support", product=cancellation.product, instance=cancellation, payload={"customer": cancellation.customer})
    return cancellation

"""Proposal and contract lifecycle. Every refusal is a `TaskStateError` with a sentence for people
(catalogued in `api/errors.PUBLIC_MESSAGES`)."""

from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone

from governance.roles import GROUP_OF_ROLE, OSRole
from os_ui.models import Opportunity
from work import engine
from work.engine import TaskStateError
from work.events import publish
from work.models import Department, Priority, Task

from commercial.models import Contract, Proposal, ProposalVersion


class _Blank(dict):
    def __missing__(self, key):
        return "{" + key + "}"


def render_template(template, opportunity, amount=None, currency=""):
    """Fill a template's placeholders; unknown placeholders stay as written."""
    owner = opportunity.owner.get_full_name() or opportunity.owner.get_username() if opportunity.owner else ""
    values = _Blank(
        client=opportunity.client.name if opportunity.client else opportunity.party_name,
        offer=str(opportunity.interest or ""),
        amount="" if amount is None else f"{amount:,.2f}",
        currency=currency,
        owner=owner,
    )
    return template.body.format_map(values)


@transaction.atomic
def create_proposal(opportunity, user, *, title, body, amount=None, currency="", template=None, valid_until=None, drafted_by_agent=False):
    proposal = Proposal.objects.create(
        opportunity=opportunity, template=template, title=title, valid_until=valid_until, created_by=user, drafted_by_agent=drafted_by_agent
    )
    ProposalVersion.objects.create(proposal=proposal, number=1, body=body, amount=amount, currency=currency.upper(), created_by=user, notes="First version")
    return proposal


EDITABLE = {Proposal.Status.DRAFT, Proposal.Status.PENDING, Proposal.Status.APPROVED}


@transaction.atomic
def revise(proposal, user, *, body, amount=None, currency="", notes=""):
    """A new version. An approval belongs to the version it approved, so a revision needs a new one."""
    proposal = Proposal.objects.select_for_update().get(pk=proposal.pk)
    if proposal.status not in EDITABLE:
        raise TaskStateError("A proposal that was sent or decided cannot be revised; create a new one.")
    number = (proposal.versions.order_by("-number").values_list("number", flat=True).first() or 0) + 1
    version = ProposalVersion.objects.create(proposal=proposal, number=number, body=body, amount=amount, currency=currency.upper(), notes=notes[:300], created_by=user)
    proposal.status, proposal.approved_by, proposal.approved_at = Proposal.Status.DRAFT, None, None
    proposal.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])
    return version


def submit(proposal, user):
    if proposal.status != Proposal.Status.DRAFT:
        raise TaskStateError("Only a draft proposal can be submitted for approval.")
    proposal.status = Proposal.Status.PENDING
    proposal.save(update_fields=["status", "updated_at"])
    publish("proposal.submitted", source="commercial", actor=user, instance=proposal, object_type="proposals", payload={"opportunity": proposal.opportunity_id})


def approve(proposal, user):
    if proposal.status != Proposal.Status.PENDING:
        raise TaskStateError("Only a proposal waiting for approval can be approved.")
    proposal.status, proposal.approved_by, proposal.approved_at = Proposal.Status.APPROVED, user, timezone.now()
    proposal.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])
    publish("proposal.approved", source="commercial", actor=user, instance=proposal, object_type="proposals")


def return_to_draft(proposal):
    if proposal.status not in {Proposal.Status.PENDING, Proposal.Status.APPROVED}:
        raise TaskStateError("Only a proposal waiting for approval or approved can go back to draft.")
    proposal.status, proposal.approved_by, proposal.approved_at = Proposal.Status.DRAFT, None, None
    proposal.save(update_fields=["status", "approved_by", "approved_at", "updated_at"])


@transaction.atomic
def mark_sent(proposal):
    """Lúmina OS does not email clients: the person sends the approved version and records it here."""
    if proposal.status != Proposal.Status.APPROVED:
        raise TaskStateError("Only an approved proposal can be sent.")
    proposal.status, proposal.sent_at = Proposal.Status.SENT, timezone.now()
    proposal.save(update_fields=["status", "sent_at", "updated_at"])
    opportunity = proposal.opportunity
    if opportunity.is_open and opportunity.stage != Opportunity.Stage.PROPOSAL:
        opportunity.stage = Opportunity.Stage.PROPOSAL
        opportunity.save(update_fields=["stage", "updated_at"])


def decide(proposal, user, outcome):
    if proposal.status != Proposal.Status.SENT:
        raise TaskStateError("Only a sent proposal can be accepted or rejected.")
    proposal.status, proposal.decided_at = outcome, timezone.now()
    proposal.save(update_fields=["status", "decided_at", "updated_at"])
    if outcome == Proposal.Status.ACCEPTED:
        publish("proposal.accepted", source="commercial", actor=user, instance=proposal, object_type="proposals")


def withdraw(proposal):
    if proposal.status in {Proposal.Status.ACCEPTED, Proposal.Status.REJECTED, Proposal.Status.WITHDRAWN}:
        raise TaskStateError("This proposal is already closed.")
    proposal.status = Proposal.Status.WITHDRAWN
    proposal.save(update_fields=["status", "updated_at"])


def owner_user():
    """Whoever holds the owner role, for reminders that have no salesperson."""
    return get_user_model().objects.filter(groups__name=GROUP_OF_ROLE[OSRole.OWNER], is_active=True).order_by("pk").first() or get_user_model().objects.filter(is_superuser=True, is_active=True).order_by("pk").first()


def start_renewal(contract, user):
    """Open the renewal opportunity of a contract, once per renewal date."""
    if contract.status != Contract.Status.ACTIVE or contract.renewal_date is None:
        raise TaskStateError("Only an active contract with a renewal date can be renewed.")
    existing = contract.follow_on_opportunities.filter(kind=Opportunity.Kind.RENEWAL, created_at__date__gte=contract.renewal_date - timedelta(days=contract.notice_days + 30)).first()
    if existing:
        return existing, False
    opportunity = Opportunity.objects.create(
        party_name=contract.client.name,
        client=contract.client,
        product=contract.product,
        service=contract.service if contract.product is None else None,
        stage=Opportunity.Stage.CONVERSATION,
        kind=Opportunity.Kind.RENEWAL,
        contract=contract,
        amount=contract.value,
        currency=contract.currency,
        owner=user if getattr(user, "is_authenticated", False) else owner_user(),
        expected_close_date=contract.renewal_date,
        next_action=f"Renew {contract.title}",
        follow_up_date=timezone.localdate(),
    )
    return opportunity, True


def renewal_reminders(today=None):
    """Daily: every active contract inside its notice window gets one owner task and one event per renewal date."""
    today = today or timezone.localdate()
    created = []
    owner = owner_user()
    for contract in Contract.objects.filter(status=Contract.Status.ACTIVE, renewal_date__isnull=False).select_related("client", "product"):
        if not contract.renewal_due(today):
            continue
        ref = f"contract-renewal:{contract.pk}:{contract.renewal_date.isoformat()}"
        if Task.objects.filter(external_ref=ref).exists():
            continue
        task = engine.spawn(
            title=f"Renewal: {contract.title} ({contract.client.name}) on {contract.renewal_date.isoformat()}",
            description=f"{'Renews automatically' if contract.auto_renew else 'Needs a renewal'}; value {contract.value} {contract.currency} per {contract.get_billing_display().lower()} period.",
            department=Department.COMMERCIAL,
            product=contract.product,
            assignee=owner,
            priority=Priority.HIGH,
            due_date=contract.renewal_date,
            external_ref=ref,
        )
        publish("contract.renewal_due", source="commercial", instance=contract, object_type="contracts", product=contract.product, payload={"renewal_date": contract.renewal_date.isoformat(), "task": task.pk})
        created.append(task)
    return created

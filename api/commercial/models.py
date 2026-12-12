from datetime import timedelta

from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone


class Billing(models.TextChoices):
    ONE_OFF = "one_off", "One-off"
    MONTHLY = "monthly", "Monthly"
    QUARTERLY = "quarterly", "Quarterly"
    ANNUAL = "annual", "Annual"


class ProposalTemplate(models.Model):
    """Reusable proposal text. Placeholders: {client}, {offer}, {amount}, {currency}, {owner}."""

    name = models.CharField(max_length=120, unique=True)
    body = models.TextField()
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class Proposal(models.Model):
    """A quote for an opportunity. Every edit is a new version; nothing is sent before the owner approves it."""

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PENDING = "pending", "Waiting for approval"
        APPROVED = "approved", "Approved"
        SENT = "sent", "Sent"
        ACCEPTED = "accepted", "Accepted"
        REJECTED = "rejected", "Rejected"
        WITHDRAWN = "withdrawn", "Withdrawn"

    opportunity = models.ForeignKey("os_ui.Opportunity", on_delete=models.CASCADE, related_name="proposals")
    template = models.ForeignKey(ProposalTemplate, on_delete=models.SET_NULL, null=True, blank=True, related_name="proposals")
    title = models.CharField(max_length=200)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT, db_index=True)
    valid_until = models.DateField(null=True, blank=True)
    drafted_by_agent = models.BooleanField(default=False)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    approved_at = models.DateTimeField(null=True, blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    decided_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-updated_at"]

    @property
    def current(self):
        return self.versions.order_by("-number").first()

    def __str__(self):
        return self.title


class ProposalVersion(models.Model):
    proposal = models.ForeignKey(Proposal, on_delete=models.CASCADE, related_name="versions")
    number = models.PositiveIntegerField()
    body = models.TextField()
    amount = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    currency = models.CharField(max_length=3, blank=True)
    notes = models.CharField(max_length=300, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["proposal", "-number"]
        constraints = [models.UniqueConstraint(fields=["proposal", "number"], name="unique_proposal_version")]

    def __str__(self):
        return f"{self.proposal} v{self.number}"


class Contract(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        ACTIVE = "active", "Active"
        ENDED = "ended", "Ended"
        CANCELLED = "cancelled", "Cancelled"

    client = models.ForeignKey("os_ui.Client", on_delete=models.PROTECT, related_name="contracts")
    opportunity = models.ForeignKey("os_ui.Opportunity", on_delete=models.SET_NULL, null=True, blank=True, related_name="contracts")
    proposal = models.ForeignKey(Proposal, on_delete=models.SET_NULL, null=True, blank=True, related_name="contracts")
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="contracts")
    service = models.ForeignKey("os_ui.Service", on_delete=models.SET_NULL, null=True, blank=True, related_name="contracts")
    title = models.CharField(max_length=200)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT, db_index=True)
    start_date = models.DateField()
    end_date = models.DateField(null=True, blank=True)
    renewal_date = models.DateField(null=True, blank=True)
    auto_renew = models.BooleanField(default=False)
    notice_days = models.PositiveSmallIntegerField(default=30, help_text="Days before the renewal date to start the renewal.")
    value = models.DecimalField(max_digits=14, decimal_places=2, help_text="Value per billing period.")
    currency = models.CharField(max_length=3)
    billing = models.CharField(max_length=10, choices=Billing.choices, default=Billing.ONE_OFF)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["renewal_date", "-start_date"]
        constraints = [models.CheckConstraint(condition=Q(end_date__isnull=True) | Q(end_date__gte=models.F("start_date")), name="contract_ends_after_start")]

    def renewal_due(self, today=None):
        today = today or timezone.localdate()
        return (
            self.status == self.Status.ACTIVE
            and self.renewal_date is not None
            and today >= self.renewal_date - timedelta(days=self.notice_days)
        )

    def __str__(self):
        return self.title


class Demo(models.Model):
    class Outcome(models.TextChoices):
        SCHEDULED = "scheduled", "Scheduled"
        DONE = "done", "Done"
        NO_SHOW = "no_show", "No show"
        CANCELLED = "cancelled", "Cancelled"

    opportunity = models.ForeignKey("os_ui.Opportunity", on_delete=models.CASCADE, related_name="demos")
    scheduled_at = models.DateTimeField()
    attendees = models.CharField(max_length=300, blank=True)
    outcome = models.CharField(max_length=10, choices=Outcome.choices, default=Outcome.SCHEDULED)
    notes = models.TextField(blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-scheduled_at"]

    def __str__(self):
        return f"Demo for {self.opportunity}"


class LeadOutreach(models.Model):
    """The sales agent's work on an inbound lead: its qualification and where the email sequence stands."""

    lead = models.OneToOneField("os_ui.Lead", on_delete=models.CASCADE, related_name="outreach")
    score = models.PositiveSmallIntegerField(default=0, help_text="0 to 100: how well the lead fits the product.")
    fit = models.BooleanField(default=False)
    summary = models.TextField(blank=True, help_text="Why the agent scored it so, for the owner.")
    recommended_plan = models.CharField(max_length=120, blank=True)
    language = models.CharField(max_length=5, default="es")
    emails_sent = models.PositiveSmallIntegerField(default=0)
    next_email_at = models.DateTimeField(null=True, blank=True, db_index=True)
    stopped_at = models.DateTimeField(null=True, blank=True)
    stop_reason = models.CharField(max_length=40, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Outreach to lead {self.lead_id}"


class LeadEmail(models.Model):
    """One email of the sequence: sent by the agent, or kept as a draft when it may not send on its own."""

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        SENT = "sent", "Sent"
        FAILED = "failed", "Failed"

    lead = models.ForeignKey("os_ui.Lead", on_delete=models.CASCADE, related_name="emails")
    step = models.PositiveSmallIntegerField(help_text="1 is the first email, then each follow-up.")
    subject = models.CharField(max_length=200)
    body = models.TextField()
    status = models.CharField(max_length=10, choices=Status.choices)
    error = models.CharField(max_length=300, blank=True)
    run = models.ForeignKey("work.Run", on_delete=models.SET_NULL, null=True, blank=True, related_name="lead_emails")
    sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["lead", "step"]

    def __str__(self):
        return f"Email {self.step} to lead {self.lead_id}"


class WhatsAppContact(models.Model):
    """A person who wrote to the sales WhatsApp number, and who answers them: the agent or a person."""

    wa_id = models.CharField(max_length=64, unique=True, help_text="Where to write them: their number in E.164, or the business-scoped user ID when WhatsApp hides it.")
    profile_name = models.CharField(max_length=200, blank=True)
    name = models.CharField(max_length=200, blank=True)
    company = models.CharField(max_length=200, blank=True)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="whatsapp_contacts")
    notes = models.TextField(blank=True, help_text="What the agent learned: needs, size, next step.")
    lead = models.ForeignKey("os_ui.Lead", on_delete=models.SET_NULL, null=True, blank=True, related_name="whatsapp_contacts")
    human_takeover = models.BooleanField(default=False, help_text="A person answers; the agent stays silent.")
    opted_out_at = models.DateTimeField(null=True, blank=True)
    last_inbound_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-last_inbound_at"]

    def __str__(self):
        return self.name or self.profile_name or self.wa_id


class WhatsAppMessage(models.Model):
    class Direction(models.TextChoices):
        INBOUND = "inbound", "From the contact"
        OUTBOUND = "outbound", "To the contact"

    class Status(models.TextChoices):
        RECEIVED = "received", "Received"
        SENT = "sent", "Sent"
        DELIVERED = "delivered", "Delivered"
        READ = "read", "Read"
        FAILED = "failed", "Failed"

    contact = models.ForeignKey(WhatsAppContact, on_delete=models.CASCADE, related_name="messages")
    direction = models.CharField(max_length=8, choices=Direction.choices)
    wa_message_id = models.CharField(max_length=128, unique=True, null=True, blank=True)
    text = models.TextField()
    status = models.CharField(max_length=10, choices=Status.choices)
    error = models.CharField(max_length=300, blank=True)
    answered = models.BooleanField(default=False, help_text="For inbound messages: the agent or a person replied after it.")
    sent_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    run = models.ForeignKey("work.Run", on_delete=models.SET_NULL, null=True, blank=True, related_name="whatsapp_messages")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["contact", "created_at", "pk"]

    def __str__(self):
        return f"{self.direction} {self.contact_id}"

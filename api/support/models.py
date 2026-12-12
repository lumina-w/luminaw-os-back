from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Q


def default_targets():
    """Hours to the first answer and to the resolution, per priority."""
    return {"critical": [1, 8], "high": [4, 24], "medium": [8, 72], "low": [24, 120]}


class SupportPolicy(models.Model):
    """Service levels of support. One row, created on first use."""

    targets = models.JSONField(default=default_targets, help_text="{priority: [first_response_hours, resolution_hours]}")
    survey_after_resolution = models.BooleanField(default=True, help_text="Ask the requester for a satisfaction score when a ticket is resolved.")
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def current(cls):
        return cls.objects.order_by("pk").first() or cls.objects.create()

    def hours(self, priority):
        first, resolution = (self.targets or default_targets()).get(priority, default_targets()[priority])
        return int(first), int(resolution)


class Ticket(models.Model):
    """A customer request. Bugs and incidents link to the engineering task or incident that handles them."""

    class Channel(models.TextChoices):
        EMAIL = "email", "Email"
        WEB = "web", "Web form"
        IN_APP = "in_app", "In the product"
        WHATSAPP = "whatsapp", "WhatsApp"
        PHONE = "phone", "Phone"
        OTHER = "other", "Other"

    class Category(models.TextChoices):
        QUESTION = "question", "Question"
        BUG = "bug", "Bug"
        INCIDENT = "incident", "Service incident"
        BILLING = "billing", "Billing"
        ACCOUNT = "account", "Account and access"
        FEATURE = "feature", "Feature request"
        CANCELLATION = "cancellation", "Cancellation"
        OTHER = "other", "Other"

    class Priority(models.TextChoices):
        LOW = "low", "Low"
        MEDIUM = "medium", "Medium"
        HIGH = "high", "High"
        CRITICAL = "critical", "Critical"

    class Status(models.TextChoices):
        NEW = "new", "New"
        OPEN = "open", "Open"
        WAITING = "waiting", "Waiting for the customer"
        RESOLVED = "resolved", "Resolved"
        CLOSED = "closed", "Closed"

    OPEN_STATUSES = (Status.NEW, Status.OPEN, Status.WAITING)

    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="tickets")
    client = models.ForeignKey("os_ui.Client", on_delete=models.SET_NULL, null=True, blank=True, related_name="tickets")
    account = models.ForeignKey("integrations.ExternalAccount", on_delete=models.SET_NULL, null=True, blank=True, related_name="tickets")
    requester_name = models.CharField(max_length=160)
    requester_email = models.EmailField(blank=True)
    subject = models.CharField(max_length=200)
    body = models.TextField()
    channel = models.CharField(max_length=10, choices=Channel.choices, default=Channel.EMAIL)
    category = models.CharField(max_length=12, choices=Category.choices, default=Category.QUESTION)
    priority = models.CharField(max_length=8, choices=Priority.choices, default=Priority.MEDIUM)
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.NEW, db_index=True)
    assignee = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="support_tickets")
    first_response_due = models.DateTimeField(null=True, blank=True)
    resolution_due = models.DateTimeField(null=True, blank=True)
    first_responded_at = models.DateTimeField(null=True, blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    breached = models.BooleanField(default=False, help_text="A service level was missed.")
    breach_task = models.ForeignKey("work.Task", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    engineering_task = models.ForeignKey("work.Task", on_delete=models.SET_NULL, null=True, blank=True, related_name="support_tickets")
    incident = models.ForeignKey("infra.Incident", on_delete=models.SET_NULL, null=True, blank=True, related_name="support_tickets")
    triage_summary = models.TextField(blank=True)
    suggested_reply = models.TextField(blank=True)
    triaged_by_agent = models.BooleanField(default=False)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.subject


class TicketMessage(models.Model):
    """One message of a ticket: from the customer, an answer to the customer, or an internal note."""

    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name="messages")
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    from_customer = models.BooleanField(default=False)
    internal = models.BooleanField(default=False)
    body = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at"]


class Onboarding(models.Model):
    """Bringing a new customer to first value, step by step."""

    class Status(models.TextChoices):
        ACTIVE = "active", "In progress"
        DONE = "done", "Done"
        STALLED = "stalled", "Stalled"

    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="onboardings")
    client = models.ForeignKey("os_ui.Client", on_delete=models.SET_NULL, null=True, blank=True, related_name="onboardings")
    account = models.ForeignKey("integrations.ExternalAccount", on_delete=models.SET_NULL, null=True, blank=True, related_name="onboardings")
    customer = models.CharField(max_length=160, help_text="Who is onboarded, as the team calls them.")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.ACTIVE)
    started_on = models.DateField()
    target_on = models.DateField(null=True, blank=True)
    completed_on = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["status", "target_on", "-created_at"]

    def __str__(self):
        return self.customer


class OnboardingStep(models.Model):
    onboarding = models.ForeignKey(Onboarding, on_delete=models.CASCADE, related_name="steps")
    position = models.PositiveSmallIntegerField()
    title = models.CharField(max_length=300)
    due_on = models.DateField(null=True, blank=True)
    done_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["onboarding", "position"]
        constraints = [models.UniqueConstraint(fields=["onboarding", "position"], name="onboarding_step_unique")]


class SatisfactionResponse(models.Model):
    """A satisfaction answer: CSAT from 1 to 5 after a ticket, or NPS from 0 to 10."""

    class Kind(models.TextChoices):
        CSAT = "csat", "CSAT (1 to 5)"
        NPS = "nps", "NPS (0 to 10)"

    kind = models.CharField(max_length=4, choices=Kind.choices)
    score = models.PositiveSmallIntegerField(validators=[MinValueValidator(0), MaxValueValidator(10)])
    comment = models.TextField(blank=True)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="satisfaction")
    client = models.ForeignKey("os_ui.Client", on_delete=models.SET_NULL, null=True, blank=True, related_name="satisfaction")
    account = models.ForeignKey("integrations.ExternalAccount", on_delete=models.SET_NULL, null=True, blank=True, related_name="satisfaction")
    ticket = models.ForeignKey(Ticket, on_delete=models.SET_NULL, null=True, blank=True, related_name="satisfaction")
    responded_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-responded_at"]
        constraints = [models.CheckConstraint(condition=~Q(kind="csat") | Q(score__gte=1, score__lte=5), name="satisfaction_csat_range")]


class ChurnRisk(models.Model):
    """How likely a customer is to leave, from their signals; the customer success agent explains it."""

    class Level(models.TextChoices):
        LOW = "low", "Low"
        MEDIUM = "medium", "Medium"
        HIGH = "high", "High"

    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="churn_risks")
    client = models.ForeignKey("os_ui.Client", on_delete=models.CASCADE, null=True, blank=True, related_name="churn_risks")
    account = models.ForeignKey("integrations.ExternalAccount", on_delete=models.CASCADE, null=True, blank=True, related_name="churn_risks")
    customer = models.CharField(max_length=160)
    score = models.PositiveSmallIntegerField()
    level = models.CharField(max_length=6, choices=Level.choices)
    signals = models.JSONField(default=list, help_text="[{key, points, detail}]")
    analysis = models.TextField(blank=True)
    actions = models.JSONField(default=list, blank=True, help_text="Recommended actions from the agent.")
    analyzed_at = models.DateTimeField(null=True, blank=True)
    computed_at = models.DateTimeField()

    class Meta:
        ordering = ["-score"]
        constraints = [
            models.UniqueConstraint(fields=["account"], condition=Q(account__isnull=False), name="churn_risk_unique_account"),
            models.UniqueConstraint(fields=["client"], condition=Q(account__isnull=True, client__isnull=False), name="churn_risk_unique_client"),
        ]

    def __str__(self):
        return f"{self.customer} {self.score}"


class HelpArticle(models.Model):
    """Customer documentation of a product. Published articles of public products are served by the public API."""

    product = models.ForeignKey("os_ui.Product", on_delete=models.CASCADE, null=True, blank=True, related_name="help_articles")
    slug = models.SlugField(max_length=120)
    language = models.CharField(max_length=2, default="es", choices=[("es", "Spanish"), ("en", "English")])
    title = models.CharField(max_length=200)
    summary = models.CharField(max_length=300, blank=True)
    body = models.TextField()
    published = models.BooleanField(default=False)
    position = models.PositiveSmallIntegerField(default=100)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["product__name", "position", "title"]
        constraints = [models.UniqueConstraint(fields=["product", "slug", "language"], name="help_article_unique")]

    def __str__(self):
        return self.title


class Cancellation(models.Model):
    """The cancellation process: reported by the product, CRM updated, analyzed by customer success, a
    recovery proposal drafted by the commercial agent and approved by the owner, then the result."""

    class Status(models.TextChoices):
        REPORTED = "reported", "Reported"
        ANALYZED = "analyzed", "Analyzed"
        RECOVERY = "recovery", "Recovery in progress"
        RECOVERED = "recovered", "Recovered"
        LOST = "lost", "Lost"

    CLOSED = (Status.RECOVERED, Status.LOST)

    event = models.OneToOneField("integrations.CommercialEvent", on_delete=models.SET_NULL, null=True, blank=True, related_name="cancellation")
    account = models.ForeignKey("integrations.ExternalAccount", on_delete=models.SET_NULL, null=True, blank=True, related_name="cancellations")
    client = models.ForeignKey("os_ui.Client", on_delete=models.SET_NULL, null=True, blank=True, related_name="cancellations")
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="cancellations")
    customer = models.CharField(max_length=160)
    scheduled = models.BooleanField(default=False, help_text="The subscription ends at the period end rather than now.")
    reported_at = models.DateTimeField()
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.REPORTED, db_index=True)
    crm_updated_at = models.DateTimeField(null=True, blank=True)
    reason = models.TextField(blank=True, help_text="Why the customer left, as the customer or the team said it.")
    analysis = models.TextField(blank=True)
    recoverable = models.BooleanField(null=True, blank=True)
    recovery_offer = models.TextField(blank=True)
    opportunity = models.ForeignKey("os_ui.Opportunity", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    proposal = models.ForeignKey("commercial.Proposal", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    result_note = models.TextField(blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-reported_at"]

    def __str__(self):
        return self.customer

    @property
    def current_proposal(self):
        """The linked proposal, or the latest one written for the recovery opportunity."""
        if self.proposal_id:
            return self.proposal
        if self.opportunity_id:
            return self.opportunity.proposals.order_by("-created_at").first()
        return None

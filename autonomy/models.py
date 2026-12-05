from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import Q


class RunReview(models.Model):
    """A person's verdict on one agent run: how good it was and whether they had to correct it."""

    class Outcome(models.TextChoices):
        ACCEPTED = "accepted", "Accepted as it was"
        CORRECTED = "corrected", "Accepted after corrections"
        REJECTED = "rejected", "Rejected"

    run = models.OneToOneField("work.Run", on_delete=models.CASCADE, related_name="review")
    score = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    outcome = models.CharField(max_length=10, choices=Outcome.choices)
    note = models.TextField(blank=True)
    reviewer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class AgentEvaluation(models.Model):
    """The monthly scorecard of one agent, kept so its history can be compared."""

    agent = models.ForeignKey("governance.Agent", on_delete=models.CASCADE, related_name="evaluations")
    period = models.DateField(help_text="First day of the month.")
    figures = models.JSONField(default=dict)
    computed_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-period", "agent__name"]
        constraints = [models.UniqueConstraint(fields=["agent", "period"], name="agent_evaluation_unique")]


class Promotion(models.Model):
    """A change of an agent's autonomy level. Raising it is the owner's decision, with limits; the guard lowers it."""

    class Status(models.TextChoices):
        REQUESTED = "requested", "Requested"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        REVERTED = "reverted", "Reverted"

    agent = models.ForeignKey("governance.Agent", on_delete=models.CASCADE, related_name="promotions")
    from_level = models.PositiveSmallIntegerField()
    to_level = models.PositiveSmallIntegerField()
    status = models.CharField(max_length=9, choices=Status.choices, default=Status.REQUESTED, db_index=True)
    justification = models.TextField()
    evidence = models.JSONField(default=dict, blank=True, help_text="The scorecard and eligibility when it was requested.")
    budget_per_run_usd = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    budget_per_month_usd = models.DecimalField(max_digits=10, decimal_places=2)
    daily_run_limit = models.PositiveIntegerField()
    expires_on = models.DateField(null=True, blank=True, help_text="The level goes back when this date passes; empty keeps it.")
    override_reason = models.TextField(blank=True, help_text="Why it was approved although the agent was not eligible.")
    decision_note = models.TextField(blank=True)
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    decided_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    decided_at = models.DateTimeField(null=True, blank=True)
    reverted_at = models.DateTimeField(null=True, blank=True)
    revert_reason = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["agent"], condition=Q(status="requested"), name="promotion_one_open_request")]

    def __str__(self):
        return f"{self.agent} {self.from_level} to {self.to_level}"


class ModelRoute(models.Model):
    """The Claude model one action runs on, overriding the agent's model, to spend less where quality allows."""

    action = models.CharField(max_length=60, unique=True)
    model = models.CharField(max_length=60)
    enabled = models.BooleanField(default=True)
    note = models.CharField(max_length=300, blank=True)
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["action"]

    def __str__(self):
        return f"{self.action} -> {self.model}"


class WorkflowRun(models.Model):
    """One run of a cross-department workflow: an objective whose plan comes from a template, not from Claude."""

    template = models.CharField(max_length=40)
    objective = models.OneToOneField("work.Objective", on_delete=models.CASCADE, related_name="workflow")
    inputs = models.JSONField(default=dict)
    started_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

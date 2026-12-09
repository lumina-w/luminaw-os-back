from django.conf import settings
from django.db import models
from django.db.models import Q


class ClientProject(models.Model):
    class Status(models.TextChoices):
        PLANNING = "planning", "Planning"
        ACTIVE = "active", "Active"
        ON_HOLD = "on_hold", "On hold"
        DONE = "done", "Done"
        CANCELLED = "cancelled", "Cancelled"

    name = models.CharField(max_length=160)
    client = models.ForeignKey("os_ui.Client", on_delete=models.PROTECT, related_name="projects")
    opportunity = models.OneToOneField("os_ui.Opportunity", on_delete=models.SET_NULL, null=True, blank=True, related_name="project")
    contract = models.ForeignKey("commercial.Contract", on_delete=models.SET_NULL, null=True, blank=True, related_name="projects")
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="client_projects")
    service = models.ForeignKey("os_ui.Service", on_delete=models.SET_NULL, null=True, blank=True, related_name="client_projects")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PLANNING, db_index=True)
    description = models.TextField(blank=True)
    requirements = models.TextField(blank=True, help_text="What the client needs, as agreed. The product agent writes stories from it.")
    start_date = models.DateField(null=True, blank=True)
    target_date = models.DateField(null=True, blank=True)
    sprint_length_days = models.PositiveSmallIntegerField(default=14)
    budget = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    currency = models.CharField(max_length=3, blank=True)
    estimated_hours = models.DecimalField(max_digits=8, decimal_places=1, null=True, blank=True)
    hourly_cost = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True, help_text="Internal cost of one hour of work, in the project currency.")
    repositories = models.ManyToManyField("hub.Repository", blank=True, related_name="client_projects")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.name


class Member(models.Model):
    """A person or an agent on the project team."""

    class Role(models.TextChoices):
        PRODUCT_OWNER = "product_owner", "Product owner"
        SCRUM_MASTER = "scrum_master", "Scrum master"
        DEVELOPER = "developer", "Developer"
        QA = "qa", "QA"
        APPSEC = "appsec", "AppSec"
        DESIGNER = "designer", "Designer"
        STAKEHOLDER = "stakeholder", "Client stakeholder"

    project = models.ForeignKey(ClientProject, on_delete=models.CASCADE, related_name="members")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="project_memberships")
    role = models.CharField(max_length=16, choices=Role.choices, default=Role.DEVELOPER)

    class Meta:
        ordering = ["project", "role"]
        constraints = [models.UniqueConstraint(fields=["project", "user", "role"], name="unique_project_member_role")]

    def __str__(self):
        return f"{self.user} ({self.get_role_display()})"


class Sprint(models.Model):
    class Status(models.TextChoices):
        PLANNED = "planned", "Planned"
        ACTIVE = "active", "Active"
        REVIEW = "review", "In review"
        CLOSED = "closed", "Closed"

    project = models.ForeignKey(ClientProject, on_delete=models.CASCADE, related_name="sprints")
    number = models.PositiveSmallIntegerField()
    goal = models.CharField(max_length=300, blank=True)
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.PLANNED)
    review_notes = models.TextField(blank=True)
    went_well = models.TextField(blank=True)
    to_improve = models.TextField(blank=True)
    action_items = models.TextField(blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["project", "number"]
        constraints = [
            models.UniqueConstraint(fields=["project", "number"], name="unique_sprint_number"),
            models.UniqueConstraint(fields=["project"], condition=Q(status="active"), name="one_active_sprint"),
            models.CheckConstraint(condition=Q(end_date__gte=models.F("start_date")), name="sprint_ends_after_start"),
        ]

    def __str__(self):
        return f"{self.project} sprint {self.number}"


class Story(models.Model):
    """A backlog item. Its work is a Phase 1 task, so a person or an agent takes it and its status is the task's."""

    project = models.ForeignKey(ClientProject, on_delete=models.CASCADE, related_name="stories")
    task = models.OneToOneField("work.Task", on_delete=models.CASCADE, related_name="story")
    sprint = models.ForeignKey(Sprint, on_delete=models.SET_NULL, null=True, blank=True, related_name="stories")
    acceptance_criteria = models.JSONField(default=list, blank=True)
    points = models.PositiveSmallIntegerField(null=True, blank=True)
    estimate_hours = models.DecimalField(max_digits=6, decimal_places=1, null=True, blank=True)
    actual_hours = models.DecimalField(max_digits=6, decimal_places=1, null=True, blank=True)
    rank = models.PositiveIntegerField(default=0)
    written_by_agent = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["project", "rank", "pk"]

    def __str__(self):
        return self.task.title


class Deliverable(models.Model):
    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        DELIVERED = "delivered", "Delivered"
        ACCEPTED = "accepted", "Accepted by the client"

    project = models.ForeignKey(ClientProject, on_delete=models.CASCADE, related_name="deliverables")
    title = models.CharField(max_length=200)
    due_date = models.DateField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    url = models.URLField(blank=True)
    delivered_at = models.DateField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["project", "due_date"]

    def __str__(self):
        return self.title


class Milestone(models.Model):
    project = models.ForeignKey(ClientProject, on_delete=models.CASCADE, related_name="milestones")
    title = models.CharField(max_length=200)
    date = models.DateField()
    reached = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["project", "date"]

    def __str__(self):
        return self.title


class SprintReport(models.Model):
    """The client-facing progress report of a sprint. It is approved before anyone sends it."""

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        APPROVED = "approved", "Approved"
        SENT = "sent", "Sent"

    sprint = models.OneToOneField(Sprint, on_delete=models.CASCADE, related_name="report")
    body = models.TextField()
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.DRAFT)
    written_by_agent = models.BooleanField(default=False)
    run = models.ForeignKey("work.Run", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    approved_at = models.DateTimeField(null=True, blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"Report of {self.sprint}"

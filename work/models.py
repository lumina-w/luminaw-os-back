from croniter import croniter
from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone


class Department(models.TextChoices):
    ENGINEERING = "engineering", "Engineering"
    PRODUCT = "product", "Product"
    DESIGN = "design", "Design"
    COMMERCIAL = "commercial", "Commercial"
    MARKETING = "marketing", "Marketing"
    FINANCE = "finance", "Finance"
    CUSTOMER_SUCCESS = "customer_success", "Customer success"
    OPERATIONS = "operations", "Operations"


class Priority(models.TextChoices):
    LOW = "low", "Low"
    MEDIUM = "medium", "Medium"
    HIGH = "high", "High"
    CRITICAL = "critical", "Critical"


class Objective(models.Model):
    """What the owner asks for, in plain language. Its tasks carry the work."""

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PROPOSED = "proposed", "Plan proposed"
        APPROVED = "approved", "Approved"
        RUNNING = "running", "Running"
        DONE = "done", "Done"
        CANCELLED = "cancelled", "Cancelled"

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT, db_index=True)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="objectives")
    plan = models.JSONField(null=True, blank=True, help_text="Tasks proposed by the orchestrator, waiting for approval.")
    plan_run = models.ForeignKey("work.Run", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    report = models.TextField(blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="created_objectives")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class TaskTemplate(models.Model):
    """The task a schedule or a trigger creates each time it fires."""

    task_title = models.CharField(max_length=200)
    task_description = models.TextField(blank=True)
    department = models.CharField(max_length=20, choices=Department.choices, default=Department.OPERATIONS)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    assignee = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    priority = models.CharField(max_length=10, choices=Priority.choices, default=Priority.MEDIUM)
    action = models.CharField(max_length=60, blank=True, help_text="Registered action the queue runs. Blank creates a task for a person.")
    params = models.JSONField(default=dict, blank=True)
    max_attempts = models.PositiveSmallIntegerField(default=3)

    class Meta:
        abstract = True

    def clean(self):
        from work.actions import validate_action

        super().clean()
        validate_action(self.action, self.params)
        if self.max_attempts < 1:
            raise ValidationError({"max_attempts": "At least one attempt."})

    def task_fields(self):
        return {
            "title": self.task_title,
            "description": self.task_description,
            "department": self.department,
            "product": self.product,
            "assignee": self.assignee,
            "priority": self.priority,
            "action": self.action,
            "params": self.params,
            "max_attempts": self.max_attempts,
        }


class Schedule(TaskTemplate):
    """Creates a task on a cron expression, evaluated in the project time zone."""

    name = models.CharField(max_length=120, unique=True)
    cron = models.CharField(max_length=100)
    enabled = models.BooleanField(default=True)
    next_run_at = models.DateTimeField(null=True, blank=True, db_index=True)
    last_run_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="created_schedules")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

    def clean(self):
        super().clean()
        if not croniter.is_valid(self.cron):
            raise ValidationError({"cron": "Not a valid cron expression."})

    def following(self, after):
        local = timezone.localtime(after)
        return croniter(self.cron, local).get_next(type(local))

    def save(self, *args, **kwargs):
        if self.enabled and self.next_run_at is None:
            self.next_run_at = self.following(timezone.now())
        if not self.enabled:
            self.next_run_at = None
        super().save(*args, **kwargs)


class Trigger(TaskTemplate):
    """Creates a task when an event with this name is published, optionally only for one product."""

    name = models.CharField(max_length=120, unique=True)
    event_name = models.CharField(max_length=60, db_index=True)
    product_filter = models.ForeignKey("os_ui.Product", on_delete=models.CASCADE, null=True, blank=True, related_name="+")
    enabled = models.BooleanField(default=True)
    last_fired_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="created_triggers")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

    def clean(self):
        from work.events import CATALOG

        super().clean()
        if self.event_name not in CATALOG:
            raise ValidationError({"event_name": "Unknown event."})


class Event(models.Model):
    """Something that happened. Stored first and dispatched to triggers by the queue (outbox)."""

    name = models.CharField(max_length=60, db_index=True)
    source = models.CharField(max_length=40)
    payload = models.JSONField(default=dict, blank=True)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="events")
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    object_type = models.CharField(max_length=40, blank=True)
    object_id = models.PositiveBigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    dispatched_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["dispatched_at", "created_at"])]

    def __str__(self):
        return self.name


class Task(models.Model):
    """Unit of work for a person, an agent or the queue. A task with an action is run by the queue."""

    class Status(models.TextChoices):
        TODO = "todo", "To do"
        IN_PROGRESS = "in_progress", "In progress"
        BLOCKED = "blocked", "Blocked"
        QUEUED = "queued", "Queued"
        RUNNING = "running", "Running"
        DONE = "done", "Done"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"

    OPEN = (Status.TODO, Status.IN_PROGRESS, Status.BLOCKED, Status.QUEUED, Status.RUNNING)
    CLOSED = (Status.DONE, Status.FAILED, Status.CANCELLED)

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    objective = models.ForeignKey(Objective, on_delete=models.CASCADE, null=True, blank=True, related_name="tasks")
    department = models.CharField(max_length=20, choices=Department.choices, default=Department.OPERATIONS)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="tasks")
    assignee = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="assigned_tasks")
    priority = models.CharField(max_length=10, choices=Priority.choices, default=Priority.MEDIUM)
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.TODO, db_index=True)
    due_date = models.DateField(null=True, blank=True)
    depends_on = models.ManyToManyField("self", symmetrical=False, blank=True, related_name="dependents")
    evidence = models.JSONField(default=list, blank=True, help_text="Links that prove the work: [{label, url}].")
    external_ref = models.CharField(max_length=160, blank=True, db_index=True, help_text="owner/repo#number of the issue it was dispatched to.")
    action = models.CharField(max_length=60, blank=True)
    params = models.JSONField(default=dict, blank=True)
    result = models.JSONField(null=True, blank=True)
    max_attempts = models.PositiveSmallIntegerField(default=3)
    attempts = models.PositiveSmallIntegerField(default=0)
    next_attempt_at = models.DateTimeField(null=True, blank=True, db_index=True)
    schedule = models.ForeignKey(Schedule, on_delete=models.SET_NULL, null=True, blank=True, related_name="tasks")
    trigger = models.ForeignKey(Trigger, on_delete=models.SET_NULL, null=True, blank=True, related_name="tasks")
    event = models.ForeignKey(Event, on_delete=models.SET_NULL, null=True, blank=True, related_name="tasks")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_tasks")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    completed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.title

    @property
    def automated(self):
        return bool(self.action)

    def clean(self):
        from work.actions import validate_action

        super().clean()
        validate_action(self.action, self.params)

    def pending_dependencies(self):
        return self.depends_on.exclude(status=Task.Status.DONE)


class Run(models.Model):
    """One execution: an attempt of an automated task, a GitHub workflow run of an agent, or a worker agent run."""

    class Status(models.TextChoices):
        QUEUED = "queued", "Queued"
        RUNNING = "running", "Running"
        SUCCEEDED = "succeeded", "Succeeded"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"

    class Source(models.TextChoices):
        QUEUE = "queue", "Job queue"
        GITHUB = "github", "GitHub Actions"
        WORKER = "worker", "Agent worker"

    FINISHED = (Status.SUCCEEDED, Status.FAILED, Status.CANCELLED)

    task = models.ForeignKey(Task, on_delete=models.CASCADE, null=True, blank=True, related_name="runs")
    agent = models.ForeignKey("governance.Agent", on_delete=models.SET_NULL, null=True, blank=True, related_name="runs")
    source = models.CharField(max_length=10, choices=Source.choices, default=Source.QUEUE, db_index=True)
    attempt = models.PositiveSmallIntegerField(default=1)
    action = models.CharField(max_length=60, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.RUNNING, db_index=True)
    started_at = models.DateTimeField(default=timezone.now, db_index=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    output = models.JSONField(null=True, blank=True)
    error = models.CharField(max_length=300, blank=True, help_text="Never holds credentials or producer payloads.")
    model = models.CharField(max_length=60, blank=True)
    input_tokens = models.PositiveIntegerField(default=0)
    output_tokens = models.PositiveIntegerField(default=0)
    cache_read_tokens = models.PositiveIntegerField(default=0, help_text="Input tokens served from the prompt cache.")
    cache_write_tokens = models.PositiveIntegerField(default=0, help_text="Input tokens written to the prompt cache.")
    cost_usd = models.DecimalField(max_digits=10, decimal_places=4, default=0)
    external_id = models.CharField(max_length=60, blank=True)
    url = models.URLField(max_length=500, blank=True)
    title = models.CharField(max_length=200, blank=True)
    evidence = models.JSONField(default=list, blank=True)
    logs = models.TextField(blank=True)
    interventions = models.JSONField(default=list, blank=True, help_text="Instructions a person added while it ran.")
    cancel_requested = models.BooleanField(default=False)

    class Meta:
        ordering = ["-started_at", "-id"]
        constraints = [
            models.UniqueConstraint(fields=["task", "attempt"], condition=models.Q(source="queue"), name="work_run_unique_attempt"),
            models.UniqueConstraint(fields=["source", "external_id"], condition=~models.Q(external_id=""), name="work_run_unique_external"),
        ]

    def __str__(self):
        return f"{self.title or self.task} #{self.attempt} {self.status}"

    @property
    def duration_ms(self):
        if self.finished_at is None:
            return None
        return int((self.finished_at - self.started_at).total_seconds() * 1000)

    @property
    def label(self):
        return self.title or (self.task.title if self.task_id else "")


class AgentMessage(models.Model):
    """A line of the conversation between people and an agent in the virtual office.

    Messages from people carry free text. Messages from the agent are status notes written by the system
    (`kind` plus `params`), so the front renders them in the reader's language.
    """

    class Direction(models.TextChoices):
        TO_AGENT = "to_agent", "To the agent"
        FROM_AGENT = "from_agent", "From the agent"

    class Kind(models.TextChoices):
        TEXT = "text", "Free text"
        ACCEPTED = "accepted", "Took the task"
        STARTED = "started", "Started working"
        SUCCEEDED = "succeeded", "Finished"
        FAILED = "failed", "Failed"
        CANCELLED = "cancelled", "Cancelled"
        PR_OPENED = "pr_opened", "Opened a pull request"
        PR_MERGED = "pr_merged", "Pull request merged"
        HANDED_OFF = "handed_off", "Handed the work to another agent"
        UNDELIVERED = "undelivered", "Could not take the message"

    agent = models.ForeignKey("governance.Agent", on_delete=models.CASCADE, related_name="messages")
    direction = models.CharField(max_length=10, choices=Direction.choices)
    kind = models.CharField(max_length=12, choices=Kind.choices, default=Kind.TEXT)
    text = models.TextField(blank=True)
    params = models.JSONField(default=dict, blank=True)
    author = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    task = models.ForeignKey(Task, on_delete=models.SET_NULL, null=True, blank=True, related_name="messages")
    run = models.ForeignKey(Run, on_delete=models.SET_NULL, null=True, blank=True, related_name="messages")
    url = models.URLField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-pk"]

    def __str__(self):
        return f"{self.agent} {self.direction} {self.kind}"

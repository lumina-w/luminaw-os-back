import hashlib
import secrets
from datetime import timedelta

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone

from governance.roles import ALLOWED_SECTIONS, REQUESTABLE_SECTIONS, OSRole, Section


class Membership(models.Model):
    """What a non-owner collaborator may see: assigned products and sections. Owners need no membership."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending owner approval"
        ACTIVE = "active", "Active"
        REJECTED = "rejected", "Rejected"

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="os_membership")
    products = models.ManyToManyField("os_ui.Product", blank=True, related_name="memberships")
    sections = models.JSONField(default=list, blank=True, help_text="Sections granted within the limits of the role.")
    departments = models.JSONField(default=list, blank=True, help_text="Virtual office departments (work.models.Department) the owner assigned.")
    can_request_changes = models.BooleanField(
        default=False, help_text="Development and Commercial may request changes in their sections; the owner approves each one."
    )
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.ACTIVE, help_text="Only active memberships grant access."
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["user__username"]

    def __str__(self):
        return f"{self.user} membership"

    def clean(self):
        from governance.access import role_from_groups

        unknown = set(self.sections) - set(Section.values)
        if unknown:
            raise ValidationError({"sections": f"Unknown sections: {', '.join(sorted(unknown))}."})
        role = role_from_groups(self.user) if self.user_id else None
        allowed = ALLOWED_SECTIONS.get(role)
        if allowed is not None and not set(self.sections) <= set(allowed):
            raise ValidationError({"sections": f"The {role.label} role cannot be granted these sections."})
        if self.can_request_changes and role not in REQUESTABLE_SECTIONS:
            raise ValidationError({"can_request_changes": "This role can never request changes."})


class Approval(models.Model):
    """A change requested by a person (later, an agent) that applies only after the owner approves it."""

    class Action(models.TextChoices):
        CREATE = "create", "Create"
        UPDATE = "update", "Update"
        DELETE = "delete", "Delete"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    resource = models.CharField(max_length=40, help_text="API resource, for example clients or tools.")
    action = models.CharField(max_length=10, choices=Action.choices)
    object_id = models.PositiveBigIntegerField(null=True, blank=True)
    object_label = models.CharField(max_length=200, blank=True)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="approvals")
    payload = models.JSONField(default=dict, blank=True, help_text="Proposed data, applied as sent.")
    before = models.JSONField(null=True, blank=True, help_text="The record as it was when the change was requested.")
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="approval_requests")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING, db_index=True)
    decided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="approval_decisions"
    )
    decided_at = models.DateTimeField(null=True, blank=True)
    decision_note = models.TextField(blank=True)
    applied_object_id = models.PositiveBigIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-pk"]

    def __str__(self):
        return f"{self.get_action_display()} {self.resource} by {self.requested_by} ({self.status})"


def _hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


class InvitationQuerySet(models.QuerySet):
    def usable(self):
        return self.filter(accepted_at__isnull=True, revoked_at__isnull=True, expires_at__gt=timezone.now())


class Invitation(models.Model):
    """Single-use, expiring invitation for a collaborator. Only the token's hash is stored."""

    class State(models.TextChoices):
        PENDING = "pending", "Pending"
        ACCEPTED = "accepted", "Accepted"
        REVOKED = "revoked", "Revoked"
        EXPIRED = "expired", "Expired"

    INVITABLE_ROLES = [OSRole.DEVELOPMENT, OSRole.COMMERCIAL, OSRole.READ_ONLY]

    email = models.EmailField()
    INVITABLE_CHOICES = [(r.value, r.label) for r in INVITABLE_ROLES]
    role = models.CharField(max_length=20, choices=INVITABLE_CHOICES)
    products = models.ManyToManyField("os_ui.Product", blank=True, related_name="invitations")
    sections = models.JSONField(default=list, blank=True)
    can_request_changes = models.BooleanField(default=False)
    token_hash = models.CharField(max_length=64, unique=True, editable=False)
    expires_at = models.DateTimeField()
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="sent_invitations")
    created_at = models.DateTimeField(auto_now_add=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    accepted_user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="accepted_invitation"
    )
    revoked_at = models.DateTimeField(null=True, blank=True)

    objects = InvitationQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at", "-pk"]

    def __str__(self):
        return f"Invitation for {self.email} ({self.state})"

    @classmethod
    def issue(cls, days=7, **fields):
        """Create an invitation and return it with its raw token, which is never stored or shown again."""
        token = secrets.token_urlsafe(32)
        invitation = cls.objects.create(token_hash=_hash(token), expires_at=timezone.now() + timedelta(days=days), **fields)
        return invitation, token

    @classmethod
    def find_usable(cls, token):
        return cls.objects.usable().filter(token_hash=_hash(token or "")).first()

    @property
    def state(self):
        if self.accepted_at:
            return self.State.ACCEPTED
        if self.revoked_at:
            return self.State.REVOKED
        if self.expires_at <= timezone.now():
            return self.State.EXPIRED
        return self.State.PENDING

    def clean(self):
        role = OSRole(self.role)
        unknown = set(self.sections) - set(Section.values)
        if unknown or not set(self.sections) <= set(ALLOWED_SECTIONS[role]):
            raise ValidationError({"sections": f"The {role.label} role cannot be granted these sections."})
        if self.can_request_changes and role not in REQUESTABLE_SECTIONS:
            raise ValidationError({"can_request_changes": "This role can never request changes."})


class ChangeRecord(models.Model):
    """Append-only audit of every write and decision, with the object and its before/after diff."""

    class Action(models.TextChoices):
        CREATE = "create", "Create"
        UPDATE = "update", "Update"
        DELETE = "delete", "Delete"
        REQUEST = "request", "Request change"
        APPROVE = "approve", "Approve"
        REJECT = "reject", "Reject"
        INVITE = "invite", "Invite"
        REVOKE = "revoke", "Revoke invitation"
        ACCEPT = "accept", "Accept invitation"
        SUSPEND = "suspend", "Suspend"
        REACTIVATE = "reactivate", "Reactivate"
        EXPORT = "export", "Export"

    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="change_records")
    actor_label = models.CharField(max_length=254, help_text="Who acted, kept when the account is deleted.")
    actor_kind = models.CharField(max_length=10, choices=[("human", "Person"), ("agent", "Agent")], default="human")
    action = models.CharField(max_length=12, choices=Action.choices)
    object_type = models.CharField(max_length=40, help_text="API resource, for example tools, people or approvals.")
    object_id = models.PositiveBigIntegerField(null=True, blank=True)
    object_label = models.CharField(max_length=200, blank=True)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="change_records")
    changes = models.JSONField(default=dict, blank=True, help_text="{field: {before, after}} for the fields that changed.")
    approval = models.ForeignKey("Approval", on_delete=models.SET_NULL, null=True, blank=True, related_name="change_records")
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-created_at", "-pk"]

    def __str__(self):
        return f"{self.actor_label} {self.action} {self.object_type} {self.object_id or ''}".strip()


class Agent(models.Model):
    """A non-human principal: a user without a password, with a role, product scope and its own audit trail.

    Its role and grants live in the user's group and Membership like a person's, so every access rule applies
    unchanged. It is never an owner, so its writes go through approval.
    """

    class Runtime(models.TextChoices):
        EXTERNAL = "external", "External (API token)"
        GITHUB = "github", "GitHub Actions"
        WORKER = "worker", "Lúmina OS worker"

    class Capability(models.TextChoices):
        NONE = "", "None"
        ORCHESTRATOR = "orchestrator", "Orchestrator"
        PRODUCT = "product", "Product"
        OPERATIONS = "operations", "Operations"
        APPSEC = "appsec", "AppSec"
        COMMERCIAL = "commercial", "Commercial"
        FINANCE = "finance", "Finance"
        ARCHITECTURE = "architecture", "Architecture"
        DEVOPS = "devops", "DevOps"
        DESIGN = "design", "Design"
        KNOWLEDGE = "knowledge", "Knowledge"
        MARKETING = "marketing", "Marketing"
        CUSTOMER_SUCCESS = "customer_success", "Customer success"

    class Autonomy(models.IntegerChoices):
        OBSERVATION = 0, "Observation"
        ASSISTANCE = 1, "Assistance"
        CONTROLLED = 2, "Controlled execution"
        LIMITED = 3, "Limited autonomy"
        OPERATIONAL = 4, "Operational autonomy"

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="os_agent")
    name = models.CharField(max_length=120, unique=True)
    description = models.TextField(blank=True)
    job_title = models.CharField(max_length=80, blank=True, help_text="Role shown on its desk in the virtual office, for example QA engineer.")
    avatar = models.CharField(max_length=20, blank=True, help_text="Avatar palette key in the virtual office; blank picks one from the name.")
    department = models.CharField(max_length=20, default="operations")
    runtime = models.CharField(max_length=10, choices=Runtime.choices, default=Runtime.EXTERNAL)
    capability = models.CharField(max_length=20, choices=Capability.choices, blank=True, help_text="Built-in worker job this agent performs.")
    autonomy_level = models.PositiveSmallIntegerField(choices=Autonomy.choices, default=Autonomy.OBSERVATION)
    objectives = models.TextField(blank=True)
    instructions = models.TextField(blank=True, help_text="Operating instructions; the worker sends them as the system prompt.")
    knowledge_sources = models.JSONField(default=list, blank=True, help_text="Repositories or paths the agent reads as context.")
    tools = models.JSONField(default=list, blank=True, help_text="Names of the work actions the agent may use.")
    approval_rules = models.JSONField(default=list, blank=True, help_text="Actions that need a human approval before each use.")
    model = models.CharField(max_length=60, blank=True, help_text="Claude model for worker agents.")
    budget_per_run_usd = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)
    budget_per_month_usd = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    daily_run_limit = models.PositiveIntegerField(null=True, blank=True, help_text="Most worker runs a day; empty means no limit.")
    github_repository = models.CharField(max_length=140, blank=True, help_text="owner/name where its issues are opened.")
    github_workflow = models.CharField(max_length=120, blank=True, help_text="Workflow file whose runs are this agent's, for example dev-agent.yml.")
    github_label = models.CharField(max_length=50, blank=True, help_text="Label that dispatches work to it, for example dev-ft-ready.")
    hands_off_to = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="handed_off_from",
        help_text="Agent that takes over when a pull request of this agent is merged, for example QA after development.",
    )
    reports_to = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reports",
        help_text="Agent it reports to, normally the orchestrator; empty means it reports to the owner.",
    )
    paused = models.BooleanField(default=False)
    paused_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="created_agents")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def dispatch_block(self):
        """Why no new work may reach this agent now, or None."""
        if AgentControl.current().paused:
            return "All agents are paused."
        if self.paused:
            return "This agent is paused."
        if not self.user.is_active:
            return "This agent is suspended."
        return None

    def __str__(self):
        return self.name


class AgentTokenQuerySet(models.QuerySet):
    def usable(self):
        return self.filter(revoked_at__isnull=True, agent__user__is_active=True)


class AgentToken(models.Model):
    """API credential of an agent. Only its hash and a short prefix are stored; the token is shown once."""

    PREFIX = "los_"

    agent = models.ForeignKey(Agent, on_delete=models.CASCADE, related_name="tokens")
    label = models.CharField(max_length=120)
    prefix = models.CharField(max_length=12, help_text="First characters, to tell tokens apart.")
    token_hash = models.CharField(max_length=64, unique=True, editable=False)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="issued_agent_tokens")
    created_at = models.DateTimeField(auto_now_add=True)
    last_used_at = models.DateTimeField(null=True, blank=True)
    revoked_at = models.DateTimeField(null=True, blank=True)

    objects = AgentTokenQuerySet.as_manager()

    class Meta:
        ordering = ["-created_at", "-pk"]

    def __str__(self):
        return f"{self.agent} {self.label} ({self.prefix}...)"

    @classmethod
    def issue(cls, agent, label, created_by):
        token = cls.PREFIX + secrets.token_urlsafe(32)
        instance = cls.objects.create(agent=agent, label=label, prefix=token[:12], token_hash=_hash(token), created_by=created_by)
        return instance, token

    @classmethod
    def find_usable(cls, token):
        return cls.objects.usable().select_related("agent__user").filter(token_hash=_hash(token or "")).first()


class ProfilePhoto(models.Model):
    """A person's profile photo, re-encoded on upload and kept in the database so it needs no media storage."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, primary_key=True, related_name="profile_photo")
    image = models.BinaryField()
    content_type = models.CharField(max_length=40)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.user} photo"


class PersonProfile(models.Model):
    """What a person's profile adds to the user: the owner sets the job title, the person their preferences."""

    class Language(models.TextChoices):
        ENGLISH = "en", "English"
        SPANISH = "es", "Spanish"

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, primary_key=True, related_name="person_profile")
    class DocumentType(models.TextChoices):
        CITIZEN_ID = "cc", "Citizenship card"
        FOREIGNER_ID = "ce", "Foreigner ID card"
        IDENTITY_CARD = "ti", "Identity card"
        PASSPORT = "pa", "Passport"
        PROTECTION_PERMIT = "ppt", "Temporary protection permit"

    job_title = models.CharField(max_length=120, blank=True)
    id_document_type = models.CharField(max_length=3, choices=DocumentType.choices, blank=True)
    id_document = models.CharField(max_length=40, blank=True)
    phone = models.CharField(max_length=20, blank=True, help_text="Work phone, digits with an optional leading +.")
    birth_date = models.DateField(null=True, blank=True)
    language = models.CharField(max_length=2, choices=Language.choices, blank=True, help_text="Blank follows the browser.")
    timezone = models.CharField(max_length=64, default="America/Bogota")
    password_changed_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return f"{self.user} profile"


class PasswordResetCode(models.Model):
    """A one-time code mailed to a person who forgot their password. Only its hash is stored."""

    LIFETIME = timedelta(minutes=10)
    MAX_ATTEMPTS = 5

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="password_reset_codes")
    code_hash = models.CharField(max_length=64)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    used_at = models.DateTimeField(null=True, blank=True)

    @staticmethod
    def hash(code):
        return hashlib.sha256(f"{settings.SECRET_KEY}:{code}".encode()).hexdigest()

    @classmethod
    def issue(cls, user):
        """Replaces any earlier code of the person and returns the new plain code, to be mailed once."""
        cls.objects.filter(user=user, used_at__isnull=True).delete()
        code = f"{secrets.randbelow(1_000_000):06d}"
        cls.objects.create(user=user, code_hash=cls.hash(code), expires_at=timezone.now() + cls.LIFETIME)
        return code

    @classmethod
    def redeem(cls, user, code):
        """True once for the right code of a live, unused one; every wrong guess counts toward the limit."""
        current = cls.objects.filter(user=user, used_at__isnull=True, expires_at__gt=timezone.now()).order_by("-created_at").first()
        if current is None or current.attempts >= cls.MAX_ATTEMPTS:
            return False
        if not secrets.compare_digest(current.code_hash, cls.hash(code)):
            current.attempts += 1
            current.save(update_fields=["attempts"])
            return False
        current.used_at = timezone.now()
        current.save(update_fields=["used_at"])
        return True

    def __str__(self):
        return f"{self.user} reset code"


class SignInSession(models.Model):
    """A session a person opened, so they can see where they are signed in and end it."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="sign_in_sessions")
    session_key = models.CharField(max_length=40, unique=True)
    user_agent = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.user} session {self.pk}"


class AgentControl(models.Model):
    """Singleton global kill switch for agents."""

    paused = models.BooleanField(default=False)
    changed_at = models.DateTimeField(null=True, blank=True)
    changed_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")

    @classmethod
    def current(cls):
        return cls.objects.get_or_create(pk=1)[0]


class CompanySettings(models.Model):
    """Singleton company profile shown in Settings and used by reports."""

    name = models.CharField(max_length=120, blank=True)
    legal_name = models.CharField(max_length=200, blank=True)
    tax_id = models.CharField(max_length=40, blank=True)
    country = models.CharField(max_length=2, blank=True, help_text="ISO 3166-1 alpha-2.")
    default_currency = models.CharField(max_length=3, blank=True, help_text="ISO 4217.")
    website = models.URLField(blank=True)
    ai_budget_per_month_usd = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True, help_text="Monthly AI spend of every agent together; an alert opens at 80%.")
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def current(cls):
        return cls.objects.get_or_create(pk=1)[0]


class IdempotencyRecord(models.Model):
    """The answer to a write an offline device queued, so its retries apply it only once."""

    RETENTION = timedelta(days=30)

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="idempotency_records")
    key = models.CharField(max_length=128)
    method = models.CharField(max_length=8)
    path = models.CharField(max_length=512)
    body_hash = models.CharField(max_length=64)
    status_code = models.PositiveSmallIntegerField(null=True, blank=True, help_text="Empty while the first attempt runs.")
    response_body = models.BinaryField(blank=True, default=b"")
    content_type = models.CharField(max_length=100, blank=True)
    occurred_at = models.DateTimeField(null=True, blank=True, help_text="When the person acted on the device, if it said so.")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "key"], name="idempotency_key_per_user")]

    @classmethod
    def purge(cls, now=None):
        return cls.objects.filter(created_at__lt=(now or timezone.now()) - cls.RETENTION).delete()

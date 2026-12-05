"""Read model of the commercial data pulled from each product's internal API.

Products are the source of truth for accounts and activity; these tables are
Lúmina OS's replica, refreshed only by `integrations.sync`. Dashboards read
them and never call a product (LW-STD-IPI 1.2.0, IPI-SYNC-05).
"""

from urllib.parse import urlsplit

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


def destination_problem(url):
    """Why a producer base URL is refused, or None. Shared by the model validator and the client.

    HTTPS, or plain HTTP to a single-label host (a Docker alias on the private
    luminaw-os-<product> network, which never leaves the VPS, LW-STD-IPI ADR-013).
    Either way the host must be in INTEGRATIONS_ALLOWED_HOSTS, so an admin cannot
    point a source at another container or an arbitrary address (SSRF).
    """
    parts = urlsplit(url)
    host = (parts.hostname or "").lower()
    if parts.username is not None or parts.password is not None:
        return "Producer base URLs must not carry credentials."
    if parts.scheme == "http" and settings.DEBUG and host in {"localhost", "127.0.0.1", "::1"}:
        pass
    elif parts.scheme == "http":
        if not host or "." in host or ":" in host or host == "localhost":
            return "Plain HTTP is allowed only to a private network alias such as mikairo-production-nginx."
    elif parts.scheme != "https":
        return "Producer base URLs must use HTTPS, or HTTP to a private network alias."
    if host not in settings.INTEGRATIONS_ALLOWED_HOSTS:
        return f"Host {host or '(none)'} is not in INTEGRATIONS_ALLOWED_HOSTS."
    return None


def validate_https(url):
    """Model validator; the name stays for migration 0001, which references it."""
    problem = destination_problem(url)
    if problem:
        raise ValidationError(problem)


class SyncKind(models.TextChoices):
    META = "meta", "Metadata"
    EVENTS = "events", "Event pull"
    INCREMENTAL = "incremental", "Incremental snapshot"
    FULL = "full", "Full reconciliation"
    ACTIVITY = "activity", "Daily activity"
    METRICS = "metrics", "Metric computation"
    PROFILE = "profile", "Commercial profile"
    CATALOG = "catalog", "Product catalog"


class ProductSource(models.Model):
    """One producer: a product backend in one environment."""

    slug = models.SlugField(max_length=32, unique=True, help_text="The product name the producer reports in /meta, for example mikairo.")
    name = models.CharField(max_length=120)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="integration_sources")
    # CharField, not URLField: Django's URLValidator refuses single-label hosts such as
    # mikairo-production-nginx, the private network alias production uses (ADR-013).
    base_url = models.CharField(max_length=200, validators=[validate_https], help_text="Up to and including /internal/commercial/v1, without a trailing slash.")
    # The producer's catalog API (mikairo-back ADR 0016) lives beside the commercial one and
    # carries the product's public facts: copy, availability, plans, features and FAQs.
    catalog_base_url = models.CharField(
        max_length=200, blank=True, default="", db_default="", validators=[validate_https],
        help_text="Up to and including /internal/catalog/v1, without a trailing slash. Blank: no catalog is pulled.",
    )
    enabled = models.BooleanField(default=False, help_text="Only enabled sources are pulled by the scheduler.")
    environment = models.CharField(max_length=8, blank=True, editable=False)
    contract_version = models.CharField(max_length=20, blank=True, editable=False)
    capabilities = models.JSONField(default=list, blank=True, editable=False)
    reporting_timezone = models.CharField(max_length=64, blank=True, editable=False)
    meta_checked_at = models.DateTimeField(null=True, blank=True, editable=False)
    event_cursor = models.CharField(max_length=40, blank=True, editable=False, help_text="Sequence of the last applied event.")
    accounts_watermark = models.DateTimeField(null=True, blank=True, editable=False)
    activity_through = models.DateField(null=True, blank=True, editable=False)
    reconcile_requested = models.BooleanField(default=False, editable=False)
    consecutive_failures = models.PositiveIntegerField(default=0, editable=False)
    circuit_open_until = models.DateTimeField(null=True, blank=True, editable=False)
    # Fields added after the first release carry a database default, so the previous image
    # can still insert rows if it is rolled back without reverting the migration.
    # Frequencies within the bounds of IPI-SYNC-02 and IPI-SYNC-03; the floors protect the producer.
    events_every_minutes = models.PositiveSmallIntegerField(default=5, db_default=5, validators=[MinValueValidator(5), MaxValueValidator(15)])
    incremental_every_minutes = models.PositiveSmallIntegerField(default=60, db_default=60, validators=[MinValueValidator(15), MaxValueValidator(60)])
    full_every_hours = models.PositiveSmallIntegerField(default=24, db_default=24, validators=[MinValueValidator(6), MaxValueValidator(24)])
    # Checkpoint of a full reconciliation interrupted mid-walk: the next run resumes from it.
    full_cursor = models.CharField(max_length=200, blank=True, editable=False, default="", db_default="")
    full_started_at = models.DateTimeField(null=True, blank=True, editable=False)
    # One runner per source at a time: the scheduler tick and a manual run never overlap.
    lease_until = models.DateTimeField(null=True, blank=True, editable=False)
    lease_owner = models.CharField(max_length=32, blank=True, editable=False, default="", db_default="")

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name

    def supports(self, capability):
        return capability in self.capabilities


class SyncRun(models.Model):
    class Status(models.TextChoices):
        RUNNING = "running", "Running"
        SUCCEEDED = "succeeded", "Succeeded"
        FAILED = "failed", "Failed"

    source = models.ForeignKey(ProductSource, on_delete=models.CASCADE, related_name="runs")
    kind = models.CharField(max_length=12, choices=SyncKind.choices)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.RUNNING)
    started_at = models.DateTimeField(auto_now_add=True, db_index=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    pages = models.PositiveIntegerField(default=0)
    records = models.PositiveIntegerField(default=0, help_text="Records read from the producer.")
    created = models.PositiveIntegerField(default=0, db_default=0)
    updated = models.PositiveIntegerField(default=0, db_default=0, help_text="Records whose business fields changed.")
    skipped = models.PositiveIntegerField(default=0, db_default=0, help_text="Records read that changed nothing: unchanged, older than the replica, or replays.")
    retries = models.PositiveIntegerField(default=0, db_default=0)
    drift_count = models.PositiveIntegerField(default=0)
    error_code = models.CharField(max_length=40, blank=True)
    detail = models.CharField(max_length=300, blank=True, help_text="Never holds tokens or producer payloads.")

    class Meta:
        ordering = ["-started_at"]
        indexes = [models.Index(fields=["source", "kind", "-started_at"])]

    def __str__(self):
        return f"{self.source} {self.kind} {self.status}"


class ProductProfile(models.Model):
    """The producer's commercial profile as last reported by `/profile` (contract 1.1.0).

    Producer-owned: the product sets every value from its deployment configuration.
    Lúmina OS never edits it, and a sync replaces it whole.
    """

    source = models.OneToOneField(ProductSource, on_delete=models.CASCADE, related_name="profile")
    display_name = models.CharField(max_length=120, blank=True)
    summary = models.TextField(blank=True)
    value_proposition = models.TextField(blank=True)
    commercial_status = models.CharField(max_length=16, blank=True)
    in_production = models.BooleanField(null=True)
    launched_on = models.DateField(null=True, blank=True)
    environments = models.JSONField(default=list, blank=True)
    clients = models.JSONField(default=list, blank=True)
    links = models.JSONField(default=list, blank=True)
    generated_at = models.DateTimeField()
    synced_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.source} profile"


class ProductCatalog(models.Model):
    """The producer's product catalog as last read from `/internal/catalog/v1` (ADR 0016).

    Producer-owned, like the profile: a sync replaces every resource whole and Lúmina OS
    never edits the replica directly. The technical profile is written through the
    producer's API (`integrations.sync.update_technical`) and the replica takes its answer.
    Localized texts keep both languages.
    """

    source = models.OneToOneField(ProductSource, on_delete=models.CASCADE, related_name="catalog")
    product = models.JSONField(default=dict, blank=True)
    features = models.JSONField(default=list, blank=True)
    plans = models.JSONField(default=list, blank=True)
    faqs = models.JSONField(default=list, blank=True)
    # Commercial status and technical map (mikairo-back ADR 0017); empty when the producer does not offer it.
    technical = models.JSONField(default=dict, blank=True)
    updated_at = models.DateTimeField(null=True, blank=True, help_text="Latest updated_at the producer reported across the resources.")
    synced_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.source} catalog"


class ExternalAccount(models.Model):
    """A product account as last reported. Erased accounts keep only pseudonymous facts."""

    source = models.ForeignKey(ProductSource, on_delete=models.CASCADE, related_name="accounts")
    external_id = models.CharField(max_length=64)
    account_type = models.CharField(max_length=16)
    status = models.CharField(max_length=12)
    source_created_at = models.DateTimeField()
    source_updated_at = models.DateTimeField()
    deleted_at = models.DateTimeField(null=True, blank=True)
    erased = models.BooleanField(default=False)
    country = models.CharField(max_length=2, blank=True)
    members_count = models.PositiveIntegerField(default=0)
    current_plan_code = models.CharField(max_length=64, blank=True)
    current_subscription_status = models.CharField(max_length=12)
    acquisition = models.JSONField(null=True, blank=True)
    client = models.ForeignKey("os_ui.Client", on_delete=models.SET_NULL, null=True, blank=True, related_name="external_accounts", help_text="Manual link of a B2B account to a CRM client.")
    synced_at = models.DateTimeField(auto_now=True)
    last_seen_at = models.DateTimeField(null=True, blank=True, help_text="Last time a full reconciliation listed the account.")

    class Meta:
        ordering = ["source", "source_created_at"]
        constraints = [models.UniqueConstraint(fields=["source", "external_id"], name="unique_source_account")]

    def __str__(self):
        return f"{self.source.slug}:{self.external_id}"


class CommercialEvent(models.Model):
    """Immutable archive of producer outbox events, applied once per (source, event_id)."""

    source = models.ForeignKey(ProductSource, on_delete=models.CASCADE, related_name="events")
    event_id = models.UUIDField()
    sequence = models.BigIntegerField()
    type = models.CharField(max_length=48)
    occurred_at = models.DateTimeField()
    account_id = models.CharField(max_length=64, db_index=True)
    subject_id = models.CharField(max_length=64, blank=True)
    data = models.JSONField(default=dict)
    ingested_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["source", "sequence"]
        constraints = [models.UniqueConstraint(fields=["source", "event_id"], name="unique_source_event")]

    def __str__(self):
        return f"{self.source.slug} {self.sequence} {self.type}"


class ActivityDaily(models.Model):
    source = models.ForeignKey(ProductSource, on_delete=models.CASCADE, related_name="activity")
    date = models.DateField()
    registered_users = models.PositiveIntegerField()
    new_users = models.PositiveIntegerField()
    active_users_1d = models.PositiveIntegerField()
    active_users_7d = models.PositiveIntegerField()
    active_users_30d = models.PositiveIntegerField()
    active_accounts_30d = models.PositiveIntegerField(null=True, blank=True)
    features = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["source", "-date"]
        verbose_name_plural = "activity daily"
        constraints = [models.UniqueConstraint(fields=["source", "date"], name="unique_source_activity_date")]

    def __str__(self):
        return f"{self.source.slug} {self.date}"


class MetricSnapshot(models.Model):
    """A derived indicator, stored with the definition version that produced it."""

    source = models.ForeignKey(ProductSource, on_delete=models.CASCADE, related_name="metrics")
    metric = models.CharField(max_length=48)
    date = models.DateField()
    value = models.DecimalField(max_digits=20, decimal_places=6)
    definition_version = models.PositiveSmallIntegerField()
    inputs_hash = models.CharField(max_length=64)
    computed_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["source", "metric", "-date"]
        constraints = [models.UniqueConstraint(fields=["source", "metric", "date"], name="unique_source_metric_date")]

    def __str__(self):
        return f"{self.source.slug} {self.metric} {self.date}"


class AlertNotice(models.Model):
    """Last time an alert of one kind was emailed for one source; throttles repeats to one per hour."""

    class Kind(models.TextChoices):
        STALE = "stale", "No successful event pull for 30 minutes"
        DRIFT = "drift", "Daily drift above 0.5 percent"
        RECONCILE_FAILED = "reconcile_failed", "Full reconciliation failed"
        CIRCUIT_OPEN = "circuit_open", "Circuit open"
        AUTH_FAILED = "auth_failed", "Producer refused authentication"
        DESTINATION = "destination", "Base URL not allowed"

    source = models.ForeignKey(ProductSource, on_delete=models.CASCADE, related_name="alerts")
    kind = models.CharField(max_length=20, choices=Kind.choices)
    last_sent_at = models.DateTimeField()
    message = models.CharField(max_length=300)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["source", "kind"], name="unique_alert_per_source_kind")]

    def __str__(self):
        return f"{self.source} {self.kind} {self.last_sent_at:%Y-%m-%d %H:%M}"

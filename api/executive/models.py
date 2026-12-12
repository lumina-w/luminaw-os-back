from django.conf import settings
from django.db import models


class KPI(models.Model):
    """A key indicator. A computed one reads a metric of the registry (executive.metrics); a manual one is entered."""

    class Unit(models.TextChoices):
        COP = "cop", "COP"
        USD = "usd", "USD"
        PERCENT = "percent", "Percent"
        COUNT = "count", "Count"

    class Direction(models.TextChoices):
        HIGHER = "higher", "Higher is better"
        LOWER = "lower", "Lower is better"

    key = models.SlugField(max_length=60, unique=True)
    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)
    metric = models.CharField(max_length=40, blank=True, help_text="Registry metric for a computed KPI; blank for a manual one.")
    product = models.ForeignKey("os_ui.Product", on_delete=models.CASCADE, null=True, blank=True, related_name="kpis", help_text="Scope a product metric to one product.")
    objective = models.ForeignKey("work.Objective", on_delete=models.SET_NULL, null=True, blank=True, related_name="kpis")
    unit = models.CharField(max_length=8, choices=Unit.choices, default=Unit.COUNT)
    direction = models.CharField(max_length=6, choices=Direction.choices, default=Direction.HIGHER)
    target = models.DecimalField(max_digits=18, decimal_places=4, null=True, blank=True)
    active = models.BooleanField(default=True)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["position", "name"]
        verbose_name = "KPI"

    def __str__(self):
        return self.name

    @property
    def computed(self):
        return bool(self.metric)


class KPIValue(models.Model):
    """A KPI's value for one month. Computed values are refreshed until the month ends; manual ones are entered."""

    class Source(models.TextChoices):
        COMPUTED = "computed", "Computed"
        MANUAL = "manual", "Entered"

    kpi = models.ForeignKey(KPI, on_delete=models.CASCADE, related_name="values")
    period = models.DateField(help_text="First day of the month.")
    value = models.DecimalField(max_digits=18, decimal_places=4)
    source = models.CharField(max_length=8, choices=Source.choices)
    note = models.CharField(max_length=300, blank=True)
    recorded_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    recorded_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["kpi", "-period"]
        constraints = [models.UniqueConstraint(fields=["kpi", "period"], name="executive_kpi_value_unique")]


class Decision(models.Model):
    """The executive decision log: what was decided, why, and when to look at it again."""

    class Status(models.TextChoices):
        PROPOSED = "proposed", "To decide"
        DECIDED = "decided", "Decided"
        REVERSED = "reversed", "Reversed"

    title = models.CharField(max_length=200)
    context = models.TextField()
    decision = models.TextField(blank=True)
    status = models.CharField(max_length=9, choices=Status.choices, default=Status.PROPOSED)
    objective = models.ForeignKey("work.Objective", on_delete=models.SET_NULL, null=True, blank=True, related_name="decisions")
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="decisions")
    kpi = models.ForeignKey(KPI, on_delete=models.SET_NULL, null=True, blank=True, related_name="decisions")
    review_on = models.DateField(null=True, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    decided_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    decided_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["status", "-created_at"]

    def __str__(self):
        return self.title

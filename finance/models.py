from django.conf import settings
from django.db import models
from django.db.models import Q


class ExchangeRate(models.Model):
    """Pesos per one unit of a currency on a date. USD comes from the official TRM; others are entered by hand."""

    date = models.DateField()
    currency = models.CharField(max_length=3)
    cop_per_unit = models.DecimalField(max_digits=14, decimal_places=4)
    source = models.CharField(max_length=40, default="manual")

    class Meta:
        ordering = ["-date", "currency"]
        constraints = [models.UniqueConstraint(fields=["date", "currency"], name="unique_rate_per_day")]

    def __str__(self):
        return f"{self.currency} {self.date} {self.cop_per_unit}"


class Invoice(models.Model):
    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        ISSUED = "issued", "Issued"
        PAID = "paid", "Paid"
        VOID = "void", "Void"

    number = models.CharField(max_length=40, unique=True)
    client = models.ForeignKey("os_ui.Client", on_delete=models.PROTECT, related_name="invoices")
    project = models.ForeignKey("projects.ClientProject", on_delete=models.SET_NULL, null=True, blank=True, related_name="invoices")
    contract = models.ForeignKey("commercial.Contract", on_delete=models.SET_NULL, null=True, blank=True, related_name="invoices")
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="invoices")
    concept = models.CharField(max_length=200)
    issue_date = models.DateField()
    due_date = models.DateField()
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=3)
    status = models.CharField(max_length=8, choices=Status.choices, default=Status.DRAFT, db_index=True)
    paid_on = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-issue_date", "-pk"]
        constraints = [
            models.CheckConstraint(condition=Q(due_date__gte=models.F("issue_date")), name="invoice_due_after_issue"),
            models.CheckConstraint(condition=~Q(status="paid") | Q(paid_on__isnull=False), name="paid_invoice_has_date"),
        ]

    def __str__(self):
        return self.number


class Expense(models.Model):
    """A cost the company pays. Paying it is a money movement, so the owner approves it first."""

    class Category(models.TextChoices):
        INFRASTRUCTURE = "infrastructure", "Infrastructure"
        SOFTWARE = "software", "Software and tools"
        AI = "ai", "AI"
        PAYROLL = "payroll", "Payroll"
        CONTRACTORS = "contractors", "Contractors"
        MARKETING = "marketing", "Marketing"
        TAXES = "taxes", "Taxes and fees"
        OFFICE = "office", "Office"
        OTHER = "other", "Other"

    class Status(models.TextChoices):
        REQUESTED = "requested", "Waiting for approval"
        APPROVED = "approved", "Approved"
        PAID = "paid", "Paid"
        REJECTED = "rejected", "Rejected"

    date = models.DateField()
    description = models.CharField(max_length=200)
    category = models.CharField(max_length=16, choices=Category.choices, default=Category.OTHER)
    provider = models.CharField(max_length=120, blank=True)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    currency = models.CharField(max_length=3)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="expenses")
    project = models.ForeignKey("projects.ClientProject", on_delete=models.SET_NULL, null=True, blank=True, related_name="expenses")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.REQUESTED, db_index=True)
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    approved_at = models.DateTimeField(null=True, blank=True)
    paid_on = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "-pk"]

    def __str__(self):
        return self.description


class FinanceReport(models.Model):
    """The monthly finance report: facts computed by Lúmina OS, written up by the finance agent when available."""

    month = models.DateField(unique=True, help_text="First day of the month it covers.")
    facts = models.JSONField(default=dict)
    body = models.TextField()
    anomalies = models.JSONField(default=list, blank=True)
    written_by_agent = models.BooleanField(default=False)
    run = models.ForeignKey("work.Run", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-month"]

    def __str__(self):
        return f"Finance report {self.month:%Y-%m}"

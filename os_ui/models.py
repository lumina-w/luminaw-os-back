from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q


class PublishState(models.TextChoices):
    ACTIVE = "active", "Active"
    PAUSED = "paused", "Paused"
    ARCHIVED = "archived", "Archived"


class Client(models.Model):
    name = models.CharField(max_length=160, unique=True)
    contact_name = models.CharField(max_length=160)
    email = models.EmailField()
    phone = models.CharField(max_length=40, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class ProductAsset(models.Model):
    class Kind(models.TextChoices):
        PRODUCT = "product", "Product"
        WEB_ASSET = "web_asset", "Web asset"

    name = models.CharField(max_length=120, unique=True)
    kind = models.CharField(max_length=16, choices=Kind.choices, default=Kind.PRODUCT)
    description = models.TextField()
    state = models.CharField(max_length=12, choices=PublishState.choices, default=PublishState.ACTIVE)
    domain = models.URLField(blank=True)
    repository_url = models.URLField(blank=True)
    administration_url = models.URLField(blank=True)
    documentation_url = models.URLField(blank=True)

    class Meta:
        ordering = ["kind", "name"]

    def __str__(self):
        return self.name


class Service(models.Model):
    name = models.CharField(max_length=120, unique=True)
    description = models.TextField()
    scope = models.TextField()
    state = models.CharField(max_length=12, choices=PublishState.choices, default=PublishState.ACTIVE)

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class CommercialRelationship(models.Model):
    class Source(models.TextChoices):
        MANUAL = "manual", "Manual"
        OPPORTUNITY_WON = "opportunity_won", "Opportunity won"

    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name="commercial_relationships")
    product = models.ForeignKey(ProductAsset, on_delete=models.CASCADE, related_name="commercial_relationships", null=True, blank=True)
    service = models.ForeignKey(Service, on_delete=models.CASCADE, related_name="commercial_relationships", null=True, blank=True)
    terra_account_url = models.URLField(blank=True)
    source = models.CharField(max_length=20, choices=Source.choices, default=Source.MANUAL)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=(Q(product__isnull=False, service__isnull=True) | Q(product__isnull=True, service__isnull=False)), name="relationship_one_target"),
            models.UniqueConstraint(fields=["client", "product"], name="unique_client_product"),
            models.UniqueConstraint(fields=["client", "service"], name="unique_client_service"),
        ]

    def __str__(self):
        return f"{self.client} relationship"


class Opportunity(models.Model):
    class Stage(models.TextChoices):
        NEW = "new", "New"
        CONVERSATION = "conversation", "In conversation"
        PROPOSAL = "proposal", "Proposal sent"
        WON = "won", "Won"
        LOST = "lost", "Lost"

    party_name = models.CharField(max_length=160)
    client = models.ForeignKey(Client, on_delete=models.SET_NULL, null=True, blank=True, related_name="opportunities")
    product = models.ForeignKey(ProductAsset, on_delete=models.PROTECT, null=True, blank=True, related_name="opportunities")
    service = models.ForeignKey(Service, on_delete=models.PROTECT, null=True, blank=True, related_name="opportunities")
    stage = models.CharField(max_length=20, choices=Stage.choices, default=Stage.NEW)
    next_action = models.TextField()
    follow_up_date = models.DateField()
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["follow_up_date", "-created_at"]
        constraints = [models.CheckConstraint(condition=(Q(product__isnull=False, service__isnull=True) | Q(product__isnull=True, service__isnull=False)), name="opportunity_one_interest")]

    @property
    def is_open(self):
        return self.stage not in {self.Stage.WON, self.Stage.LOST}

    @property
    def interest(self):
        return self.product or self.service

    def __str__(self):
        return self.party_name


class ToolLink(models.Model):
    name = models.CharField(max_length=120, unique=True)
    url = models.URLField()
    purpose = models.TextField()
    product_asset = models.ForeignKey(ProductAsset, on_delete=models.SET_NULL, null=True, blank=True, related_name="tool_links")

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class ProcessGuide(models.Model):
    title = models.CharField(max_length=160, unique=True)
    when_to_use = models.TextField()
    related_links = models.TextField(blank=True, help_text="One URL per line.")

    class Meta:
        ordering = ["title"]

    def __str__(self):
        return self.title


class ProcessStep(models.Model):
    guide = models.ForeignKey(ProcessGuide, on_delete=models.CASCADE, related_name="steps")
    position = models.PositiveIntegerField()
    content = models.TextField()
    requires_confirmation = models.BooleanField(default=False)

    class Meta:
        ordering = ["position"]
        constraints = [models.UniqueConstraint(fields=["guide", "position"], name="unique_guide_step_position")]

    def __str__(self):
        return f"{self.guide}: {self.position}"

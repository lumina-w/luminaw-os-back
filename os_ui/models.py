from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.utils.text import slugify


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


class Product(models.Model):
    class ProductType(models.TextChoices):
        WEB_APPLICATION = "web_application", "Web application"
        MOBILE_APPLICATION = "mobile_application", "Mobile application"
        LANDING_PAGE = "landing_page", "Landing page"
        API_BACKEND = "api_backend", "API or backend"
        AI_CHATBOT = "ai_chatbot", "AI chatbot"

    class CommercialStatus(models.TextChoices):
        LIVE = "live", "Live"
        PRESALE = "presale", "Presale / Waitlist"
        BETA = "beta", "Beta"
        INTERNAL = "internal", "Internal only"

    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    product_type = models.CharField(max_length=24, choices=ProductType.choices, default=ProductType.WEB_APPLICATION)
    description = models.TextField()
    state = models.CharField(max_length=12, choices=PublishState.choices, default=PublishState.ACTIVE)
    commercial_status = models.CharField(max_length=16, choices=CommercialStatus.choices, default=CommercialStatus.INTERNAL)
    is_public = models.BooleanField(default=False, help_text="Expose this product in the public catalog API when active.")
    is_featured = models.BooleanField(default=False, help_text="Highlight this product as featured on public landings.")
    display_order = models.PositiveSmallIntegerField(default=100)
    public_tagline_es = models.CharField(max_length=240, blank=True)
    public_tagline_en = models.CharField(max_length=240, blank=True)
    public_description_es = models.TextField(blank=True)
    public_description_en = models.TextField(blank=True)
    public_status_label_es = models.CharField(max_length=120, blank=True)
    public_status_label_en = models.CharField(max_length=120, blank=True)
    public_features_heading_es = models.CharField(max_length=80, blank=True)
    public_features_heading_en = models.CharField(max_length=80, blank=True)
    public_features_es = models.TextField(blank=True, help_text="One feature per line.")
    public_features_en = models.TextField(blank=True, help_text="One feature per line.")
    public_chips_es = models.TextField(blank=True, help_text="One short highlight chip per line.")
    public_chips_en = models.TextField(blank=True, help_text="One short highlight chip per line.")
    public_note_es = models.CharField(max_length=240, blank=True)
    public_note_en = models.CharField(max_length=240, blank=True)
    public_image = models.CharField(max_length=240, blank=True, help_text="Optional public image path or URL.")
    public_cta_label_es = models.CharField(max_length=80, blank=True)
    public_cta_label_en = models.CharField(max_length=80, blank=True)
    public_url = models.URLField(blank=True)
    docs_url = models.URLField(blank=True)

    class Meta:
        ordering = ["display_order", "product_type", "name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class Service(models.Model):
    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=120, unique=True, blank=True)
    description = models.TextField()
    scope = models.TextField()
    state = models.CharField(max_length=12, choices=PublishState.choices, default=PublishState.ACTIVE)
    is_public = models.BooleanField(default=False, help_text="Expose this service in the public catalog API when active.")
    is_primary = models.BooleanField(default=False, help_text="Mark this service as the primary offering on public landings.")
    display_order = models.PositiveSmallIntegerField(default=100)
    public_tag_es = models.CharField(max_length=80, blank=True)
    public_tag_en = models.CharField(max_length=80, blank=True)
    public_title_es = models.CharField(max_length=160, blank=True)
    public_title_en = models.CharField(max_length=160, blank=True)
    public_description_es = models.TextField(blank=True)
    public_description_en = models.TextField(blank=True)
    public_features_es = models.TextField(blank=True, help_text="One feature per line.")
    public_features_en = models.TextField(blank=True, help_text="One feature per line.")
    public_cta_label_es = models.CharField(max_length=80, blank=True)
    public_cta_label_en = models.CharField(max_length=80, blank=True)
    public_cta_href = models.CharField(max_length=240, blank=True)
    public_cta_secondary_label_es = models.CharField(max_length=80, blank=True)
    public_cta_secondary_label_en = models.CharField(max_length=80, blank=True)
    public_cta_secondary_href = models.CharField(max_length=240, blank=True)

    class Meta:
        ordering = ["display_order", "name"]

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = slugify(self.name)
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name


class ExternalLink(models.Model):
    name = models.CharField(max_length=120)
    url = models.URLField()
    description = models.TextField(blank=True)
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="external_links", null=True, blank=True)
    service = models.ForeignKey(Service, on_delete=models.CASCADE, related_name="external_links", null=True, blank=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.CheckConstraint(
                condition=(Q(product__isnull=False, service__isnull=True) | Q(product__isnull=True, service__isnull=False)),
                name="external_link_one_target",
            ),
            models.UniqueConstraint(fields=["product", "url"], name="unique_product_external_link"),
            models.UniqueConstraint(fields=["service", "url"], name="unique_service_external_link"),
        ]

    def __str__(self):
        return self.name


class CommercialRelationship(models.Model):
    class Source(models.TextChoices):
        MANUAL = "manual", "Manual"
        OPPORTUNITY_WON = "opportunity_won", "Opportunity won"

    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name="commercial_relationships")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="commercial_relationships", null=True, blank=True)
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

    class Kind(models.TextChoices):
        NEW = "new", "New business"
        RENEWAL = "renewal", "Renewal"
        UPSELL = "upsell", "Upsell"
        RECOVERY = "recovery", "Recovery after cancellation"

    party_name = models.CharField(max_length=160)
    client = models.ForeignKey(Client, on_delete=models.SET_NULL, null=True, blank=True, related_name="opportunities")
    product = models.ForeignKey(Product, on_delete=models.PROTECT, null=True, blank=True, related_name="opportunities")
    service = models.ForeignKey(Service, on_delete=models.PROTECT, null=True, blank=True, related_name="opportunities")
    stage = models.CharField(max_length=20, choices=Stage.choices, default=Stage.NEW)
    amount = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    currency = models.CharField(max_length=3, blank=True, help_text="ISO 4217; required with an amount.")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="owned_opportunities")
    expected_close_date = models.DateField(null=True, blank=True)
    kind = models.CharField(max_length=10, choices=Kind.choices, default=Kind.NEW)
    contract = models.ForeignKey("commercial.Contract", on_delete=models.SET_NULL, null=True, blank=True, related_name="follow_on_opportunities", help_text="The contract a renewal or upsell grows from.")
    campaign = models.ForeignKey("marketing.Campaign", on_delete=models.SET_NULL, null=True, blank=True, related_name="opportunities", help_text="The marketing campaign the lead came from.")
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


class Contact(models.Model):
    """A person at a client company, separate from the company record."""

    client = models.ForeignKey(Client, on_delete=models.CASCADE, related_name="contacts")
    name = models.CharField(max_length=160)
    role = models.CharField(max_length=120, blank=True)
    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["client__name", "name"]

    def __str__(self):
        return f"{self.name} ({self.client})"


class Lead(models.Model):
    """A submitted inquiry, separate from customers and sales opportunities."""

    class Stage(models.TextChoices):
        NEW = "new", "New"
        QUALIFIED = "qualified", "Qualified"
        DISQUALIFIED = "disqualified", "Disqualified"
        CONVERTED = "converted", "Converted"

    submission_id = models.UUIDField(unique=True)
    submission_hash = models.CharField(max_length=64, blank=True)
    name = models.CharField(max_length=200)
    email = models.EmailField(max_length=254)
    company = models.CharField(max_length=200, blank=True)
    phone = models.CharField(max_length=50, blank=True)
    region = models.CharField(max_length=100, blank=True)
    operation_type = models.CharField(max_length=20, blank=True)
    site_count = models.PositiveIntegerField(null=True, blank=True)
    person_count = models.PositiveIntegerField(null=True, blank=True)
    records_system = models.CharField(max_length=200, blank=True)
    plan_interest = models.TextField(blank=True)
    product = models.ForeignKey(Product, on_delete=models.PROTECT, null=True, blank=True, related_name="leads")
    service = models.ForeignKey(Service, on_delete=models.PROTECT, null=True, blank=True, related_name="leads")
    interest = models.CharField(max_length=80, blank=True)
    declared_stage = models.CharField(max_length=80, blank=True)
    form_type = models.CharField(max_length=40)
    origin = models.CharField(max_length=255, blank=True)
    source = models.CharField(max_length=200)
    locale = models.CharField(max_length=20)
    message = models.TextField(blank=True)
    consent_at = models.DateTimeField()
    consent_version = models.CharField(max_length=80)
    stage = models.CharField(max_length=20, choices=Stage.choices, default=Stage.NEW)
    client = models.ForeignKey(Client, on_delete=models.SET_NULL, null=True, blank=True, related_name="leads")
    opportunity = models.OneToOneField(Opportunity, on_delete=models.PROTECT, null=True, blank=True, related_name="lead")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.CheckConstraint(
            condition=(Q(product__isnull=False, service__isnull=True) | Q(product__isnull=True, service__isnull=False)),
            name="lead_one_interest",
        )]

    def __str__(self):
        return f"Lead {self.pk}"


class ToolLink(models.Model):
    name = models.CharField(max_length=120, unique=True)
    url = models.URLField()
    purpose = models.TextField()
    product = models.ForeignKey(Product, on_delete=models.SET_NULL, null=True, blank=True, related_name="tool_links")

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


class AuditEvent(models.Model):
    """Append-only record of who signed in, changed data or was refused, written by os_ui.audit."""

    class Action(models.TextChoices):
        LOGIN = "login", "Signed in"
        LOGIN_FAILED = "login_failed", "Sign-in failed"
        LOGOUT = "logout", "Signed out"
        WRITE = "write", "Changed data"
        DENIED = "denied", "Access denied"
        INTEGRATION_KEY = "integration_key", "Integration signing key in use"
        INTEGRATION_AUTH = "integration_auth", "Producer refused authentication"
        ACCOUNT_DATA = "account_data", "Viewed account-level data"

    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="audit_events")
    username = models.CharField(max_length=150, help_text="Kept when the user is deleted.")
    action = models.CharField(max_length=16, choices=Action.choices)
    method = models.CharField(max_length=8, blank=True)
    path = models.CharField(max_length=512, blank=True)
    status_code = models.PositiveSmallIntegerField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.created_at:%Y-%m-%d %H:%M} {self.username} {self.action} {self.path}"

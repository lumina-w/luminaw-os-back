from django.conf import settings
from django.db import models
from django.db.models import Q


class Channel(models.TextChoices):
    BLOG = "blog", "Blog"
    LINKEDIN = "linkedin", "LinkedIn"
    INSTAGRAM = "instagram", "Instagram"
    FACEBOOK = "facebook", "Facebook"
    X = "x", "X"
    TIKTOK = "tiktok", "TikTok"
    YOUTUBE = "youtube", "YouTube"
    EMAIL = "email", "Email"
    SEARCH_ADS = "search_ads", "Search ads"
    SOCIAL_ADS = "social_ads", "Social ads"
    SEO = "seo", "Organic search"
    EVENTS = "events", "Events"
    REFERRAL = "referral", "Referral"
    OTHER = "other", "Other"


SOCIAL_CHANNELS = {Channel.LINKEDIN, Channel.INSTAGRAM, Channel.FACEBOOK, Channel.X, Channel.TIKTOK, Channel.YOUTUBE}
SOCIAL_CHANNEL_CHOICES = [(value, label) for value, label in Channel.choices if value in SOCIAL_CHANNELS]


class Campaign(models.Model):
    """A marketing push with an objective, dates, budget and the UTM campaign that attributes product sign-ups."""

    class Status(models.TextChoices):
        PLANNED = "planned", "Planned"
        ACTIVE = "active", "Active"
        PAUSED = "paused", "Paused"
        FINISHED = "finished", "Finished"

    name = models.CharField(max_length=160)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="campaigns")
    objective = models.TextField()
    channels = models.JSONField(default=list, blank=True, help_text="Channel keys the campaign runs on.")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PLANNED)
    starts_on = models.DateField()
    ends_on = models.DateField(null=True, blank=True)
    budget = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    currency = models.CharField(max_length=3, default="COP")
    utm_campaign = models.SlugField(max_length=80, blank=True, help_text="The utm_campaign value product sign-ups report in their acquisition.")
    owner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-starts_on", "name"]
        constraints = [models.UniqueConstraint(fields=["utm_campaign"], condition=~Q(utm_campaign=""), name="campaign_unique_utm")]

    def __str__(self):
        return self.name


class SocialAccount(models.Model):
    """A company or product profile on a social network and how its posts are published.

    `webhook` posts each approved item, signed, to an automation endpoint that holds the network's
    credentials (the OS never stores them); `manual` turns each due item into a task for a person."""

    class Publisher(models.TextChoices):
        MANUAL = "manual", "A person publishes it"
        WEBHOOK = "webhook", "Automation webhook"

    channel = models.CharField(max_length=12, choices=SOCIAL_CHANNEL_CHOICES)
    handle = models.CharField(max_length=120)
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="social_accounts")
    profile_url = models.URLField(max_length=300, blank=True)
    publisher = models.CharField(max_length=8, choices=Publisher.choices, default=Publisher.MANUAL)
    webhook_url = models.URLField(max_length=300, blank=True, help_text="HTTPS endpoint that publishes on the network.")
    active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["channel", "handle"]
        constraints = [models.UniqueConstraint(fields=["channel", "handle"], name="social_account_unique")]

    def __str__(self):
        return f"{self.get_channel_display()} {self.handle}"


class ContentItem(models.Model):
    """One piece of the editorial calendar. Nothing is published before it is approved."""

    class Kind(models.TextChoices):
        POST = "post", "Social post"
        ARTICLE = "article", "Article"
        EMAIL = "email", "Email"
        VIDEO = "video", "Video"
        AD = "ad", "Ad"

    class Status(models.TextChoices):
        IDEA = "idea", "Idea"
        DRAFT = "draft", "Draft"
        IN_REVIEW = "in_review", "Waiting for approval"
        APPROVED = "approved", "Approved"
        PUBLISHED = "published", "Published"
        FAILED = "failed", "Publishing failed"
        REJECTED = "rejected", "Rejected"

    campaign = models.ForeignKey(Campaign, on_delete=models.SET_NULL, null=True, blank=True, related_name="content")
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="content_items")
    channel = models.CharField(max_length=12, choices=Channel.choices)
    kind = models.CharField(max_length=8, choices=Kind.choices, default=Kind.POST)
    social_account = models.ForeignKey(SocialAccount, on_delete=models.SET_NULL, null=True, blank=True, related_name="content")
    title = models.CharField(max_length=200)
    brief = models.TextField(blank=True, help_text="What the piece must say, for whom, and the call to action.")
    body = models.TextField(blank=True)
    keyword = models.CharField(max_length=120, blank=True, help_text="Target search keyword, for articles.")
    language = models.CharField(max_length=2, default="es", choices=[("es", "Spanish"), ("en", "English")])
    scheduled_for = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.IDEA, db_index=True)
    drafted_by_agent = models.BooleanField(default=False)
    run = models.ForeignKey("work.Run", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    approved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    approved_at = models.DateTimeField(null=True, blank=True)
    review_note = models.CharField(max_length=300, blank=True)
    publish_task = models.ForeignKey("work.Task", on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    published_at = models.DateTimeField(null=True, blank=True)
    published_url = models.URLField(max_length=400, blank=True)
    external_id = models.CharField(max_length=120, blank=True)
    publish_error = models.CharField(max_length=300, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["scheduled_for", "-created_at"]

    def __str__(self):
        return self.title


class ChannelMetric(models.Model):
    """What a channel produced on one day, for a campaign or overall: reach, clicks, leads, conversions and spend."""

    date = models.DateField()
    channel = models.CharField(max_length=12, choices=Channel.choices)
    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, null=True, blank=True, related_name="metrics")
    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="channel_metrics")
    impressions = models.PositiveIntegerField(default=0)
    clicks = models.PositiveIntegerField(default=0)
    leads = models.PositiveIntegerField(default=0)
    conversions = models.PositiveIntegerField(default=0)
    spend = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    currency = models.CharField(max_length=3, default="COP")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-date", "channel"]
        constraints = [
            models.UniqueConstraint(fields=["date", "channel", "campaign"], name="channel_metric_unique"),
            models.UniqueConstraint(fields=["date", "channel"], condition=Q(campaign=None), name="channel_metric_unique_overall"),
        ]


class Keyword(models.Model):
    """A search keyword a page should rank for, with its last observed position."""

    product = models.ForeignKey("os_ui.Product", on_delete=models.SET_NULL, null=True, blank=True, related_name="keywords")
    keyword = models.CharField(max_length=160)
    language = models.CharField(max_length=2, default="es", choices=[("es", "Spanish"), ("en", "English")])
    target_url = models.URLField(max_length=400, blank=True)
    monthly_searches = models.PositiveIntegerField(null=True, blank=True)
    position = models.PositiveSmallIntegerField(null=True, blank=True, help_text="Empty when the page is not in the first 100 results.")
    previous_position = models.PositiveSmallIntegerField(null=True, blank=True)
    checked_on = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["keyword"]
        constraints = [models.UniqueConstraint(fields=["keyword", "language"], name="keyword_unique")]

    def __str__(self):
        return self.keyword

from django.apps import AppConfig


class MarketingConfig(AppConfig):
    """Marketing and social media (stage 5.1): campaigns, the editorial calendar and its content, social
    accounts and publishing, channel metrics and attribution, SEO keywords, and the marketing agent."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "marketing"

    def ready(self):
        from marketing import actions  # noqa: F401  registers the marketing agent actions

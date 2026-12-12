from django.apps import AppConfig


class ProductIntelConfig(AppConfig):
    """Product management (Phase 4): roadmaps, and per product its plans, features, versions per environment,
    active and inactive users, adoption and retention from the commercial integration replica."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "product_intel"

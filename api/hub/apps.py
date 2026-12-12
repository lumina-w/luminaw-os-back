from django.apps import AppConfig


class HubConfig(AppConfig):
    """Integration Hub: external providers Lúmina OS reads (GitHub, product sources and, later, infrastructure)."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "hub"

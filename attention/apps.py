from django.apps import AppConfig


class AttentionConfig(AppConfig):
    """The attention inbox: what waits on a person across Lúmina OS, built from the data other modules already store."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "attention"

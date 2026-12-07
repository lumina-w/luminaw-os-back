from django.apps import AppConfig


class KnowledgebaseConfig(AppConfig):
    """Business knowledge (Phase 4): one index of documentation, procedures, policies, ADRs, manuals and business
    context, ranked search for people and agents, answers with cited sources, and freshness checks."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "knowledgebase"

    def ready(self):
        from knowledgebase import actions  # noqa: F401  registers the knowledge actions

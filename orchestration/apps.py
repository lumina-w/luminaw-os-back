from django.apps import AppConfig


class OrchestrationConfig(AppConfig):
    """Business agents that run in the Lúmina OS worker on the Claude API: the orchestrator, product,
    operations and AppSec agents, and the knowledge they read."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "orchestration"

    def ready(self):
        from work.engine import DONE_HOOKS

        from orchestration import actions  # noqa: F401  registers the agent actions
        from orchestration.orchestrator import on_task_done

        if on_task_done not in DONE_HOOKS:
            DONE_HOOKS.append(on_task_done)

from django.apps import AppConfig


class ProjectsConfig(AppConfig):
    """Client projects with Scrum (stage 2.2): backlog, sprints, board, review, retrospective, deliverables,
    milestones and the per-sprint client report. Stories are Phase 1 tasks, so people and agents work them."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "projects"

    def ready(self):
        from projects import actions  # noqa: F401  registers the project actions

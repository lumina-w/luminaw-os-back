"""Register the development and QA agents of the virtual office. Idempotent: an existing agent is left as it is."""

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from api.agents import AgentSerializer
from governance.access import access_for
from governance.models import Agent
from governance.roles import Section

User = get_user_model()

AGENTS = [
    {
        "name": "QA",
        "job_title": "QA engineer",
        "avatar": "teal",
        "description": "Validates every change merged into dev: runs the suites, reviews the diff and opens a bug for the developer when something fails.",
        "department": "engineering",
        "runtime": Agent.Runtime.GITHUB,
        "github_workflow": "qa.yml",
        "github_label": "testing-qa-ready",
    },
    {
        "name": "Dev",
        "job_title": "Software developer",
        "avatar": "blue",
        "description": "Implements issues as pull requests against dev, iterates on @claude comments and fixes its own CI failures.",
        "department": "engineering",
        "runtime": Agent.Runtime.GITHUB,
        "github_workflow": "claude.yml",
        "github_label": "dev-ft-ready",
        "hands_off_to": "QA",
    },
]


class Command(BaseCommand):
    help = "Create the Dev and QA agents of the virtual office if they do not exist."

    def add_arguments(self, parser):
        parser.add_argument("--owner", help="Username of the OS owner recorded as their creator (defaults to the first owner).")

    def handle(self, *args, **options):
        owner = self._owner(options.get("owner"))
        for spec in AGENTS:
            spec = dict(spec)
            successor = spec.pop("hands_off_to", None)
            agent = Agent.objects.filter(name=spec["name"]).first()
            if agent is None:
                serializer = AgentSerializer(data={**spec, "role": "development", "sections": [Section.TECHNICAL.value], "autonomy_level": Agent.Autonomy.CONTROLLED})
                serializer.is_valid(raise_exception=True)
                agent = serializer.save(created_by=owner)
                self.stdout.write(f"Created {agent.name}")
            else:
                self.stdout.write(f"{agent.name} already exists")
            if successor and agent.hands_off_to_id is None:
                agent.hands_off_to = Agent.objects.get(name=successor)
                agent.save(update_fields=["hands_off_to"])

    def _owner(self, username):
        if username:
            user = User.objects.filter(username=username).first()
            if user is None or not access_for(user).is_owner:
                raise CommandError(f"{username} is not an OS owner.")
            return user
        for user in User.objects.filter(is_active=True).order_by("pk"):
            if access_for(user).is_owner:
                return user
        raise CommandError("No OS owner exists yet; pass --owner.")

"""Register the agents of the virtual office: the Orchestrator, Dev and QA on GitHub Actions, and one worker agent
per business department, answering from the OS worker through the Claude API. Every agent reports to the
Orchestrator, and the Orchestrator reports to the owner.

Idempotent: an existing agent keeps its settings, and a department whose capability already has a worker agent gets
no second one. Two things are applied to existing agents too: an agent with no reporting line is put under the
Orchestrator, and with --align-autonomy an agent below level 3 is set to the level of the business OS roadmap
(levels 3 and 4 are only reached and left through a promotion, so they are never touched)."""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from api.agents import AgentSerializer
from governance.access import access_for
from governance.models import Agent
from governance.roles import Section
from work.models import Department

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

# Business departments: the worker runs them with the Claude API, assisting (level 1) inside a budget.
WORKER_LIMITS = {
    "runtime": Agent.Runtime.WORKER,
    "autonomy_level": Agent.Autonomy.ASSISTANCE,
    "model": "claude-sonnet-5-5",
    "budget_per_run_usd": Decimal("0.50"),
    "budget_per_month_usd": Decimal("20.00"),
    "daily_run_limit": 30,
}
ORCHESTRATOR = {
    **WORKER_LIMITS,
    "name": "Orchestrator",
    "job_title": "Chief of staff",
    "avatar": "violet",
    "department": Department.OPERATIONS,
    "capability": Agent.Capability.ORCHESTRATOR,
    "description": (
        "Coordinates every agent: turns the owner's objectives into plans, hands each task to the agent that reports "
        "to it, follows up as tasks finish and reports the result to the owner."
    ),
    # Controlled execution: once the owner approves a plan it dispatches the tasks itself (roadmap stage 1.6).
    "autonomy_level": Agent.Autonomy.CONTROLLED,
    "model": "claude-opus-5-5",
    "budget_per_run_usd": Decimal("1.00"),
    "budget_per_month_usd": Decimal("40.00"),
    "role": "read_only",
    "sections": [Section.CATALOG.value, Section.TECHNICAL.value, Section.COMMERCIAL.value],
}
COMMERCIAL_GRANTS = {"role": "commercial", "sections": [Section.CATALOG.value, Section.COMMERCIAL.value]}
TECHNICAL_GRANTS = {"role": "development", "sections": [Section.CATALOG.value, Section.TECHNICAL.value]}
WORKERS = [
    {
        "name": "Sales",
        "job_title": "Account executive",
        "avatar": "amber",
        "department": Department.COMMERCIAL,
        "capability": Agent.Capability.COMMERCIAL,
        "description": "Qualifies inbound leads and writes to them, drafts proposals and follow-ups, and reminds renewals.",
        # Controlled execution so it sends the inbound lead emails itself (commercial/outreach.py).
        "autonomy_level": Agent.Autonomy.CONTROLLED,
        **COMMERCIAL_GRANTS,
    },
    {
        "name": "Marketing",
        "job_title": "Marketing lead",
        "avatar": "violet",
        "department": Department.MARKETING,
        "capability": Agent.Capability.MARKETING,
        "description": "Plans campaigns and the editorial calendar and drafts content for the owner to approve.",
        **COMMERCIAL_GRANTS,
    },
    {
        "name": "Support",
        "job_title": "Customer success",
        "avatar": "sky",
        "department": Department.CUSTOMER_SUCCESS,
        "capability": Agent.Capability.CUSTOMER_SUCCESS,
        "description": "Triages tickets, suggests answers, watches churn risk and onboarding.",
        **COMMERCIAL_GRANTS,
    },
    {
        "name": "Finance",
        "job_title": "Finance analyst",
        "avatar": "teal",
        "department": Department.FINANCE,
        "capability": Agent.Capability.FINANCE,
        "description": "Reads cash flow, revenue and expenses and prepares the monthly report.",
        "role": "read_only",
        "sections": [Section.CATALOG.value, Section.COMMERCIAL.value],
    },
    {
        "name": "Design",
        "job_title": "Product designer",
        "avatar": "red",
        "department": Department.DESIGN,
        "capability": Agent.Capability.DESIGN,
        "description": "Reviews design system changes and brand use across the products.",
        **TECHNICAL_GRANTS,
    },
    {
        "name": "Product",
        "job_title": "Product manager",
        "avatar": "blue",
        "department": Department.PRODUCT,
        "capability": Agent.Capability.PRODUCT,
        "description": "Shapes the backlog and roadmaps from product data and client feedback.",
        **TECHNICAL_GRANTS,
    },
    {
        "name": "Ops",
        "job_title": "Operations lead",
        "avatar": "sky",
        "department": Department.OPERATIONS,
        "capability": Agent.Capability.OPERATIONS,
        "description": "Writes the daily briefing and keeps an eye on availability, backups and incidents.",
        # Observation: it only reads and reports (roadmap stage 1.6).
        "autonomy_level": Agent.Autonomy.OBSERVATION,
        **TECHNICAL_GRANTS,
    },
]


class Command(BaseCommand):
    help = "Create the Orchestrator, Dev, QA and business department agents of the virtual office if they do not exist."

    def add_arguments(self, parser):
        parser.add_argument("--owner", help="Username of the OS owner recorded as their creator (defaults to the first owner).")
        parser.add_argument("--align-autonomy", action="store_true", help="Also set existing agents below level 3 to their roadmap level.")

    def handle(self, *args, **options):
        owner = self._owner(options.get("owner"))
        self.align = options.get("align_autonomy", False)
        orchestrator = Agent.objects.filter(runtime=Agent.Runtime.WORKER, capability=Agent.Capability.ORCHESTRATOR).first()
        if orchestrator is None:
            serializer = AgentSerializer(data={**ORCHESTRATOR, "reports_to": None})
            serializer.is_valid(raise_exception=True)
            orchestrator = serializer.save(created_by=owner)
            self.stdout.write(f"Created {orchestrator.name}")
        else:
            self.stdout.write(f"{orchestrator.name} already coordinates the agents")
            self._align(orchestrator, ORCHESTRATOR["autonomy_level"])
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
                self._align(agent, Agent.Autonomy.CONTROLLED)
            if successor and agent.hands_off_to_id is None:
                agent.hands_off_to = Agent.objects.get(name=successor)
                agent.save(update_fields=["hands_off_to"])
        for spec in WORKERS:
            existing = Agent.objects.filter(name=spec["name"]).first() or Agent.objects.filter(
                runtime=Agent.Runtime.WORKER, capability=spec["capability"]
            ).first()
            if existing is not None:
                self.stdout.write(f"{existing.name} already covers {spec['department']}")
                self._align(existing, spec.get("autonomy_level", WORKER_LIMITS["autonomy_level"]))
                continue
            serializer = AgentSerializer(data={**WORKER_LIMITS, **spec})
            serializer.is_valid(raise_exception=True)
            agent = serializer.save(created_by=owner)
            self.stdout.write(f"Created {agent.name}")
        for agent in Agent.objects.filter(reports_to=None).exclude(pk=orchestrator.pk):
            agent.reports_to = orchestrator
            agent.save(update_fields=["reports_to"])
            self.stdout.write(f"{agent.name} now reports to {orchestrator.name}")

    def _align(self, agent, level):
        if not self.align or agent.autonomy_level >= Agent.Autonomy.LIMITED or agent.autonomy_level == level:
            return
        before = agent.autonomy_level
        agent.autonomy_level = level
        agent.save(update_fields=["autonomy_level"])
        self.stdout.write(f"{agent.name}: autonomy level {before} -> {level}")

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

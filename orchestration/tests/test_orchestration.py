import hashlib
import hmac
import json
from decimal import Decimal
from types import SimpleNamespace
from unittest import mock

from django.contrib.auth import get_user_model
from django.core import mail
from django.test import TestCase, override_settings
from django.utils import timezone

from api.tests import APITestCaseBase
from governance.models import Agent
from hub import dispatch as hub_dispatch
from hub.models import Repository, SecurityAlert
from hub.tests.test_hub import APP, FakeGitHub
from infra.models import Alert
from orchestration import actions, claude, knowledge, orchestrator
from orchestration.models import Briefing, KnowledgeDocument
from os_ui.models import Product, PublishState
from work import engine
from work.models import Event, Objective, Run, Task

User = get_user_model()
JSON = "application/json"


class FakeClaude:
    """Stands in for anthropic.Anthropic: returns the queued parsed answers and records each request."""

    def __init__(self, *answers, stop_reason="end_turn", usage=(1000, 500)):
        self.answers, self.calls = list(answers), []
        self.stop_reason, self.usage = stop_reason, usage
        self.beta = SimpleNamespace(messages=SimpleNamespace(parse=self.parse))

    def parse(self, **kwargs):
        self.calls.append(kwargs)
        answer = self.answers.pop(0) if self.answers else None
        return SimpleNamespace(
            model=kwargs["model"],
            stop_reason=self.stop_reason,
            usage=SimpleNamespace(input_tokens=self.usage[0], output_tokens=self.usage[1]),
            parsed_output=answer,
        )


def worker(owner, name, capability, **fields):
    user = User.objects.create_user(username=f"agent-{name.lower().replace(' ', '-')}")
    return Agent.objects.create(user=user, name=name, runtime="worker", capability=capability, created_by=owner, **fields)


@override_settings(ANTHROPIC_API_KEY="test-key")
class ClaudeRuntimeTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username="owner", is_superuser=True)
        self.agent = worker(self.owner, "Operations", "operations", budget_per_month_usd=Decimal("1.00"))

    def test_run_records_model_tokens_cost_and_uses_fallbacks(self):
        fake = FakeClaude(actions.BriefingText(headline="All green", highlights=[], risks=[], decisions_for_the_owner=[]))
        answer, run = claude.ask(self.agent, "Brief me", actions.BriefingText, title="Briefing", client=fake)
        self.assertEqual(answer.headline, "All green")
        self.assertEqual((run.status, run.model, run.input_tokens, run.output_tokens, run.cost_usd), ("succeeded", "claude-opus-5-5", 1000, 500, Decimal("0.0140")))
        self.assertEqual((fake.calls[0]["fallbacks"], fake.calls[0]["betas"]), ("default", ["server-side-fallback-2026-07-01"]))
        self.assertIn("Operations", fake.calls[0]["system"][0]["text"])
        self.assertEqual(fake.calls[0]["system"][0]["cache_control"], {"type": "ephemeral"})

    def test_pause_budget_refusal_and_missing_key_stop_the_run(self):
        self.agent.paused = True
        self.agent.save()
        with self.assertRaisesMessage(claude.AgentRunError, "paused"):
            claude.ask(self.agent, "x", actions.BriefingText, title="x", client=FakeClaude())
        self.agent.paused = False
        self.agent.save()
        Run.objects.create(agent=self.agent, source="worker", status="succeeded", cost_usd=Decimal("1.00"))
        with self.assertRaisesMessage(claude.AgentRunError, "monthly budget"):
            claude.ask(self.agent, "x", actions.BriefingText, title="x", client=FakeClaude())
        Run.objects.all().delete()
        with self.assertRaisesMessage(claude.AgentRunError, "declined"):
            claude.ask(self.agent, "x", actions.BriefingText, title="x", client=FakeClaude(None, stop_reason="refusal"))
        self.assertEqual(Run.objects.get().status, "failed")
        with override_settings(ANTHROPIC_API_KEY=""), self.assertRaisesMessage(claude.AgentRunError, "ANTHROPIC_API_KEY"):
            claude.ask(self.agent, "x", actions.BriefingText, title="x")


@override_settings(ANTHROPIC_API_KEY="test-key", GITHUB_APP_PRIVATE_KEY="configured", GITHUB_WEBHOOK_SECRET="hook-secret", **APP)
class OrchestratorTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username="owner", is_superuser=True)
        self.product = Product.objects.create(name="OKroot", description="x", state=PublishState.ACTIVE)
        self.orchestrator = worker(self.owner, "Orchestrator", "orchestrator", autonomy_level=2)
        dev_user = User.objects.create_user(username="agent-dev")
        self.dev = Agent.objects.create(
            user=dev_user, name="Dev agent", runtime="github", autonomy_level=2, github_repository="lumina-w/okroot-back",
            github_workflow="dev-agent.yml", github_label="dev-ft-ready", department="engineering", created_by=self.owner,
            reports_to=self.orchestrator,
        )
        self.objective = Objective.objects.create(title="Export invoices as CSV", product=self.product, created_by=self.owner)

    def plan(self):
        return orchestrator.Plan(
            summary="Two steps",
            tasks=[
                orchestrator.PlannedTask(key="t1", title="Add CSV export endpoint", description="Backend", department="engineering", agent="Dev agent", acceptance_criteria=["CSV downloads"], depends_on=["t2"]),
                orchestrator.PlannedTask(key="t2", title="Add export button", description="Frontend", department="engineering", agent="Dev agent", acceptance_criteria=["Button visible"], depends_on=["t1"]),
                orchestrator.PlannedTask(key="t3", title="Announce it", description="Changelog", department="marketing", agent="Nobody", acceptance_criteria=["Posted"], depends_on=[]),
            ],
        )

    def test_objective_to_plan_to_dispatched_tasks_to_merged_pr(self):
        orchestrator.propose(self.objective, self.owner, client=FakeClaude(self.plan()))
        self.objective.refresh_from_db()
        self.assertEqual(self.objective.status, "proposed")
        tasks = self.objective.plan["tasks"]
        self.assertEqual([task["depends_on"] for task in tasks], [[], ["t1"], []])
        self.assertIsNone(tasks[2]["agent"])
        self.assertTrue(Event.objects.filter(name="objective.plan_proposed").exists())
        self.assertIsNotNone(self.objective.plan_run.cost_usd)

        real = hub_dispatch.dispatch
        with mock.patch.object(orchestrator.hub_dispatch, "dispatch", lambda task, user: real(task, user, client_factory=FakeGitHub)):
            created, dispatched = orchestrator.approve(self.objective, self.owner)
            self.assertEqual([task.title for task in dispatched], ["Add CSV export endpoint"])
            first = created["t1"]
            first.refresh_from_db()
            self.assertEqual(first.external_ref, "lumina-w/okroot-back#41")
            self.assertIn("Acceptance criteria:\n- CSV downloads", first.description)

            body = json.dumps({"action": "closed", "repository": {"full_name": "lumina-w/okroot-back"}, "pull_request": {"number": 9, "body": "Fixes #41", "merged": True, "html_url": "https://github.com/lumina-w/okroot-back/pull/9", "base": {"ref": "dev"}}}).encode()
            signature = "sha256=" + hmac.new(b"hook-secret", body, hashlib.sha256).hexdigest()
            with self.captureOnCommitCallbacks(execute=True):
                self.client.post("/api/v1/hooks/github/", body, content_type=JSON, headers={"X-GitHub-Event": "pull_request", "X-Hub-Signature-256": signature})
        first.refresh_from_db()
        second = created["t2"]
        second.refresh_from_db()
        self.assertEqual(first.status, "done")
        self.assertEqual((second.status, second.external_ref), ("in_progress", "lumina-w/okroot-back#41"))

    def test_objective_report_when_every_task_is_done(self):
        orchestrator.propose(self.objective, self.owner, client=FakeClaude(orchestrator.Plan(summary="One", tasks=[orchestrator.PlannedTask(key="t1", title="Write docs", description="", department="product", agent=None, acceptance_criteria=["Done"], depends_on=[])])))
        created, _ = orchestrator.approve(self.objective, self.owner)
        with self.captureOnCommitCallbacks(execute=True):
            engine.complete(created["t1"], self.owner)
        self.objective.refresh_from_db()
        self.assertEqual(self.objective.status, "done")
        self.assertIn("Write docs: done by", self.objective.report)

    def test_plan_only_assigns_agents_that_report_to_the_orchestrator(self):
        outsider = worker(self.owner, "Freelancer", "")
        fake = FakeClaude(orchestrator.Plan(summary="s", tasks=[
            orchestrator.PlannedTask(key="t1", title="Build", description="", department="engineering", agent="Dev agent", acceptance_criteria=["ok"], depends_on=[]),
            orchestrator.PlannedTask(key="t2", title="Write", description="", department="marketing", agent=outsider.name, acceptance_criteria=["ok"], depends_on=[]),
        ]))
        orchestrator.propose(self.objective, self.owner, client=fake)
        self.objective.refresh_from_db()
        self.assertEqual([task["agent"] for task in self.objective.plan["tasks"]], ["Dev agent", None])
        context = json.dumps(fake.calls[0], default=str)
        self.assertIn("Dev agent", context)
        self.assertNotIn("Freelancer", context)

    def test_finished_objective_is_reported_to_the_owner(self):
        orchestrator.propose(self.objective, self.owner, client=FakeClaude(orchestrator.Plan(summary="One", tasks=[orchestrator.PlannedTask(key="t1", title="Write docs", description="", department="product", agent=None, acceptance_criteria=["Done"], depends_on=[])])))
        created, _ = orchestrator.approve(self.objective, self.owner)
        with self.captureOnCommitCallbacks(execute=True):
            engine.complete(created["t1"], self.owner)
        event = Event.objects.get(name="objective.reported")
        self.assertIn("Write docs: done by", event.payload["report"])

    def test_no_orchestrator_agent_is_reported(self):
        self.orchestrator.delete()
        with self.assertRaisesMessage(claude.AgentRunError, "No worker agent"):
            orchestrator.propose(self.objective, self.owner, client=FakeClaude())


@override_settings(ANTHROPIC_API_KEY="test-key", OS_BRIEFING_EMAILS=["owner@example.com"], EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class AgentActionsTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username="owner", is_superuser=True)
        self.product = Product.objects.create(name="TerraCore", description="x", state=PublishState.ACTIVE)
        self.repo = Repository.objects.create(full_name="lumina-w/terracore-back", html_url="https://github.com/x", product=self.product, ci_status="failure")

    def test_briefing_from_facts_without_an_agent_and_emailed(self):
        briefing = actions.compose_briefing()
        self.assertIn("CI failing: lumina-w/terracore-back.", briefing.summary)
        self.assertIsNone(briefing.run)
        self.assertEqual(mail.outbox[0].to, ["owner@example.com"])
        self.assertTrue(Event.objects.filter(name="briefing.published").exists())

    def test_briefing_written_by_the_operations_agent(self):
        worker(self.owner, "Operations", "operations")
        text = actions.BriefingText(headline="CI is red on TerraCore", highlights=["2 PRs open"], risks=["Release blocked"], decisions_for_the_owner=[])
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=FakeClaude(text)):
            briefing = actions.compose_briefing()
        self.assertTrue(briefing.summary.startswith("CI is red on TerraCore"))
        self.assertEqual(Briefing.objects.count(), 1)
        self.assertEqual(briefing.run.agent.name, "Operations")

    def test_triage_raises_one_task_per_alert_and_resolves_fixed_ones(self):
        alert = SecurityAlert.objects.create(repository=self.repo, kind="dependabot", number=3, severity="critical", summary="RCE in parser", url="https://github.com/x/security/3", opened_at=timezone.now())
        SecurityAlert.objects.create(repository=self.repo, kind="dependabot", number=4, severity="low", summary="minor", url="https://github.com/x/security/4", opened_at=timezone.now())
        self.assertEqual(len(actions.triage()), 1)
        self.assertEqual(actions.triage(), [])
        ops = Alert.objects.get(kind="security")
        self.assertEqual((ops.task.department, ops.task.priority, ops.product), ("engineering", "critical", self.product))
        alert.delete()
        actions.triage()
        ops.refresh_from_db()
        self.assertIsNotNone(ops.resolved_at)

    def test_product_agent_drafts_an_issue(self):
        worker(self.owner, "Product", "product")
        draft = actions.IssueDraft(title="CSV export", body="Users need CSV", acceptance_criteria=["Download works"])
        task = engine.spawn(title="Let users export invoices", action="agents.draft_issue", params={"repository": "lumina-w/terracore-back"}, product=self.product)
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=FakeClaude(draft)):
            engine.execute(task.pk)
        task.refresh_from_db()
        self.assertEqual((task.status, task.result["draft"]["title"], task.result["published"]), ("done", "CSV export", None))
        self.assertEqual(Run.objects.filter(source="worker").count(), 1)


@override_settings(GITHUB_APP_PRIVATE_KEY="configured", **APP)
class KnowledgeTests(TestCase):
    def test_index_reads_docs_repos_and_guides_and_search_finds_them(self):
        Repository.objects.create(full_name="lumina-w/luminaw-docs", html_url="https://github.com/x", default_branch="main")
        Repository.objects.create(full_name="lumina-w/okroot-back", html_url="https://github.com/y", default_branch="dev")

        class DocsGitHub(FakeGitHub):
            def tree(self, repo, ref):
                return ["git-flow.md", "logo.png"]

            def file_text(self, repo, path, ref=None):
                return (f"# {path}\nBranches start from dev.", f"sha-{path}")

        self.assertEqual(knowledge.index(client_factory=DocsGitHub), 2)
        self.assertEqual(set(KnowledgeDocument.objects.values_list("kind", flat=True)), {"docs", "guide"})
        self.assertEqual(knowledge.index(client_factory=DocsGitHub), 0)
        self.assertEqual(knowledge.search("branches dev").count(), 2)


@override_settings(ANTHROPIC_API_KEY="test-key")
class OrchestrationAPITests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.owner = self._make_user("owner-orch", "os-owner")

    def test_plan_and_approve_through_the_api(self):
        worker(self.owner, "Orchestrator", "orchestrator")
        objective = Objective.objects.create(title="Launch billing", created_by=self.owner)
        plan = orchestrator.Plan(summary="s", tasks=[orchestrator.PlannedTask(key="t1", title="Do it", description="", department="product", agent=None, acceptance_criteria=["ok"], depends_on=[])])
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=FakeClaude(plan)):
            response = self.client.post(f"/api/v1/objectives/{objective.pk}/plan/", {}, content_type=JSON)
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["status"], "proposed")
        approved = self.client.post(f"/api/v1/objectives/{objective.pk}/approve-plan/", {}, content_type=JSON).json()
        self.assertEqual((approved["tasks"], approved["objective"]["status"]), (1, "running"))
        self.assertEqual(self.client.post(f"/api/v1/objectives/{objective.pk}/approve-plan/", {}, content_type=JSON).status_code, 409)

    def test_plan_without_agent_is_a_conflict_and_briefings_are_listed(self):
        objective = Objective.objects.create(title="x", created_by=self.owner)
        self.assertEqual(self.client.post(f"/api/v1/objectives/{objective.pk}/plan/", {}, content_type=JSON).status_code, 409)
        self.assertEqual(self.client.post("/api/v1/briefings/compose/", {}, content_type=JSON).status_code, 201)
        self.assertEqual(len(self.client.get("/api/v1/briefings/").json()), 1)

    def test_publish_issue_draft(self):
        task = engine.spawn(title="Idea")
        Task.objects.filter(pk=task.pk).update(result={"repository": "lumina-w/okroot-back", "draft": {"title": "CSV export", "body": "Why", "acceptance_criteria": ["Works"]}, "published": None})
        with override_settings(GITHUB_APP_PRIVATE_KEY="configured", **APP), mock.patch("api.orchestration.github.GitHubClient", FakeGitHub):
            response = self.client.post(f"/api/v1/tasks/{task.pk}/publish-issue/", {}, content_type=JSON)
        self.assertEqual(response.status_code, 200, response.content)
        self.assertIn("Acceptance criteria", FakeGitHub.instances[-1].issues[0]["body"])
        self.assertEqual(response.json()["evidence"][-1]["label"], "Issue #41")

    def test_knowledge_search_needs_the_technical_section(self):
        KnowledgeDocument.objects.create(repository="lumina-w/luminaw-docs", path="git-flow.md", kind="docs", sha="a", title="Git flow", content="Branches start from dev.")
        self.assertEqual(self.client.get("/api/v1/knowledge/?q=branches").json()["results"][0]["path"], "git-flow.md")
        self._make_user("seller", "os-commercial", sections=["catalog", "commercial"])
        self.assertEqual(self.client.get("/api/v1/knowledge/").status_code, 403)

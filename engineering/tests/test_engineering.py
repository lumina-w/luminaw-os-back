from unittest import mock

from django.test import override_settings
from django.utils import timezone

from commercial.tests.test_commercial import CommercialCycleBase
from engineering import actions, services
from engineering.models import ArchitectureProposal, Deployment, Release, StandardsResult, StandardsRule, TechDebt, TestSnapshot
from hub import sync
from hub.models import Dependency, Repository
from hub.tests.test_hub import APP, FakeGitHub
from infra.models import Alert, DesignSystem
from orchestration import claude
from orchestration.tests.test_orchestration import FakeClaude, worker
from work.models import Objective, Task

JSON = "application/json"
GITHUB = {"GITHUB_APP_PRIVATE_KEY": "configured", **APP}


class PlatformBase(CommercialCycleBase):
    """The owner logged in, a seller and a read-only reader, and one synced repository."""

    def setUp(self):
        super().setUp()
        self.reader = self._make_user("reader", "os-read-only")
        self.login(self.owner)
        self.repo = Repository.objects.create(full_name="lumina-w/okroot-back", html_url="https://github.com/lumina-w/okroot-back", default_branch="dev", product=self.product)

    def patch(self, url, data):
        return self.client.patch(url, data, content_type=JSON)


@override_settings(**GITHUB)
class HistoryTests(PlatformBase):
    def test_the_sync_keeps_releases_deployments_and_the_test_trend(self):
        self.assertEqual(sync.sync_github(client_factory=FakeGitHub), 1)
        release, deployment = Release.objects.get(), Deployment.objects.get()
        self.assertEqual((release.tag, release.notes), ("v1.4.0", "Billing"))
        self.assertEqual((deployment.environment, deployment.status, deployment.creator), ("production", "success", "deployer"))
        snapshot = TestSnapshot.objects.get()
        self.assertEqual((snapshot.total, snapshot.passed, snapshot.failed, snapshot.failing), (2, 1, 1, ["lint"]))
        row = self.client.get("/api/v1/engineering/history/").json()[0]
        self.assertEqual((row["latest_release"]["tag"], row["environments"]["production"]["status"], row["tests"][0]["failed"]), ("v1.4.0", "success", 1))

    def test_a_reader_reads_and_a_salesperson_does_not(self):
        self.login(self.reader)
        self.assertEqual(self.client.get("/api/v1/engineering/releases/").status_code, 200)
        self.assertEqual(self.post("/api/v1/engineering/debt/", {"title": "x"}).status_code, 403)
        self.login(self.seller)
        self.assertEqual(self.client.get("/api/v1/engineering/history/").status_code, 403)


@override_settings(**GITHUB)
class StandardsTests(PlatformBase):
    def setUp(self):
        super().setUp()
        self.fake = FakeGitHub()
        self.fake.files = {
            ("lumina-w/okroot-back", "CLAUDE.md"): ("# guide", "sha-guide"),
            ("lumina-w/okroot-back", ".commitlintrc.json"): ("{}", "sha-old"),
            ("lumina-w/agents", ".commitlintrc.json"): ("{}", "sha-canonical"),
        }
        self.factory = lambda: self.fake

    def rule(self, **fields):
        return self.post("/api/v1/engineering/standards-rules/", fields)

    def test_rules_are_checked_and_drift_raises_an_alert_that_clears(self):
        self.assertEqual(self.rule(name="Guide", kind="file", path="CLAUDE.md").status_code, 201)
        self.assertEqual(self.rule(name="Commitlint", kind="same_as", path=".commitlintrc.json", reference_repository="lumina-w/agents").status_code, 201)
        self.assertEqual(self.rule(name="w-ui", kind="package", package="@lumina-w/w-ui").status_code, 201)
        self.assertEqual(self.rule(name="Broken", kind="same_as", path="x").status_code, 400)
        DesignSystem.objects.create(name="w-ui", package="@lumina-w/w-ui", latest_version="3.0.0")
        Dependency.objects.create(repository=self.repo, name="@lumina-w/w-ui", version="^2.0.0")
        self.assertEqual(services.check_standards(client_factory=self.factory), 3)
        results = {result.rule.name: result for result in StandardsResult.objects.select_related("rule")}
        self.assertTrue(results["Guide"].passed)
        self.assertEqual(results["Commitlint"].detail, ".commitlintrc.json differs from lumina-w/agents.")
        self.assertEqual(results["w-ui"].detail, "@lumina-w/w-ui ^2.0.0, latest 3.0.0.")
        self.assertEqual(Alert.objects.filter(kind="standards", resolved_at=None).count(), 2)

        self.fake.files[("lumina-w/okroot-back", ".commitlintrc.json")] = ("{}", "sha-canonical")
        Dependency.objects.filter(repository=self.repo).update(version="3.0.0")
        services.check_standards(client_factory=self.factory)
        self.assertEqual(Alert.objects.filter(kind="standards", resolved_at=None).count(), 0)
        self.assertEqual(self.client.get(f"/api/v1/engineering/history/").json()[0]["standards"], {"passed": 3, "failed": 0})

    def test_a_rule_scoped_to_other_repositories_is_skipped(self):
        StandardsRule.objects.create(name="Only page", kind="file", path="README.md", repositories=["lumina-w/okroot-page"])
        self.assertEqual(services.check_standards(client_factory=self.factory), 0)


class TechDebtTests(PlatformBase):
    def test_debt_becomes_an_engineering_task_once(self):
        created = self.post("/api/v1/engineering/debt/", {"title": "Split the billing module", "repository": self.repo.pk, "product": self.product.pk, "impact": "high", "status": "resolved"}).json()
        self.assertEqual(created["status"], "open")
        planned = self.post(f"/api/v1/engineering/debt/{created['id']}/plan/").json()
        task = Task.objects.get(pk=planned["task"])
        self.assertEqual((planned["status"], task.department, task.priority), ("planned", "engineering", "high"))
        self.assertEqual(self.post(f"/api/v1/engineering/debt/{created['id']}/plan/").status_code, 409)
        self.assertEqual(self.post(f"/api/v1/engineering/debt/{created['id']}/resolve/").json()["status"], "resolved")
        self.assertEqual(self.client.get("/api/v1/engineering/history/").json()[0]["open_debt"], 0)


@override_settings(ANTHROPIC_API_KEY="test-key")
class ArchitectureTests(PlatformBase):
    def setUp(self):
        super().setUp()
        self.objective = Objective.objects.create(title="Multi-currency billing", description="Charge in USD and COP", created_by=self.owner)
        self.proposal = self.post("/api/v1/engineering/proposals/", {"title": "Currency handling", "request": "How to store money in two currencies", "objective": self.objective.pk}).json()

    def draft(self, answer):
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=FakeClaude(answer)):
            return self.post(f"/api/v1/engineering/proposals/{self.proposal['id']}/draft/").json()

    def test_the_agent_drafts_and_the_owner_accepts_an_adr(self):
        worker(self.owner, "Architect", "architecture")
        answer = actions.ProposalText(context="Two currencies", proposal="Money value object", decision="Store minor units with currency", alternatives=["Floats"], consequences="Conversions at read time")
        self.assertEqual(self.draft(answer)["status"], "done")
        item = ArchitectureProposal.objects.get()
        self.assertEqual((item.status, item.written_by_agent), ("draft", True))
        self.assertEqual(self.patch(f"/api/v1/engineering/proposals/{item.pk}/", {"decision": "Store minor units and the currency"}).status_code, 200)
        accepted = self.post(f"/api/v1/engineering/proposals/{item.pk}/accept/").json()
        self.assertEqual((accepted["status"], accepted["adr_number"]), ("accepted", 1))
        self.assertTrue(accepted["adr"].startswith("# ADR 0001: Currency handling"))
        self.assertIn("- Floats", accepted["adr"])
        self.assertEqual(self.post(f"/api/v1/engineering/proposals/{item.pk}/reject/").status_code, 409)
        self.assertEqual(self.post(f"/api/v1/engineering/proposals/{item.pk}/draft/").status_code, 409)
        self.assertEqual(self.patch(f"/api/v1/engineering/proposals/{item.pk}/", {"decision": "x"}).status_code, 400)

    def test_without_an_architecture_agent_the_request_stays_requested(self):
        answer = self.post(f"/api/v1/engineering/proposals/{self.proposal['id']}/draft/").json()
        self.assertEqual((answer["status"], answer["error"]), ("failed", "No worker agent has this capability yet. Register one in AI agents."))
        self.assertEqual(ArchitectureProposal.objects.get().status, "requested")

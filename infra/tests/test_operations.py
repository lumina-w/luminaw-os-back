from datetime import timedelta
from unittest import mock

from django.test import override_settings
from django.utils import timezone

from engineering.tests.test_engineering import GITHUB, PlatformBase
from hub.tests.test_hub import FakeGitHub
from infra import checks, operations
from infra.models import Alert, DeployRequest, DeployWorkflow, Resource, ResourceCheck, RestoreDrill
from infra.tests.test_platform import transport
from orchestration.tests.test_orchestration import worker
from work.models import Event, Task


class AvailabilityAndBackupTests(PlatformBase):
    def setUp(self):
        super().setUp()
        self.site = Resource.objects.create(product=self.product, kind="service", name="okroot.co", url="https://okroot.example/")
        self.backup = Resource.objects.create(product=self.product, kind="backup", name="Database backup", backup_every_hours=24, restore_drill_every_days=90, monitored=False)

    def test_checks_are_kept_and_give_uptime_and_response_time(self):
        checks.run_frequent(transport=transport({"okroot.example": (200, {})}))
        checks.run_frequent(transport=transport({"okroot.example": (503, {})}))
        self.assertEqual(ResourceCheck.objects.filter(resource=self.site).count(), 2)
        now = timezone.now()
        for minutes, ms in ((30, 100), (20, 200), (10, 300)):
            ResourceCheck.objects.create(resource=self.site, checked_at=now - timedelta(minutes=minutes), status="up", response_ms=ms)
        ResourceCheck.objects.create(resource=self.site, checked_at=now - timedelta(days=10), status="down")
        result = operations.availability(self.site, now)
        self.assertEqual((result["day"], result["checks_month"]), (80.0, 6))
        self.assertEqual(result["month"], round(4 * 100 / 6, 2))
        row = next(item for item in self.client.get("/api/v1/platform/availability/").json() if item["id"] == self.site.pk)
        self.assertEqual(row["availability"]["day"], 80.0)
        ResourceCheck.objects.create(resource=self.site, checked_at=now - timedelta(days=91), status="up")
        checks.run_daily(transport=transport({}))
        self.assertFalse(ResourceCheck.objects.filter(checked_at__lt=now - timedelta(days=90)).exists())

    def test_a_missing_backup_and_an_overdue_drill_raise_alerts_that_clear(self):
        checks.check_backups(timezone.now())
        self.assertEqual(Alert.objects.filter(kind="backup", resolved_at=None).count(), 2)
        self.assertEqual(self.post(f"/api/v1/platform/resources/{self.backup.pk}/backup-done/").status_code, 200)
        drill = self.post("/api/v1/platform/restore-drills/", {"resource": self.backup.pk, "outcome": "passed", "duration_minutes": 12})
        self.assertEqual((drill.status_code, drill.json()["performed_by_name"]), (201, "Alex Rivera"))
        checks.check_backups(timezone.now())
        self.assertEqual(Alert.objects.filter(kind="backup", resolved_at=None).count(), 0)
        state = operations.backup_state(Resource.objects.get(pk=self.backup.pk))
        self.assertEqual((state["backup_ok"], state["last_drill"]["outcome"]), (True, "passed"))

    def test_observability_links_belong_to_a_product(self):
        created = self.post("/api/v1/platform/observability/", {"product": self.product.pk, "resource": self.site.pk, "kind": "logs", "label": "Logs", "url": "https://logs.example"})
        self.assertEqual(created.status_code, 201)
        self.assertEqual(len(self.client.get(f"/api/v1/platform/observability/?product={self.product.pk}").json()), 1)


@override_settings(**GITHUB)
class DeployTests(PlatformBase):
    def setUp(self):
        super().setUp()
        self.fake = FakeGitHub()
        patcher = mock.patch("infra.devops.github.GitHubClient", return_value=self.fake)
        patcher.start()
        self.addCleanup(patcher.stop)
        self.staging = DeployWorkflow.objects.create(repository=self.repo, name="Deploy staging", workflow_file="cd.yml", environment="staging", default_ref="stg")
        self.production = DeployWorkflow.objects.create(repository=self.repo, name="Deploy production", workflow_file="cd.yml", environment="production", default_ref="main", inputs={"target": "prod"})

    def request(self, workflow, **data):
        return self.post("/api/v1/platform/deploys/", {"workflow": workflow.pk, **data})

    def test_staging_runs_at_once_through_a_controlled_devops_agent(self):
        worker(self.owner, "DevOps", "devops", autonomy_level=2)
        answer = self.request(self.staging).json()
        self.assertEqual((answer["status"], answer["deploy"]["status"], answer["deploy"]["ref"]), ("done", "dispatched", "stg"))
        self.assertEqual(self.fake.dispatched, [{"repo": "lumina-w/okroot-back", "workflow": "cd.yml", "ref": "stg", "inputs": {}}])
        self.assertTrue(Event.objects.filter(name="deploy.dispatched").exists())

    def test_production_waits_for_the_owners_specific_approval(self):
        worker(self.owner, "DevOps", "devops", autonomy_level=2)
        created = self.request(self.production, ref="v1.4.0", reason="Release 1.4.0")
        self.assertEqual((created.status_code, created.json()["status"]), (201, "pending"))
        self.assertEqual(self.fake.dispatched, [])
        self.assertTrue(Event.objects.filter(name="deploy.requested").exists())
        self.login(self.reader)
        self.assertEqual(self.post(f"/api/v1/platform/deploys/{created.json()['id']}/approve/").status_code, 403)
        self.login(self.owner)
        answer = self.post(f"/api/v1/platform/deploys/{created.json()['id']}/approve/").json()
        self.assertEqual(answer["deploy"]["status"], "dispatched")
        self.assertEqual(self.fake.dispatched[0]["inputs"], {"target": "prod"})
        self.assertEqual(self.post(f"/api/v1/platform/deploys/{created.json()['id']}/approve/").status_code, 409)

    def test_an_agent_below_controlled_execution_does_not_deploy(self):
        worker(self.owner, "DevOps", "devops", autonomy_level=1)
        answer = self.request(self.staging).json()
        self.assertEqual((answer["status"], answer["error"], answer["deploy"]["status"]), ("failed", "The DevOps agent needs controlled execution (level 2) to deploy.", "failed"))
        self.assertEqual(self.fake.dispatched, [])

    def test_a_rejected_or_inactive_workflow_never_runs(self):
        created = self.request(self.production).json()
        self.assertEqual(self.post(f"/api/v1/platform/deploys/{created['id']}/reject/").json()["status"], "rejected")
        self.staging.active = False
        self.staging.save()
        self.assertEqual(self.request(self.staging).status_code, 409)
        self.assertEqual(self.post("/api/v1/platform/deploy-workflows/", {"repository": self.repo.pk, "name": "x", "workflow_file": "../cd.yml", "environment": "staging"}).status_code, 400)  # allow-parent-path: a traversal the API must reject
        self.assertEqual(DeployRequest.objects.filter(status="dispatched").count(), 0)
        self.assertFalse(Task.objects.filter(action="devops.dispatch").exists())

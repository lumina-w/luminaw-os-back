import hashlib
import hmac
import json
from datetime import timedelta
from unittest import mock

import httpx
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from django.utils import timezone

from api.tests import APITestCaseBase
from governance.models import Agent, AgentControl, ChangeRecord
from hub import dispatch, github, runs, sync
from hub.models import Dependency, Integration, PullRequest, Repository, SecurityAlert
from integrations.models import ProductSource
from os_ui.models import Product, PublishState
from work import engine
from work.models import Event, Run, Task

User = get_user_model()
JSON = "application/json"


def rsa_pem():
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    return key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()).decode()


APP = {"GITHUB_APP_ID": "123", "GITHUB_APP_INSTALLATION_ID": "456"}


class FakeGitHub:
    """Answers like the GitHub API for one repository and records writes."""

    instances = []

    def __init__(self):
        self.issues, self.labels, self.cancelled, self.dispatched, self.comments = [], [], [], [], []
        self.files = {}  # (repo, path) -> (text, sha)
        self.rate_remaining, self.rate_reset = 4990, timezone.now() + timedelta(hours=1)
        FakeGitHub.instances.append(self)

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def repositories(self):
        return [
            {
                "full_name": "lumina-w/okroot-back",
                "html_url": "https://github.com/lumina-w/okroot-back",
                "default_branch": "dev",
                "private": True,
                "archived": False,
                "open_issues_count": 5,
            }
        ]

    def open_pulls(self, repo):
        return [
            {
                "number": 7,
                "title": "feat(api): add billing",
                "user": {"login": "dev"},
                "html_url": "https://github.com/lumina-w/okroot-back/pull/7",
                "draft": False,
                "base": {"ref": "dev"},
                "created_at": "2026-12-01T10:00:00Z",
                "updated_at": "2026-12-02T10:00:00Z",
            }
        ]

    def check_runs(self, repo, ref):
        return [{"name": "tests", "status": "completed", "conclusion": "success"}, {"name": "lint", "status": "completed", "conclusion": "failure"}]

    def latest_release(self, repo):
        return {"tag_name": "v1.4.0", "published_at": "2026-11-30T10:00:00Z"}

    def releases(self, repo, limit=30):
        return [{"tag_name": "v1.4.0", "name": "1.4.0", "html_url": f"https://github.com/{repo}/releases/tag/v1.4.0", "prerelease": False, "body": "Billing", "published_at": "2026-11-30T10:00:00Z"}]

    def deployments(self, repo, limit=30):
        return [{"id": 900, "environment": "production", "ref": "main", "sha": "abc123", "creator": {"login": "deployer"}, "created_at": "2026-12-01T10:00:00Z", "updated_at": "2026-12-01T10:05:00Z"}]

    def deployment_status(self, repo, deployment_id):
        return {"state": "success", "environment_url": "https://okroot.example", "updated_at": "2026-12-01T10:05:00Z"}

    def tree(self, repo, ref):
        return [path for (name, path) in self.files if name == repo]

    def file_text(self, repo, path, ref=None):
        return self.files.get((repo, path))

    def dispatch_workflow(self, repo, workflow, ref, inputs=None):
        self.dispatched.append({"repo": repo, "workflow": workflow, "ref": ref, "inputs": inputs or {}})

    def alerts(self, repo, kind):
        if kind == "dependabot":
            return [
                {
                    "number": 3,
                    "html_url": "https://github.com/lumina-w/okroot-back/security/dependabot/3",
                    "created_at": "2026-11-20T10:00:00Z",
                    "security_advisory": {"severity": "critical", "summary": "Prototype pollution in lodash"},
                }
            ]
        return None

    def package_json(self, repo):
        return {"dependencies": {"@lumina-w/w-ui": "2.0.0"}, "devDependencies": {"vitest": "^3.0.0"}}

    def graphql(self, query, variables):
        return {"repository": {"pullRequests": {"nodes": []}, "issues": {"nodes": []}}}

    def ensure_label(self, repo, name, color="5319e7"):
        self.labels.append((repo, name))

    def create_issue(self, repo, title, body, labels=()):
        self.issues.append({"repo": repo, "title": title, "body": body, "labels": list(labels)})
        return {"number": 41, "html_url": f"https://github.com/{repo}/issues/41"}

    workflow_runs = {}  # run id -> payload GitHub answers for it

    def workflow_run(self, repo, run_id):
        return FakeGitHub.workflow_runs[str(run_id)]

    def cancel_workflow_run(self, repo, run_id):
        self.cancelled.append((repo, run_id))

    def create_comment(self, repo, number, body):
        self.comments.append((repo, number, body))
        return {"id": 1}


def make_agent(owner, **fields):
    user = User.objects.create_user(username=f"agent-{fields.get('name', 'dev')}".lower().replace(" ", "-"))
    defaults = {
        "name": "Dev agent",
        "runtime": Agent.Runtime.GITHUB,
        "github_repository": "lumina-w/okroot-back",
        "github_workflow": "dev-agent.yml",
        "github_label": "dev-ft-ready",
    }
    defaults.update(fields)
    return Agent.objects.create(user=user, created_by=owner, **defaults)


@override_settings(GITHUB_APP_PRIVATE_KEY="configured", **APP)
class SyncTests(TestCase):
    def test_github_snapshot_records_repos_prs_ci_alerts_dependencies_and_rate_limit(self):
        self.assertEqual(sync.sync_github(client_factory=FakeGitHub), 1)
        repo = Repository.objects.get()
        self.assertEqual((repo.ci_status, repo.open_pr_count, repo.open_issue_count, repo.latest_release), ("failure", 1, 4, "v1.4.0"))
        self.assertEqual(PullRequest.objects.get().title, "feat(api): add billing")
        alert = SecurityAlert.objects.get()
        self.assertEqual((alert.kind, alert.severity), ("dependabot", "critical"))
        self.assertEqual(Dependency.objects.get(name="@lumina-w/w-ui").version, "2.0.0")
        self.assertTrue(Dependency.objects.get(name="vitest").dev)
        integration = Integration.objects.get(kind=Integration.Kind.GITHUB)
        self.assertEqual((integration.health, integration.rate_limit_remaining), ("ok", 4990))
        self.assertTrue(integration.activity.filter(action="sync", ok=True).exists())

    @override_settings(GITHUB_APP_ID="")
    def test_unconfigured_github_is_reported_not_raised(self):
        self.assertIsNone(sync.sync_github(client_factory=FakeGitHub))
        self.assertEqual(Integration.objects.get(kind="github").health, "unconfigured")

    def test_product_sources_become_integrations(self):
        product = Product.objects.create(name="Mikairo", description="x", state=PublishState.ACTIVE)
        ProductSource.objects.create(slug="mikairo", name="Mikairo", base_url="https://example.test", product=product, enabled=False)
        sync.sync_product_sources()
        integration = Integration.objects.get(kind=Integration.Kind.PRODUCT)
        self.assertEqual((integration.product, integration.health, integration.enabled), (product, "unconfigured", False))


class ClientTests(TestCase):
    def test_installation_token_and_rate_limit_headers(self):
        seen = []

        def handler(request):
            seen.append((request.method, request.url.path, request.headers.get("authorization", "")[:7]))
            if request.url.path.endswith("/access_tokens"):
                return httpx.Response(201, json={"token": "installation", "expires_at": "2099-01-01T00:00:00Z"})
            return httpx.Response(200, json={"total_count": 0, "repositories": []}, headers={"x-ratelimit-remaining": "4999", "x-ratelimit-reset": "4102444800"})

        with override_settings(GITHUB_APP_PRIVATE_KEY=rsa_pem(), **APP):
            with github.GitHubClient(transport=httpx.MockTransport(handler)) as client:
                self.assertEqual(client.repositories(), [])
                client.repositories()
        self.assertEqual([call[1] for call in seen], ["/app/installations/456/access_tokens", "/installation/repositories", "/installation/repositories"])
        self.assertEqual(client.rate_remaining, 4999)


@override_settings(GITHUB_APP_PRIVATE_KEY="configured", GITHUB_WEBHOOK_SECRET="hook-secret", **APP)
class DispatchAndWebhookTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username="owner", is_superuser=True)
        self.agent = make_agent(self.owner)
        self.task = engine.spawn(title="Add billing export", description="CSV of invoices", assignee=self.agent.user)

    def test_dispatch_opens_labelled_issue_and_queues_a_run(self):
        run = dispatch.dispatch(self.task, self.owner, client_factory=FakeGitHub)
        fake = FakeGitHub.instances[-1]
        self.assertEqual(fake.issues[0]["labels"], ["dev-ft-ready"])
        self.assertIn(f"Lúmina OS task #{self.task.pk}", fake.issues[0]["body"])
        self.task.refresh_from_db()
        self.assertEqual((self.task.status, self.task.external_ref), ("in_progress", "lumina-w/okroot-back#41"))
        self.assertEqual((run.source, run.status, run.agent), ("github", "queued", self.agent))
        self.assertTrue(Event.objects.filter(name="agent.dispatched").exists())

    def test_paused_agent_or_global_pause_blocks_dispatch(self):
        self.agent.paused = True
        self.agent.save()
        with self.assertRaisesMessage(dispatch.AgentUnavailable, "This agent is paused."):
            dispatch.dispatch(self.task, self.owner, client_factory=FakeGitHub)
        self.agent.paused = False
        self.agent.save()
        AgentControl.objects.update_or_create(pk=1, defaults={"paused": True})
        with self.assertRaisesMessage(dispatch.AgentUnavailable, "All agents are paused."):
            dispatch.dispatch(self.task, self.owner, client_factory=FakeGitHub)
        self.assertFalse(Run.objects.exists())

    def post_hook(self, event, payload, secret="hook-secret"):
        body = json.dumps(payload).encode()
        signature = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
        return self.client.post("/api/v1/hooks/github/", body, content_type=JSON, headers={"X-GitHub-Event": event, "X-Hub-Signature-256": signature})

    def workflow(self, status, conclusion=None):
        return {
            "repository": {"full_name": "lumina-w/okroot-back"},
            "workflow_run": {
                "id": 9001,
                "path": ".github/workflows/dev-agent.yml",
                "name": "Dev agent",
                "display_title": "Add billing export",
                "status": status,
                "conclusion": conclusion,
                "html_url": "https://github.com/lumina-w/okroot-back/actions/runs/9001",
                "run_started_at": "2026-12-04T10:00:00Z",
                "updated_at": "2026-12-04T10:05:00Z",
            },
        }

    def test_bad_signature_is_refused(self):
        response = self.post_hook("workflow_run", self.workflow("in_progress"), secret="wrong")
        self.assertEqual(response.status_code, 401)

    def test_workflow_runs_of_the_agent_update_the_dispatched_run(self):
        dispatched = dispatch.dispatch(self.task, self.owner, client_factory=FakeGitHub)
        self.assertEqual(self.post_hook("workflow_run", self.workflow("in_progress")).status_code, 200)
        dispatched.refresh_from_db()
        self.assertEqual((dispatched.external_id, dispatched.status), ("9001", "running"))
        self.post_hook("workflow_run", self.workflow("completed", "success"))
        dispatched.refresh_from_db()
        self.assertEqual((dispatched.status, dispatched.duration_ms), ("succeeded", 300000))
        self.assertEqual(Run.objects.count(), 1)
        self.assertEqual(Event.objects.filter(name="agent.run_finished").count(), 1)

    def test_workflow_of_no_agent_is_ignored(self):
        payload = self.workflow("completed", "success")
        payload["workflow_run"]["path"] = ".github/workflows/ci.yml"
        self.assertIn("ignored", self.post_hook("workflow_run", payload).json())
        self.assertFalse(Run.objects.exists())

    def test_merged_pull_request_closes_the_dispatched_task(self):
        dispatch.dispatch(self.task, self.owner, client_factory=FakeGitHub)
        pr = {
            "action": "closed",
            "repository": {"full_name": "lumina-w/okroot-back"},
            "pull_request": {"number": 50, "body": "Closes #41", "merged": True, "html_url": "https://github.com/lumina-w/okroot-back/pull/50", "base": {"ref": "dev"}},
        }
        self.post_hook("pull_request", pr)
        self.task.refresh_from_db()
        self.assertEqual(self.task.status, "done")
        self.assertIn({"label": "PR #50", "url": "https://github.com/lumina-w/okroot-back/pull/50"}, self.task.evidence)
        self.assertTrue(Event.objects.filter(name="github.pull_request_merged").exists())

    def test_cancel_a_github_run_calls_the_api_and_intervene_appends(self):
        dispatched = dispatch.dispatch(self.task, self.owner, client_factory=FakeGitHub)
        self.post_hook("workflow_run", self.workflow("in_progress"))
        dispatched.refresh_from_db()
        runs.intervene(dispatched, self.owner, "Use the existing CSV helper", client_factory=FakeGitHub)
        self.assertEqual(FakeGitHub.instances[-1].comments[0][:2], ("lumina-w/okroot-back", 41))
        runs.cancel(dispatched, self.owner, client_factory=FakeGitHub)
        self.assertEqual(FakeGitHub.instances[-1].cancelled, [("lumina-w/okroot-back", "9001")])
        dispatched.refresh_from_db()
        self.assertTrue(dispatched.cancel_requested)
        self.assertEqual(dispatched.interventions[0]["text"], "Use the existing CSV helper")


@override_settings(GITHUB_APP_PRIVATE_KEY="configured", **APP)
class AgentCenterAPITests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.owner = self._make_user("owner-center", "os-owner")

    def create_agent(self, **overrides):
        payload = {
            "name": "Docs sync",
            "role": "read_only",
            "sections": ["catalog"],
            "runtime": "github",
            "github_workflow": "docs-sync.yml",
            "autonomy_level": 1,
            "budget_per_month_usd": "20.00",
            "tools": ["work.check_overdue"],
        }
        payload.update(overrides)
        return self.client.post("/api/v1/agents/", payload, content_type=JSON)

    def test_agent_specification_is_validated_and_editable(self):
        self.assertEqual(self.create_agent(tools=["shell.exec"]).status_code, 400)
        self.assertEqual(self.create_agent(github_workflow="").status_code, 400)
        created = self.create_agent()
        self.assertEqual(created.status_code, 201, created.content)
        body = created.json()
        self.assertEqual((body["runtime"], body["autonomy_level"], body["indicators"]["runs"]), ("github", 1, 0))
        updated = self.client.patch(f"/api/v1/agents/{body['id']}/", {"instructions": "Keep docs true", "role": "owner"}, content_type=JSON)
        self.assertEqual(updated.status_code, 200, updated.content)
        self.assertEqual((updated.json()["instructions"], updated.json()["role"]), ("Keep docs true", "read_only"))

    def test_pause_resume_and_global_pause(self):
        agent_id = self.create_agent().json()["id"]
        self.assertTrue(self.client.post(f"/api/v1/agents/{agent_id}/pause/", {}, content_type=JSON).json()["paused"])
        self.assertFalse(self.client.post(f"/api/v1/agents/{agent_id}/resume/", {}, content_type=JSON).json()["paused"])
        self.assertTrue(self.client.post("/api/v1/agents/control/", {"paused": True}, content_type=JSON).json()["paused"])
        self.assertTrue(self.client.get("/api/v1/agents/control/").json()["paused"])
        self.assertTrue(ChangeRecord.objects.filter(object_type="agents", note="Global pause").exists())

    def test_dispatch_endpoint_refuses_a_paused_agent(self):
        agent = make_agent(self.owner, paused=True)
        task = engine.spawn(title="Fix login", assignee=agent.user)
        response = self.client.post(f"/api/v1/tasks/{task.pk}/dispatch/", {}, content_type=JSON)
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json()["detail"], "This agent is paused.")

    def test_runs_filter_by_agent_and_show_cost(self):
        agent = make_agent(self.owner)
        Run.objects.create(agent=agent, source="worker", status="succeeded", model="claude-sonnet-5-5", input_tokens=1000, output_tokens=200, cost_usd="0.0060", title="Briefing")
        body = self.client.get(f"/api/v1/runs/?agent={agent.pk}").json()
        self.assertEqual((body[0]["agent_name"], body[0]["cost_usd"], body[0]["task_title"]), ("Dev agent", "0.0060", "Briefing"))
        detail = self.client.get(f"/api/v1/agents/{agent.pk}/").json()
        self.assertEqual(detail["indicators"]["month_cost_usd"], "0.0060")

    def test_hub_integrations_refuse_secrets_and_link_repositories(self):
        refused = self.client.post("/api/v1/hub/integrations/", {"name": "Vercel", "kind": "vercel", "credential_ref": "vercel_abc123secret"}, content_type=JSON)
        self.assertEqual(refused.status_code, 400)
        created = self.client.post("/api/v1/hub/integrations/", {"name": "Vercel", "kind": "vercel", "credential_ref": "env:VERCEL_TOKEN"}, content_type=JSON)
        self.assertEqual(created.status_code, 201, created.content)
        sync.sync_github(client_factory=FakeGitHub)
        repo = Repository.objects.get()
        linked = self.client.patch(f"/api/v1/hub/repositories/{repo.pk}/", {"product": self.product.pk}, content_type=JSON)
        self.assertEqual(linked.json()["product_name"], "TerraCore")
        self.assertEqual(self.client.get(f"/api/v1/hub/alerts/?product={self.product.pk}").json()[0]["severity"], "critical")
        with mock.patch("api.hub.refresh") as refresh:
            self.assertEqual(self.client.post("/api/v1/hub/integrations/refresh/", {}, content_type=JSON).status_code, 202)
        refresh.defer.assert_called_once()

    def test_hub_and_agent_center_are_owner_only(self):
        self._make_user("dev-center", "os-development")
        for url in ("/api/v1/hub/integrations/", "/api/v1/hub/repositories/", "/api/v1/hub/alerts/", "/api/v1/agents/control/"):
            self.assertEqual(self.client.get(url).status_code, 403, url)
        self._make_user("viewer-center", "os-read-only")
        self.assertEqual(self.client.get("/api/v1/hub/alerts/").status_code, 200)

import hashlib
import hmac
import json
from datetime import timedelta
from io import StringIO
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from api.tests import APITestCaseBase
from governance.models import Agent, AgentControl
from hub import dispatch, office, webhooks
from orchestration.tests.test_orchestration import FakeClaude, worker
from work import engine
from work.models import AgentMessage, Run, Task

from hub.tests.test_hub import APP, JSON, FakeGitHub, make_agent

User = get_user_model()


def kinds(agent):
    return list(AgentMessage.objects.filter(agent=agent).order_by("pk").values_list("kind", flat=True))


@override_settings(GITHUB_APP_PRIVATE_KEY="configured", GITHUB_WEBHOOK_SECRET="hook-secret", **APP)
class OfficeFlowTests(TestCase):
    def setUp(self):
        FakeGitHub.instances = []
        self.owner = User.objects.create_user(username="owner", is_superuser=True)
        self.qa = make_agent(self.owner, name="QA", github_repository="", github_workflow="qa.yml", github_label="testing-qa-ready")
        self.dev = make_agent(self.owner, name="Dev", github_repository="", github_workflow="claude.yml", hands_off_to=self.qa)

    def post_hook(self, event, payload):
        body = json.dumps(payload).encode()
        signature = "sha256=" + hmac.new(b"hook-secret", body, hashlib.sha256).hexdigest()
        return self.client.post("/api/v1/hooks/github/", body, content_type=JSON, headers={"X-GitHub-Event": event, "X-Hub-Signature-256": signature})

    def workflow(self, status, conclusion=None, run_id=9001, path=".github/workflows/claude.yml"):
        return {
            "repository": {"full_name": "lumina-w/okroot-back"},
            "workflow_run": {
                "id": run_id,
                "path": path,
                "name": "Claude Code",
                "status": status,
                "conclusion": conclusion,
                "html_url": f"https://github.com/lumina-w/okroot-back/actions/runs/{run_id}",
                "run_started_at": "2026-12-04T10:00:00Z",
                "updated_at": "2026-12-04T10:05:00Z",
            },
        }

    def send(self, text, repository="lumina-w/okroot-back"):
        with mock.patch("hub.github.GitHubClient", FakeGitHub):
            return office.send(self.dev, self.owner, text, repository)

    def test_a_message_to_an_idle_agent_becomes_a_dispatched_task(self):
        message = self.send("Add a CSV export\nInclude the invoice totals")
        task = message.task
        self.assertEqual((task.title, task.assignee, task.external_ref), ("Add a CSV export", self.dev.user, "lumina-w/okroot-back#41"))
        self.assertEqual(FakeGitHub.instances[-1].issues[0]["labels"], ["dev-ft-ready"])
        self.assertEqual(kinds(self.dev), ["text", "accepted"])
        states = {agent["name"]: agent["state"] for agent in office.floor()["agents"]}
        self.assertEqual(states, {"Dev": "queued", "QA": "idle"})

    def test_an_agent_without_a_repository_asks_for_one(self):
        with self.assertRaisesMessage(Exception, "Choose the repository the agent works on."):
            self.send("Fix the login", repository="")
        self.assertFalse(Task.objects.exists())
        self.assertFalse(AgentMessage.objects.exists())

    def test_a_paused_agent_takes_no_message(self):
        AgentControl.objects.update_or_create(pk=1, defaults={"paused": True})
        with self.assertRaises(dispatch.AgentUnavailable):
            self.send("Fix the login")
        self.assertFalse(AgentMessage.objects.exists())

    def test_a_message_while_working_is_posted_to_the_run(self):
        self.send("Add a CSV export")
        self.post_hook("workflow_run", self.workflow("in_progress"))
        self.send("Use the existing CSV helper")
        fake = FakeGitHub.instances[-1]
        self.assertEqual(fake.comments[0][:2], ("lumina-w/okroot-back", 41))
        self.assertTrue(fake.comments[0][2].startswith("@claude Use the existing CSV helper"))
        self.assertEqual(Task.objects.count(), 1)
        self.assertEqual(Run.objects.get().interventions[0]["text"], "Use the existing CSV helper")
        self.assertEqual(kinds(self.dev), ["text", "accepted", "started", "text"])

    def test_a_message_for_another_repository_is_a_new_task(self):
        self.send("Add a CSV export")
        self.post_hook("workflow_run", self.workflow("in_progress"))
        dev = next(agent for agent in office.floor()["agents"] if agent["name"] == "Dev")
        self.assertEqual(dev["run"]["repository"], "lumina-w/okroot-back")
        task = self.send("Fix the login", repository="lumina-w/luminaw-os-front").task
        self.assertEqual((task.title, task.external_ref), ("Fix the login", "lumina-w/luminaw-os-front#41"))
        self.assertEqual(Task.objects.count(), 2)
        self.assertFalse(FakeGitHub.instances[-1].comments)

    def test_a_run_no_task_dispatched_does_not_take_messages(self):
        self.post_hook("workflow_run", self.workflow("in_progress"))
        task = self.send("Add a CSV export").task
        self.assertEqual(task.external_ref, "lumina-w/okroot-back#41")
        self.assertEqual(Run.objects.get(external_id="9001").interventions, [])

    def test_full_cycle_announces_each_step_and_hands_off_to_qa(self):
        task = self.send("Add a CSV export").task
        self.post_hook("workflow_run", self.workflow("in_progress"))
        pr = {
            "action": "opened",
            "repository": {"full_name": "lumina-w/okroot-back"},
            "pull_request": {"number": 50, "body": "Closes #41", "merged": False, "html_url": "https://github.com/lumina-w/okroot-back/pull/50", "base": {"ref": "dev"}},
        }
        self.post_hook("pull_request", pr)
        self.assertEqual(Run.objects.get(task=task).output["pull_request"], 50)
        self.post_hook("workflow_run", self.workflow("completed", "success"))
        pr["action"], pr["pull_request"]["merged"] = "closed", True
        with mock.patch("hub.github.GitHubClient", FakeGitHub):
            self.post_hook("pull_request", pr)
        task.refresh_from_db()
        self.assertEqual(task.status, "done")
        self.assertEqual(kinds(self.dev), ["text", "accepted", "started", "pr_opened", "succeeded", "pr_merged", "handed_off"])
        follow_up = Task.objects.get(assignee=self.qa.user)
        self.assertEqual((follow_up.title, follow_up.status), ("QA: Add a CSV export", "in_progress"))
        self.assertIn("pull/50", follow_up.description)
        self.assertEqual(FakeGitHub.instances[-1].issues[-1]["labels"], ["testing-qa-ready"])
        self.assertEqual(kinds(self.qa), ["accepted"])

    def test_qa_closing_its_issue_as_completed_closes_the_task(self):
        task = engine.spawn(title="QA: export", assignee=self.qa.user)
        with mock.patch("hub.github.GitHubClient", FakeGitHub):
            dispatch.dispatch(task, self.owner, repository="lumina-w/okroot-back")
        payload = {"action": "closed", "repository": {"full_name": "lumina-w/okroot-back"}, "issue": {"number": 41, "state_reason": "completed"}}
        self.assertEqual(self.post_hook("issues", payload).json(), {"task": task.pk})
        task.refresh_from_db()
        self.assertEqual(task.status, "done")

    def test_skipped_workflow_runs_leave_no_trace(self):
        self.post_hook("workflow_run", self.workflow("completed", "skipped"))
        self.assertFalse(Run.objects.exists())
        self.assertFalse(AgentMessage.objects.exists())

    def test_a_skipped_run_delivered_out_of_order_does_not_keep_the_agent_busy(self):
        self.post_hook("workflow_run", self.workflow("completed", "skipped"))
        self.post_hook("workflow_run", self.workflow("requested"))
        self.assertFalse(Run.objects.exists())
        self.assertEqual({agent["name"]: agent["state"] for agent in office.floor()["agents"]}, {"Dev": "idle", "QA": "idle"})

    def test_a_skipped_run_that_started_gives_the_dispatch_back(self):
        task = self.send("Add a CSV export").task
        self.post_hook("workflow_run", self.workflow("in_progress", run_id=9001))
        self.post_hook("workflow_run", self.workflow("completed", "skipped", run_id=9001))
        run = Run.objects.get(task=task)
        self.assertEqual((run.external_id, run.status, run.url), ("", "queued", "https://github.com/lumina-w/okroot-back/issues/41"))
        self.assertEqual(kinds(self.dev), ["text", "accepted"])
        self.post_hook("workflow_run", self.workflow("in_progress", run_id=9002))
        run.refresh_from_db()
        self.assertEqual((run.external_id, run.status), ("9002", "running"))

    def test_reconcile_settles_runs_whose_webhooks_were_lost(self):
        task = self.send("Add a CSV export", repository="lumina-w/luminaw-os-front").task
        self.post_hook("workflow_run", self.workflow("in_progress", run_id=9001))
        dispatched = Run.objects.get(task=task)
        dispatched.external_id = "9002"
        dispatched.save()
        FakeGitHub.workflow_runs = {
            "9001": self.workflow("completed", "skipped", run_id=9001)["workflow_run"],
            "9002": {**self.workflow("completed", "success", run_id=9002)["workflow_run"], "path": ".github/workflows/claude.yml"},
        }
        later = timezone.now() + timedelta(hours=1)
        with mock.patch("hub.github.GitHubClient", FakeGitHub):
            self.assertEqual(webhooks.reconcile_runs(now=later, client_factory=FakeGitHub), 2)
        self.assertEqual(list(Run.objects.values_list("external_id", "status")), [("9002", "succeeded")])
        self.assertEqual(kinds(self.dev), ["text", "accepted", "succeeded"])

    def test_seed_command_registers_dev_qa_and_one_worker_per_department_once(self):
        Agent.objects.all().delete()
        owner = User.objects.create_user(username="seed-owner")
        from django.contrib.auth.models import Group

        owner.groups.add(Group.objects.get_or_create(name="os-owner")[0])
        call_command("seed_office_agents", stdout=StringIO())
        call_command("seed_office_agents", stdout=StringIO())
        dev = Agent.objects.get(name="Dev")
        self.assertEqual((dev.hands_off_to.name, dev.github_workflow, dev.job_title), ("QA", "claude.yml", "Software developer"))
        workers = Agent.objects.filter(runtime=Agent.Runtime.WORKER)
        self.assertEqual(Agent.objects.count(), 2 + workers.count())
        self.assertEqual(
            set(workers.values_list("department", flat=True)),
            {"commercial", "marketing", "customer_success", "finance", "design", "product", "operations"},
        )
        sales = workers.get(name="Sales")
        self.assertEqual((sales.capability, sales.autonomy_level, sales.daily_run_limit), ("commercial", Agent.Autonomy.CONTROLLED, 30))
        boss = Agent.objects.get(capability=Agent.Capability.ORCHESTRATOR)
        self.assertEqual((boss.name, boss.runtime, boss.autonomy_level, boss.reports_to), ("Orchestrator", "worker", Agent.Autonomy.CONTROLLED, None))
        self.assertEqual(set(Agent.objects.exclude(pk=boss.pk).values_list("reports_to", flat=True)), {boss.pk})
        levels = dict(Agent.objects.values_list("name", "autonomy_level"))
        self.assertEqual((levels["Dev"], levels["QA"], levels["Ops"], levels["Product"]), (2, 2, 0, 1))

    def test_seed_puts_existing_agents_under_the_orchestrator_and_aligns_autonomy_on_request(self):
        from django.contrib.auth.models import Group

        Agent.objects.all().delete()
        owner = User.objects.create_user(username="seed-owner")
        owner.groups.add(Group.objects.get_or_create(name="os-owner")[0])
        ops = make_agent(owner, name="Ops", runtime=Agent.Runtime.WORKER, capability=Agent.Capability.OPERATIONS, autonomy_level=1)
        promoted = make_agent(owner, name="Marketing", runtime=Agent.Runtime.WORKER, capability=Agent.Capability.MARKETING, autonomy_level=3)
        call_command("seed_office_agents", stdout=StringIO())
        ops.refresh_from_db()
        self.assertEqual((ops.reports_to.name, ops.autonomy_level), ("Orchestrator", 1))
        call_command("seed_office_agents", "--align-autonomy", stdout=StringIO())
        ops.refresh_from_db()
        promoted.refresh_from_db()
        self.assertEqual((ops.autonomy_level, promoted.autonomy_level), (0, 3))
        self.assertEqual(Agent.objects.filter(capability=Agent.Capability.ORCHESTRATOR).count(), 1)


@override_settings(ANTHROPIC_API_KEY="test-key")
class WorkerAgentOfficeTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username="owner", is_superuser=True)
        self.sales = worker(self.owner, "Sales", "commercial", department="commercial")

    def test_a_message_to_a_worker_agent_is_answered_through_the_claude_api(self):
        with mock.patch("hub.tasks.answer_message.defer") as defer, self.captureOnCommitCallbacks(execute=True):
            message = office.send(self.sales, self.owner, "Draft a follow-up for Acme")
        defer.assert_called_once_with(message_id=message.pk)
        self.assertEqual((message.task.department, message.task.assignee), ("commercial", self.sales.user))

        fake = FakeClaude(office.OfficeReply(reply="Here is the follow-up for Acme."))
        answer = office.reply(message.pk, client=fake)
        self.assertEqual((answer.direction, answer.text, answer.task), ("from_agent", "Here is the follow-up for Acme.", message.task))
        self.assertEqual((answer.run.status, answer.run.source, answer.run.action), ("succeeded", "worker", "office.reply"))
        message.task.refresh_from_db()
        self.assertEqual(message.task.status, Task.Status.DONE)
        self.assertEqual(fake.calls[0]["messages"][0]["content"], "Draft a follow-up for Acme")

    def test_the_reply_carries_the_recent_conversation(self):
        AgentMessage.objects.create(agent=self.sales, direction=AgentMessage.Direction.TO_AGENT, text="Acme wants 20 seats", author=self.owner)
        AgentMessage.objects.create(agent=self.sales, direction=AgentMessage.Direction.FROM_AGENT, text="Noted, 20 seats")
        message = AgentMessage.objects.create(agent=self.sales, direction=AgentMessage.Direction.TO_AGENT, text="Price it", author=self.owner)
        fake = FakeClaude(office.OfficeReply(reply="20 seats come to..."))
        office.reply(message.pk, client=fake)
        system = fake.calls[0]["system"][0]["text"]
        self.assertIn("Person: Acme wants 20 seats", system)
        self.assertIn("Sales: Noted, 20 seats", system)

    def test_a_paused_or_unaffordable_worker_says_it_failed(self):
        message = office.send(self.sales, self.owner, "Draft a follow-up")
        self.sales.paused = True
        self.sales.save()
        note = office.reply(message.pk, client=FakeClaude())
        self.assertEqual((note.kind, note.task), (AgentMessage.Kind.FAILED, message.task))
        message.task.refresh_from_db()
        self.assertEqual(message.task.status, Task.Status.FAILED)


@override_settings(GITHUB_APP_PRIVATE_KEY="configured", **APP)
class OfficeAPITests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        FakeGitHub.instances = []

    def test_floor_lists_agents_and_messages_and_only_the_owner_talks(self):
        owner = self._make_user("owner-office", "os-owner")
        agent = make_agent(owner, name="Dev", job_title="Software developer", avatar="blue")
        floor = self.client.get("/api/v1/office/floor/").json()
        self.assertEqual(
            (floor["agents"][0]["name"], floor["agents"][0]["job_title"], floor["agents"][0]["state"]), ("Dev", "Software developer", "idle")
        )
        with mock.patch("hub.github.GitHubClient", FakeGitHub):
            response = self.client.post(f"/api/v1/office/agents/{agent.pk}/messages/", {"text": "Fix the footer"}, content_type=JSON)
        self.assertEqual(response.status_code, 201, response.content)
        thread = self.client.get(f"/api/v1/office/agents/{agent.pk}/messages/").json()
        self.assertEqual([item["kind"] for item in thread], ["text", "accepted"])
        self.assertEqual(self.client.get("/api/v1/office/floor/").json()["agents"][0]["state"], "queued")

        self._make_user("reader-office", "os-read-only")
        self.assertEqual(self.client.get(f"/api/v1/office/agents/{agent.pk}/messages/").status_code, 200)
        self.assertEqual(self.client.post(f"/api/v1/office/agents/{agent.pk}/messages/", {"text": "Hi"}, content_type=JSON).status_code, 403)

    def test_undeliverable_message_answers_a_catalogued_conflict(self):
        owner = self._make_user("owner-office2", "os-owner")
        agent = make_agent(owner, name="Dev", github_repository="")
        response = self.client.post(f"/api/v1/office/agents/{agent.pk}/messages/", {"text": "Fix it"}, content_type=JSON)
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json()["detail"], "Choose the repository the agent works on.")

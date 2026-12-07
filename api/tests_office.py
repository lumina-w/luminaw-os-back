from django.contrib.auth import get_user_model
from django.utils import timezone

from api.tests import APITestCaseBase
from governance.models import Agent, ChangeRecord, Membership
from hub.models import Repository, SecurityAlert
from work import engine
from work.models import Run

User = get_user_model()
JSON = "application/json"


class OfficeTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.dev = self._make_user("dev-office", "os-development")
        Membership.objects.filter(user=self.dev).update(departments=["engineering"])
        self.owner = self._make_user("owner-office", "os-owner")
        agent_user = User.objects.create_user(username="agent-dev")
        self.agent = Agent.objects.create(user=agent_user, name="Dev agent", department="engineering", created_by=self.owner)

    def test_office_shows_live_counters_departments_runs_and_feed(self):
        done = engine.spawn(title="Ship billing", department="engineering", assignee=self.dev)
        engine.complete(done, self.dev)
        engine.spawn(title="Review PR", department="engineering", status="in_progress")
        run = Run.objects.create(agent=self.agent, source="github", status="running", title="Add export", started_at=timezone.now())

        body = self.client.get("/api/v1/office/").json()
        self.assertEqual(body["counters"], {"active_agents": 1, "tasks_in_progress": 1, "completed_today": 1, "pending_approvals": 0})
        engineering = next(item for item in body["departments"] if item["key"] == "engineering")
        self.assertEqual([agent["name"] for agent in engineering["agents"]], ["Dev agent"])
        self.assertTrue(engineering["agents"][0]["working"])
        self.assertEqual([person["id"] for person in engineering["people"]], [self.dev.pk])
        self.assertEqual(engineering["completed_today"], 1)
        self.assertEqual(body["active_runs"][0]["id"], run.pk)
        kinds = {item["name"] for item in body["feed"]}
        self.assertIn("task.completed", kinds)
        self.assertIn("run.running", kinds)

    def test_executive_summary_counts_alerts_and_decisions(self):
        repo = Repository.objects.create(full_name="lumina-w/x", html_url="https://github.com/lumina-w/x")
        SecurityAlert.objects.create(repository=repo, kind="dependabot", number=1, severity="critical", summary="x", url="https://github.com/x", opened_at=timezone.now())
        body = self.client.get("/api/v1/office/executive/").json()
        self.assertEqual(body["alerts"]["security"], {"critical": 1})
        self.assertEqual(body["decisions"], {"approvals": 0, "plans": 0})
        self.assertEqual(body["products"]["active"], 1)

    def test_company_settings_are_owner_only_and_audited(self):
        response = self.client.put("/api/v1/settings/company/", {"name": "Lúmina W", "country": "co", "default_currency": "cop"}, content_type=JSON)
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual((response.json()["country"], response.json()["default_currency"]), ("CO", "COP"))
        self.assertTrue(ChangeRecord.objects.filter(object_type="company").exists())
        self.assertEqual(self.client.put("/api/v1/settings/company/", {"country": "Colombia"}, content_type=JSON).status_code, 400)

    def test_people_belong_to_several_departments(self):
        response = self.client.patch(f"/api/v1/people/{self.dev.pk}/", {"departments": ["commercial", "engineering", "commercial"]}, content_type=JSON)
        self.assertEqual(response.status_code, 200, response.content)
        self.assertEqual(response.json()["departments"], ["commercial", "engineering"])
        floor = {item["key"]: item["people"] for item in self.client.get("/api/v1/office/").json()["departments"]}
        self.assertIn(self.dev.pk, [person["id"] for person in floor["commercial"]])
        self.assertIn(self.dev.pk, [person["id"] for person in floor["engineering"]])
        self.assertEqual(self.client.patch(f"/api/v1/people/{self.dev.pk}/", {"departments": ["nowhere"]}, content_type=JSON).status_code, 400)

    def test_read_only_reads_the_office_and_collaborators_do_not(self):
        self._make_user("viewer-office", "os-read-only")
        self.assertEqual(self.client.get("/api/v1/office/").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/settings/company/").status_code, 403)
        self.client.force_login(self.dev)
        from django_otp.plugins.otp_totp.models import TOTPDevice

        session = self.client.session
        session["otp_device_id"] = TOTPDevice.objects.get(user=self.dev).persistent_id
        session.save()
        self.assertEqual(self.client.get("/api/v1/office/").status_code, 403)


class RolesMatrixTests(APITestCaseBase):
    def test_matrix_comes_from_the_role_rules(self):
        self._make_user("owner-roles", "os-owner")
        body = self.client.get("/api/v1/roles/").json()
        commercial = next(row for row in body["roles"] if row["role"] == "commercial")
        self.assertEqual((commercial["sections"], commercial["requestable"]), (["catalog", "commercial"], ["commercial"]))
        self.assertTrue(body["roles"][0]["writes_directly"])

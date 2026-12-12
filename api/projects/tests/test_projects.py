from datetime import date, timedelta
from decimal import Decimal
from unittest import mock

from django.test import override_settings

from commercial.tests.test_commercial import CommercialCycleBase
from hub.models import Repository
from orchestration import claude
from orchestration.tests.test_orchestration import FakeClaude, worker
from os_ui.models import Opportunity
from projects.actions import Backlog, ReportText, StoryDraft
from projects.models import ClientProject, Member, Sprint, SprintReport, Story
from work import engine
from work.models import Event, Run, Task


@override_settings(ANTHROPIC_API_KEY="test-key")
class ClientProjectFlowTests(CommercialCycleBase):
    """Phase 2 acceptance: a test project goes from a won opportunity to sprints with agent work and a client report."""

    def win_service(self):
        opportunity = Opportunity.objects.create(
            party_name="Finca Norte", service=self.service, amount=Decimal("40000000"), currency="COP", next_action="Inventory app for the farm", follow_up_date=date.today()
        )
        answer = self.post(f"/api/v1/opportunities/{opportunity.pk}/win/", {"client": self.client_obj.pk})
        self.assertEqual(answer.status_code, 200, answer.content)
        return opportunity, answer.json()["project"]

    def test_from_won_opportunity_to_sprints_with_agent_work_and_a_client_report(self):
        opportunity, project_id = self.win_service()
        project = ClientProject.objects.get(pk=project_id)
        self.assertEqual((project.client, project.budget, project.currency, project.requirements), (self.client_obj, Decimal("40000000"), "COP", "Inventory app for the farm"))
        self.assertTrue(Event.objects.filter(name="opportunity.won").exists())
        again = self.post(f"/api/v1/opportunities/{opportunity.pk}/win/", {"client": self.client_obj.pk}).json()
        self.assertEqual(again["project"], project_id)

        dev_agent = worker(self.owner, "Product", "product")
        backlog = Backlog(stories=[
            StoryDraft(title="Register a harvest", description="As a farmer I want...", acceptance_criteria=["Saves the weight"], points=3),
            StoryDraft(title="Export to Excel", description="As an admin I want...", acceptance_criteria=["Downloads a file"], points=5),
        ])
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=FakeClaude(backlog)):
            written = self.post(f"/api/v1/projects/{project_id}/write-stories/").json()
        self.assertEqual((written["status"], len(written["stories"])), ("done", 2), written)
        harvest, export = Story.objects.filter(project=project).order_by("rank")
        self.assertTrue(harvest.written_by_agent)

        self.post("/api/v1/project-members/", {"project": project_id, "user": dev_agent.user.pk, "role": "developer"})
        planned = self.post("/api/v1/project-sprints/", {"project": project_id, "goal": "First harvest flow"})
        self.assertEqual(planned.status_code, 201, planned.content)
        sprint = Sprint.objects.get(pk=planned.json()["id"])
        self.assertEqual((sprint.number, (sprint.end_date - sprint.start_date).days), (1, 13))
        for story in (harvest, export):
            self.assertEqual(self.post(f"/api/v1/project-stories/{story.pk}/move/", {"sprint": sprint.pk}).status_code, 200)
        self.assertEqual(self.client.patch(f"/api/v1/project-stories/{harvest.pk}/", {"assignee": dev_agent.user.pk, "actual_hours": "6"}, content_type="application/json").status_code, 200)
        self.assertEqual(self.post(f"/api/v1/project-sprints/{sprint.pk}/start/").json()["status"], "active")
        project.refresh_from_db()
        self.assertEqual(project.status, "active")
        harvest.task.refresh_from_db()
        self.assertEqual((harvest.task.assignee, harvest.task.due_date), (dev_agent.user, sprint.end_date))

        harvest.task.status = Task.Status.DONE
        harvest.task.save()
        Run.objects.create(task=harvest.task, agent=dev_agent, cost_usd=Decimal("0.25"))
        board = self.client.get(f"/api/v1/project-sprints/{sprint.pk}/board/").json()
        self.assertEqual(([item["title"] for item in board["done"]], [item["title"] for item in board["todo"]]), (["Register a harvest"], ["Export to Excel"]))

        self.assertEqual(self.post(f"/api/v1/project-sprints/{sprint.pk}/close/").status_code, 409)
        self.post(f"/api/v1/project-sprints/{sprint.pk}/review/", {"notes": "Client liked the flow"})
        closed = self.post(f"/api/v1/project-sprints/{sprint.pk}/close/", {"went_well": "Pairing", "to_improve": "Estimates"}).json()
        self.assertEqual((closed["status"], closed["returned_to_backlog"]), ("closed", [export.pk]))

        with mock.patch.object(claude.anthropic, "Anthropic", return_value=FakeClaude(ReportText(body="Informe del sprint 1"))):
            report = self.post(f"/api/v1/project-sprints/{sprint.pk}/report/").json()
        self.assertEqual((report["body"], report["status"], report["written_by_agent"]), ("Informe del sprint 1", "draft", True))
        self.assertEqual(self.post(f"/api/v1/sprint-reports/{report['id']}/mark-sent/").status_code, 409)
        self.assertEqual(self.post(f"/api/v1/sprint-reports/{report['id']}/approve/").json()["status"], "approved")
        self.assertEqual(self.post(f"/api/v1/sprint-reports/{report['id']}/mark-sent/").json()["status"], "sent")
        self.assertEqual(self.post(f"/api/v1/project-sprints/{sprint.pk}/report/").status_code, 409)

        project.hourly_cost = Decimal("100000")
        project.save()
        figures = self.client.get(f"/api/v1/projects/{project_id}/figures/").json()
        self.assertEqual((figures["actual_hours"], figures["hours_cost"], figures["ai_cost_usd"], figures["velocity"]), ("6.0", "600000.00", "0.2500", [3]))

    def test_the_report_falls_back_to_the_facts_without_an_agent(self):
        _, project_id = self.win_service()
        project = ClientProject.objects.get(pk=project_id)
        sprint = Sprint.objects.create(project=project, number=1, start_date=date.today(), end_date=date.today() + timedelta(days=13), status="review", goal="Goal")
        report = self.post(f"/api/v1/project-sprints/{sprint.pk}/report/").json()
        self.assertFalse(report["written_by_agent"])
        self.assertIn("sprint 1", report["body"])
        self.assertIn("Goal: Goal", report["body"])
        self.assertEqual(SprintReport.objects.count(), 1)

    def test_members_see_their_projects_and_stakeholders_cannot_work_the_backlog(self):
        _, project_id = self.win_service()
        project = ClientProject.objects.get(pk=project_id)
        other = ClientProject.objects.create(name="Other", client=self.client_obj)
        developer = self._make_user("dev", "os-development", sections=["technical"])
        Member.objects.create(project=project, user=developer, role="stakeholder")
        self.login(developer)
        self.assertEqual([item["id"] for item in self.client.get("/api/v1/projects/").json()], [project.pk])
        self.assertEqual(self.client.get(f"/api/v1/projects/{other.pk}/").status_code, 404)
        self.assertEqual(self.post("/api/v1/project-stories/", {"project": project.pk, "title": "x"}).status_code, 403)
        Member.objects.filter(user=developer).update(role="developer")
        self.assertEqual(self.post("/api/v1/project-stories/", {"project": project.pk, "title": "Dev story"}).status_code, 201)
        self.assertEqual(self.post("/api/v1/project-sprints/", {"project": project.pk}).status_code, 403)
        self.assertEqual(self.post("/api/v1/projects/", {"name": "Mine", "client": self.client_obj.pk}).status_code, 403)

    @override_settings(GITHUB_PROJECT_TEMPLATES=["lumina-w/template-django"], GITHUB_PROJECT_OWNER="lumina-w")
    def test_repositories_come_from_configured_templates_only(self):
        _, project_id = self.win_service()
        url = f"/api/v1/projects/{project_id}/repositories/"
        with mock.patch("hub.github.configured", return_value=True):
            self.assertEqual(self.post(url, {"template": "someone/else", "name": "finca-app"}).json()["code"], "not_configured")
            fake = mock.MagicMock()
            fake.__enter__.return_value.generate_from_template.return_value = {"full_name": "lumina-w/finca-app", "html_url": "https://github.com/lumina-w/finca-app", "private": True, "default_branch": "dev"}
            with mock.patch("hub.github.GitHubClient", return_value=fake):
                created = self.post(url, {"template": "lumina-w/template-django", "name": "finca-app"})
        self.assertEqual(created.status_code, 201, created.content)
        fake.__enter__.return_value.generate_from_template.assert_called_once_with("lumina-w/template-django", "lumina-w", "finca-app", description=mock.ANY)
        self.assertEqual(list(ClientProject.objects.get(pk=project_id).repositories.values_list("full_name", flat=True)), ["lumina-w/finca-app"])
        self.assertEqual(Repository.objects.get().default_branch, "dev")

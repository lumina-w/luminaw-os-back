import uuid
from datetime import timedelta
from decimal import Decimal
from unittest import mock

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.utils import timezone

from autonomy import costs, services, workflows
from autonomy.models import ModelRoute, Promotion, RunReview, WorkflowRun
from commercial.tests.test_commercial import CommercialCycleBase
from governance.models import Agent, CompanySettings
from hub.models import Repository
from infra.models import Alert
from integrations.models import CommercialEvent, ExternalAccount, ProductSource
from marketing.actions import ContentDraft
from orchestration import claude
from orchestration.tests.test_orchestration import FakeClaude, worker
from projects.models import ClientProject
from support import services as support
from work.models import Event, Run, Task

JSON = "application/json"
OPUS, SONNET, HAIKU = "claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"


class AutonomyBase(CommercialCycleBase):
    def setUp(self):
        super().setUp()
        self.agent = worker(self.owner, "Marketer", "marketing", autonomy_level=2)

    def runs(self, count, *, status="succeeded", action="agents.draft_content", model=OPUS, cost="0.10", agent=None, when=None):
        now = when or timezone.now()
        return [
            Run.objects.create(agent=agent or self.agent, source="worker", status=status, model=model, action=action, cost_usd=Decimal(cost), started_at=now, finished_at=now)
            for _ in range(count)
        ]

    def review(self, run, score=5, outcome="accepted"):
        return RunReview.objects.create(run=run, score=score, outcome=outcome, reviewer=self.owner)

    def eligible_record(self):
        made = self.runs(20)
        for run in made[:5]:
            self.review(run)
        return made

    def promotion_payload(self, **fields):
        return {"agent": self.agent.pk, "to_level": 3, "justification": "Its drafts need no corrections.", "budget_per_month_usd": "20.00", "daily_run_limit": 30, **fields}


class EvaluationTests(AutonomyBase):
    def test_the_scorecard_counts_runs_cost_and_corrections(self):
        made = self.runs(8) + self.runs(2, status="failed", cost="0.05")
        self.review(made[0], 5, "accepted")
        self.review(made[1], 3, "corrected")
        Run.objects.filter(pk=made[2].pk).update(interventions=[{"text": "Use the brand voice"}])
        card = services.recent(self.agent)
        self.assertEqual((card["runs"], card["succeeded"], card["success_rate"], card["cost_usd"]), (10, 8, 0.8, "0.9000"))
        self.assertEqual((card["reviews"], card["average_score"], card["correction_rate"], card["interventions"]), (2, 4.0, 0.5, 1))
        self.assertEqual((card["cost_per_success_usd"], card["cost_per_outcome_usd"]), ("0.1125", "0.4500"))

    def test_eligibility_names_each_check(self):
        self.assertFalse(services.eligibility(self.agent, 3)["eligible"])
        self.eligible_record()
        result = services.eligibility(self.agent, 3)
        self.assertTrue(result["eligible"], result["checks"])
        for run in Run.objects.filter(review=None)[:3]:
            self.review(run, 2, "rejected")
        failed = {row["key"] for row in services.eligibility(self.agent, 3)["checks"] if not row["ok"]}
        self.assertEqual(failed, {"min_score", "max_correction"})

    def test_the_owner_reviews_runs_and_others_cannot(self):
        run = self.runs(1)[0]
        self.login(self.owner)
        self.assertEqual([row["id"] for row in self.client.get("/api/v1/autonomy/runs/?pending=true").json()], [run.pk])
        self.assertEqual(self.post(f"/api/v1/autonomy/runs/{run.pk}/review/", {"score": 4, "outcome": "corrected", "note": "Tone"}).status_code, 201)
        self.assertEqual(self.post(f"/api/v1/autonomy/runs/{run.pk}/review/", {"score": 5, "outcome": "accepted"}).status_code, 200)
        self.assertEqual(RunReview.objects.get().outcome, "accepted")
        self.assertEqual(self.client.get("/api/v1/autonomy/runs/?pending=true").json(), [])
        self.login(self.seller)
        self.assertEqual(self.post(f"/api/v1/autonomy/runs/{run.pk}/review/", {"score": 1, "outcome": "rejected"}).status_code, 403)


class PromotionTests(AutonomyBase):
    def test_an_eligible_agent_is_promoted_with_its_limits(self):
        self.eligible_record()
        self.login(self.owner)
        created = self.post("/api/v1/autonomy/promotions/", self.promotion_payload())
        self.assertEqual(created.status_code, 201, created.content)
        self.assertTrue(created.json()["evidence"]["eligible"])
        self.assertEqual(self.post("/api/v1/autonomy/promotions/", self.promotion_payload()).json()["detail"], "This agent already has a promotion waiting for a decision.")
        approved = self.post(f"/api/v1/autonomy/promotions/{created.json()['id']}/approve/", {"note": "Go"}).json()
        self.assertEqual(approved["status"], "approved")
        self.agent.refresh_from_db()
        self.assertEqual((self.agent.autonomy_level, self.agent.budget_per_month_usd, self.agent.daily_run_limit), (3, Decimal("20.00"), 30))
        self.assertTrue(Event.objects.filter(name="agent.promoted").exists())
        self.assertEqual(self.post(f"/api/v1/autonomy/promotions/{created.json()['id']}/reject/").status_code, 409)
        self.assertEqual(self.post("/api/v1/autonomy/promotions/", self.promotion_payload(to_level=3)).json()["detail"], "An agent rises one level at a time.")

    def test_an_ineligible_agent_needs_the_owners_reason(self):
        self.login(self.owner)
        promotion = self.post("/api/v1/autonomy/promotions/", self.promotion_payload()).json()
        self.assertEqual(self.post(f"/api/v1/autonomy/promotions/{promotion['id']}/approve/").json()["detail"], "The agent is not eligible; explain why you approve it anyway.")
        approved = self.post(f"/api/v1/autonomy/promotions/{promotion['id']}/approve/", {"override_reason": "Pilot for one month"}).json()
        self.assertEqual((approved["status"], approved["override_reason"]), ("approved", "Pilot for one month"))

    def test_levels_3_and_4_are_not_set_by_hand(self):
        self.login(self.owner)
        url = f"/api/v1/agents/{self.agent.pk}/"
        self.assertEqual(self.client.patch(url, {"autonomy_level": 3}, content_type=JSON).status_code, 400)
        self.assertEqual(self.client.patch(url, {"autonomy_level": 1}, content_type=JSON).status_code, 200)
        self.assertEqual(self.post("/api/v1/autonomy/promotions/", self.promotion_payload(to_level=3)).json()["detail"], "An agent rises one level at a time.")


class GuardTests(AutonomyBase):
    def promote(self, **fields):
        self.eligible_record()
        promotion = services.request_promotion(self.agent, self.owner, to_level=3, justification="x", budget_per_month_usd=Decimal("20"), daily_run_limit=30, **fields)
        services.approve(promotion, self.owner)
        self.agent.refresh_from_db()
        return promotion

    def test_a_falling_record_takes_the_agent_back_to_controlled_execution(self):
        promotion = self.promote()
        self.assertEqual(services.guard(), [])
        self.runs(30, status="failed", cost="0")
        self.assertEqual(services.guard(), [self.agent])
        self.agent.refresh_from_db()
        promotion.refresh_from_db()
        self.assertEqual((self.agent.autonomy_level, promotion.status), (2, "reverted"))
        self.assertIn("success rate", promotion.revert_reason)
        self.assertTrue(Alert.objects.filter(key=f"autonomy-{self.agent.pk}", resolved_at=None, kind="autonomy").exists())
        self.assertTrue(Event.objects.filter(name="agent.autonomy_lowered").exists())

    def test_an_expired_promotion_goes_back(self):
        self.promote(expires_on=timezone.localdate() - timedelta(days=1))
        self.assertEqual(services.guard(), [self.agent])
        self.assertIn("expired", Promotion.objects.get().revert_reason)

    def test_the_owner_lowers_an_agent_at_once(self):
        self.promote()
        self.login(self.owner)
        answer = self.post(f"/api/v1/autonomy/agents/{self.agent.pk}/lower/", {"reason": "Holiday freeze", "level": 1}).json()
        self.assertEqual((answer["autonomy_level"], answer["lowered"]), (1, True))
        self.assertFalse(Alert.objects.filter(kind="autonomy").exists())


@override_settings(ANTHROPIC_API_KEY="test-key")
class RuntimeTests(AutonomyBase):
    def ask(self, *answers, action="agents.draft_content"):
        fake = FakeClaude(*answers)
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=fake):
            claude.ask(self.agent, "Write", ContentDraft, title="Draft", action=action)
        return fake

    def test_a_route_picks_the_model_and_the_daily_limit_stops_runs(self):
        ModelRoute.objects.create(action="agents.draft_content", model=HAIKU)
        fake = self.ask(ContentDraft(title="a", body="b"))
        self.assertEqual(fake.calls[-1]["model"], HAIKU)
        self.assertEqual(Run.objects.get().model, HAIKU)
        self.assertEqual(self.ask(ContentDraft(title="a", body="b"), action="agents.content_calendar").calls[-1]["model"], OPUS)
        Agent.objects.filter(pk=self.agent.pk).update(daily_run_limit=2)
        self.agent.refresh_from_db()
        with self.assertRaisesMessage(claude.AgentRunError, "The agent reached its daily run limit."):
            self.ask(ContentDraft(title="a", body="b"))

    def test_cached_input_costs_a_tenth(self):
        self.assertEqual(claude.cost(OPUS, 1000, 0, cache_read_tokens=10000), Decimal("0.008"))
        self.assertEqual(claude.cost(OPUS, 0, 0, cache_write_tokens=1000), Decimal("0.005"))


class CostTests(AutonomyBase):
    def test_the_report_suggests_a_cheaper_model_for_a_reliable_action(self):
        self.runs(12, action="agents.draft_content", cost="0.50")
        self.runs(3, action="agents.content_calendar", cost="1.00")
        self.login(self.owner)
        data = self.client.get("/api/v1/autonomy/costs/").json()
        self.assertEqual(data["spend_usd"], "9.00")
        self.assertEqual(data["by_action"][0], {"action": "agents.draft_content", "spend_usd": "6.00", "runs": 12})
        suggestion = data["suggestions"][0]
        self.assertEqual((suggestion["action"], suggestion["suggested_model"], suggestion["estimated_saving_usd"]), ("agents.draft_content", SONNET, "3.00"))
        ModelRoute.objects.create(action="agents.draft_content", model=SONNET)
        self.assertEqual(self.client.get("/api/v1/autonomy/costs/").json()["suggestions"], [])

    def test_the_owner_sets_the_company_ai_budget(self):
        self.login(self.owner)
        response = self.client.patch("/api/v1/settings/company/", {"ai_budget_per_month_usd": "50.00"}, content_type=JSON)
        self.assertEqual(response.json()["ai_budget_per_month_usd"], "50.00")
        self.assertEqual(self.client.get("/api/v1/autonomy/costs/").json()["budget_usd"], "50.00")

    def test_budget_alerts_open_at_80_percent_and_close_below(self):
        Agent.objects.filter(pk=self.agent.pk).update(budget_per_month_usd=Decimal("1.00"))
        settings_row = CompanySettings.current()
        settings_row.ai_budget_per_month_usd = Decimal("10.00")
        settings_row.save()
        self.runs(9, cost="0.10")
        today = timezone.localdate()
        self.assertEqual(costs.check_budgets(today), 1)
        self.assertTrue(Alert.objects.filter(key=f"ai-budget-agent-{self.agent.pk}", resolved_at=None).exists())
        self.assertFalse(Alert.objects.filter(key="ai-budget-company").exists())
        Agent.objects.filter(pk=self.agent.pk).update(budget_per_month_usd=Decimal("5.00"))
        self.assertEqual(costs.check_budgets(today), 0)
        self.assertFalse(Alert.objects.filter(key=f"ai-budget-agent-{self.agent.pk}", resolved_at=None).exists())

    def test_routes_only_take_priced_models_and_registered_actions(self):
        self.login(self.owner)
        self.assertEqual(self.post("/api/v1/autonomy/model-routes/", {"action": "agents.draft_content", "model": "gpt-4"}).status_code, 400)
        self.assertEqual(self.post("/api/v1/autonomy/model-routes/", {"action": "made.up", "model": HAIKU}).status_code, 400)
        self.assertEqual(self.post("/api/v1/autonomy/model-routes/", {"action": "agents.triage_ticket", "model": HAIKU}).status_code, 201)


class WorkflowTests(AutonomyBase):
    def test_feature_development_runs_across_departments_in_order(self):
        Repository.objects.create(full_name="lumina-w/terracore-back", product=self.product)
        users = get_user_model().objects
        qa = Agent.objects.create(user=users.create_user(username="agent-qa"), name="QA", runtime="github", github_workflow="qa.yml", department="engineering", created_by=self.owner)
        dev = Agent.objects.create(user=users.create_user(username="agent-dev"), name="Dev", runtime="github", github_workflow="dev.yml", department="engineering", hands_off_to=qa, created_by=self.owner)
        self.login(self.owner)
        catalog = self.client.get("/api/v1/autonomy/workflows/").json()["catalog"]
        self.assertEqual({item["key"] for item in catalog}, {"feature_development", "cancellation_recovery", "project_delivery"})
        self.assertEqual(self.post("/api/v1/autonomy/workflows/", {"template": "feature_development", "inputs": {"product": self.product.pk}}).json()["detail"], "A required input of the workflow is missing.")
        started = self.post("/api/v1/autonomy/workflows/", {"template": "feature_development", "inputs.product": str(self.product.pk), "inputs.title": "Harvest export", "inputs.description": "Export the harvest to CSV"})
        self.assertEqual(started.status_code, 201, started.content)
        steps = {step["title"].split(":")[0]: step for step in started.json()["steps"]}
        self.assertEqual(steps["Feature issue"]["status"], "queued")
        self.assertEqual(steps["UX requirements"]["status"], "queued")
        build = Task.objects.get(title="Build: Harvest export")
        self.assertEqual((build.assignee, set(build.depends_on.values_list("title", flat=True))), (dev.user, {"Feature issue: Harvest export", "UX requirements: Harvest export"}))
        self.assertEqual(Task.objects.get(title="QA: Harvest export").assignee, qa.user)
        announce = Task.objects.get(title="Announce: Harvest export")
        self.assertEqual((announce.action, announce.status), ("agents.draft_content", "todo"))
        self.assertEqual(Task.objects.get(title="Feature issue: Harvest export").params, {"repository": "lumina-w/terracore-back"})
        self.assertEqual(started.json()["status"], "running")

    def test_a_reported_cancellation_starts_its_workflow(self):
        source = ProductSource.objects.create(slug="terracore", name="TerraCore", product=self.product, base_url="https://terracore.example/internal/commercial/v1")
        now = timezone.now()
        ExternalAccount.objects.create(source=source, external_id="9", account_type="organization", status="active", source_created_at=now, source_updated_at=now, current_subscription_status="active", client=self.client_obj)
        CommercialEvent.objects.create(source=source, event_id=uuid.uuid4(), sequence=1, type="subscription.canceled", occurred_at=now, account_id="9")
        support.open_cancellations()
        run = WorkflowRun.objects.get()
        self.assertEqual(run.template, "cancellation_recovery")
        tasks = {task.title.split(":")[0]: task for task in run.objective.tasks.all()}
        self.assertEqual((tasks["Cancellation analysis"].status, tasks["Revenue impact"].department, tasks["Cancellation result"].status), ("queued", "finance", "todo"))

    def test_project_delivery_closes_with_the_next_opportunity(self):
        project = ClientProject.objects.create(name="Finca app", client=self.client_obj, product=self.product)
        run = workflows.start("project_delivery", {"project": project.pk}, self.owner)
        following = Task.objects.get(title="Next opportunity: Finca Norte")
        self.assertEqual(set(following.depends_on.values_list("department", flat=True)), {"customer_success", "finance"})
        self.assertEqual(run.objective.tasks.count(), 5)

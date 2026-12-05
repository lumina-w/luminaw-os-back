import uuid
from datetime import timedelta
from unittest import mock

from django.test import override_settings
from django.utils import timezone

from commercial.actions import ProposalDraft
from commercial.models import Contract, Proposal
from commercial.tests.test_commercial import CommercialCycleBase
from governance.models import ChangeRecord
from integrations.models import CommercialEvent, ExternalAccount, ProductSource
from orchestration import claude
from orchestration.tests.test_orchestration import FakeClaude, worker
from os_ui.models import Opportunity, ProcessGuide, ProcessStep, Product
from support import actions, services
from support.models import Cancellation, ChurnRisk, HelpArticle, SatisfactionResponse, Ticket
from work import engine
from work.models import Event, Task

JSON = "application/json"


class SupportBase(CommercialCycleBase):
    def setUp(self):
        super().setUp()
        self.source = ProductSource.objects.create(slug="terracore", name="TerraCore", product=self.product, base_url="https://terracore.example/internal/commercial/v1")
        now = timezone.now()
        self.account = ExternalAccount.objects.create(
            source=self.source, external_id="41", account_type="organization", status="active", source_created_at=now - timedelta(days=200),
            source_updated_at=now, current_subscription_status="active", client=self.client_obj, current_plan_code="pro", members_count=4,
        )
        self.sequence = 0

    def event(self, kind, when=None):
        self.sequence += 1
        return CommercialEvent.objects.create(source=self.source, event_id=uuid.uuid4(), sequence=self.sequence, type=kind, occurred_at=when or timezone.now(), account_id=self.account.external_id)

    def ticket(self, **fields):
        defaults = {"product": self.product, "requester_name": "Ana", "subject": "No carga el reporte", "body": "El reporte de cosecha no abre."}
        return services.open_ticket(**{**defaults, **fields})


class TicketTests(SupportBase):
    def test_a_ticket_gets_its_deadlines_and_the_first_answer_is_recorded(self):
        self.login(self.seller)
        created = self.post("/api/v1/support/tickets/", {"product": self.product.pk, "account": self.account.pk, "requester_name": "Ana", "subject": "No puedo entrar", "body": "Me sale error", "priority": "high"})
        self.assertEqual(created.status_code, 201, created.content)
        body = created.json()
        self.assertEqual(body["client"], self.client_obj.pk)
        ticket = Ticket.objects.get()
        self.assertEqual(round((ticket.first_response_due - ticket.created_at).total_seconds() / 3600), 4)
        self.assertEqual(round((ticket.resolution_due - ticket.created_at).total_seconds() / 3600), 24)
        base = f"/api/v1/support/tickets/{ticket.pk}"

        self.post(f"{base}/messages/", {"body": "Revisando logs", "internal": True})
        ticket.refresh_from_db()
        self.assertEqual((ticket.status, ticket.first_responded_at), ("open", None))
        self.post(f"{base}/messages/", {"body": "Ya quedó, intenta de nuevo"})
        ticket.refresh_from_db()
        self.assertEqual(ticket.status, "waiting")
        self.assertIsNotNone(ticket.first_responded_at)
        self.post(f"{base}/messages/", {"body": "Sigue fallando", "from_customer": True})
        self.assertEqual(self.client.get(f"{base}/").json()["status"], "open")
        self.assertEqual(len(self.client.get(f"{base}/messages/").json()), 4)

        self.assertEqual(self.post(f"{base}/resolve/").json()["status"], "resolved")
        self.assertEqual(self.post(f"{base}/resolve/").json()["detail"], "Only an open ticket can be resolved.")
        self.assertEqual(self.post(f"{base}/close/").json()["status"], "closed")
        self.assertEqual(self.post(f"{base}/messages/", {"body": "x"}).status_code, 409)
        self.assertEqual(self.post(f"{base}/reopen/").json()["status"], "open")
        self.assertEqual(self.client.patch(f"{base}/", {"body": "otra cosa"}, content_type=JSON).status_code, 400)

    def test_a_missed_deadline_raises_one_task_and_an_event(self):
        ticket = self.ticket(priority="critical")
        Ticket.objects.filter(pk=ticket.pk).update(first_response_due=timezone.now() - timedelta(minutes=1))
        self.assertEqual(services.check_service_levels(), 1)
        self.assertEqual(services.check_service_levels(), 0)
        ticket.refresh_from_db()
        self.assertTrue(ticket.breached)
        self.assertEqual((ticket.breach_task.department, ticket.breach_task.priority), ("customer_success", "critical"))
        self.assertTrue(Event.objects.filter(name="ticket.sla_breached").exists())
        self.login(self.owner)
        self.post(f"/api/v1/support/tickets/{ticket.pk}/resolve/")
        ticket.breach_task.refresh_from_db()
        self.assertEqual(ticket.breach_task.status, Task.Status.DONE)

    def test_a_bug_goes_to_engineering_and_a_question_does_not(self):
        self.login(self.owner)
        question = self.ticket()
        self.assertEqual(self.post(f"/api/v1/support/tickets/{question.pk}/escalate/").json()["detail"], "Only a bug or an incident goes to engineering.")
        bug = self.ticket(category="bug", priority="high")
        escalated = self.post(f"/api/v1/support/tickets/{bug.pk}/escalate/").json()
        task = Task.objects.get(pk=escalated["engineering_task"])
        self.assertEqual((task.department, task.priority, escalated["engineering_task_status"]), ("engineering", "high", "todo"))
        self.assertEqual(self.post(f"/api/v1/support/tickets/{bug.pk}/escalate/").status_code, 409)

    def test_only_the_owner_changes_the_service_levels(self):
        self.login(self.seller)
        self.assertEqual(self.client.get("/api/v1/support/policy/").json()["targets"]["high"], [4, 24])
        self.assertEqual(self.client.patch("/api/v1/support/policy/", {"targets": {}}, content_type=JSON).status_code, 403)
        self.login(self.owner)
        self.assertEqual(self.client.patch("/api/v1/support/policy/", {"targets": {"low": [1, 2]}}, content_type=JSON).status_code, 400)
        targets = {"low": [48, 240], "medium": [8, 72], "high": [2, 12], "critical": [1, 4]}
        self.assertEqual(self.client.patch("/api/v1/support/policy/", {"targets": targets}, content_type=JSON).json()["targets"]["high"], [2, 12])

    def test_sellers_only_see_tickets_of_their_products(self):
        other = Product.objects.create(name="OKRoot", description="x")
        self.ticket()
        self.ticket(product=other, subject="Otro")
        self.login(self.seller)
        self.assertEqual([row["subject"] for row in self.client.get("/api/v1/support/tickets/").json()], ["No carga el reporte"])
        self.assertEqual(self.client.get("/api/v1/support/overview/").json()["open"], 1)


@override_settings(ANTHROPIC_API_KEY="test-key")
class AgentTests(SupportBase):
    def setUp(self):
        super().setUp()
        worker(self.owner, "Customer care", "customer_success")
        worker(self.owner, "Seller", "commercial")

    def test_triage_classifies_reprioritizes_and_suggests_an_answer(self):
        ticket = self.ticket()
        self.login(self.seller)
        fake = FakeClaude(actions.Triage(category="incident", priority="critical", summary="Caída del reporte", suggested_reply="Estamos revisando."))
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=fake):
            self.assertEqual(self.post(f"/api/v1/support/tickets/{ticket.pk}/triage/").json()["status"], "done")
        ticket.refresh_from_db()
        self.assertEqual((ticket.category, ticket.priority, ticket.suggested_reply, ticket.triaged_by_agent), ("incident", "critical", "Estamos revisando.", True))
        self.assertEqual(round((ticket.first_response_due - ticket.created_at).total_seconds() / 3600), 1)
        self.assertIn("never invent steps", fake.calls[-1]["messages"][0]["content"])

    def test_a_cancellation_runs_the_whole_process(self):
        self.event("subscription.cancellation_scheduled")
        self.event("subscription.canceled")
        opened = services.open_cancellations()
        self.assertEqual(len(opened), 1)
        cancellation = Cancellation.objects.get()
        self.assertEqual((cancellation.customer, cancellation.scheduled, cancellation.status), ("Finca Norte", False, "reported"))
        self.assertIsNotNone(cancellation.crm_updated_at)
        self.assertTrue(ChangeRecord.objects.filter(object_type="clients", object_id=self.client_obj.pk, note="Cancellation reported by TerraCore").exists())
        self.assertTrue(Event.objects.filter(name="customer.cancellation_reported").exists())
        task = Task.objects.get(action="agents.cancellation_analysis")

        fake = FakeClaude(
            actions.CancellationAnalysis(likely_reason="Precio", analysis="Usaban poco el módulo de cosecha.", recoverable=True, recovery_offer="Plan más pequeño"),
            ProposalDraft(title="Volvamos a trabajar juntos", body="Propuesta"),
        )
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=fake):
            engine.execute(task.pk)
        task.refresh_from_db()
        self.assertEqual(task.status, Task.Status.DONE, task.result)
        cancellation.refresh_from_db()
        self.assertEqual((cancellation.status, cancellation.recoverable), ("recovery", True))
        self.assertEqual((cancellation.opportunity.kind, cancellation.proposal.status, cancellation.proposal.drafted_by_agent), (Opportunity.Kind.RECOVERY, Proposal.Status.DRAFT, True))

        self.login(self.owner)
        listed = self.client.get("/api/v1/support/cancellations/?open=true").json()[0]
        self.assertEqual((listed["proposal_status"], listed["proposal_title"]), ("draft", "Volvamos a trabajar juntos"))
        closed = self.post(f"/api/v1/support/cancellations/{cancellation.pk}/close/", {"outcome": "recovered", "note": "Aceptó el plan"}).json()
        self.assertEqual(closed["status"], "recovered")
        cancellation.opportunity.refresh_from_db()
        self.assertEqual(cancellation.opportunity.stage, Opportunity.Stage.WON)
        self.assertTrue(Event.objects.filter(name="customer.recovered").exists())
        self.assertEqual(self.post(f"/api/v1/support/cancellations/{cancellation.pk}/close/", {"outcome": "lost"}).status_code, 409)

    def test_the_agent_explains_a_churn_risk(self):
        Ticket.objects.create(product=self.product, account=self.account, requester_name="Ana", subject="Caído", body="x", priority="critical")
        services.compute_churn_risk()
        risk = ChurnRisk.objects.get()
        self.login(self.owner)
        fake = FakeClaude(actions.RiskAnalysis(analysis="Tiene un incidente abierto.", actions=["Llamar hoy"]))
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=fake):
            self.post(f"/api/v1/support/churn-risks/{risk.pk}/analyze/")
        risk.refresh_from_db()
        self.assertEqual((risk.analysis, risk.actions), ("Tiene un incidente abierto.", ["Llamar hoy"]))


class CustomerSuccessTests(SupportBase):
    def test_churn_risk_adds_up_the_signals_and_clears_when_they_go(self):
        self.account.current_subscription_status = "past_due"
        self.account.save()
        scheduled = self.event("subscription.cancellation_scheduled")
        SatisfactionResponse.objects.create(kind="csat", score=2, account=self.account, product=self.product, responded_at=timezone.now())
        self.assertEqual(services.compute_churn_risk(), 1)
        risk = ChurnRisk.objects.get(account=self.account)
        self.assertEqual((risk.score, risk.level, risk.customer), (90, "high", "Finca Norte"))
        self.assertEqual({item["key"] for item in risk.signals}, {"past_due", "cancellation_scheduled", "low_satisfaction"})
        self.assertEqual(Event.objects.filter(name="customer.churn_risk_high").count(), 1)
        services.compute_churn_risk()
        self.assertEqual(Event.objects.filter(name="customer.churn_risk_high").count(), 1)

        self.event("subscription.reactivated", when=scheduled.occurred_at + timedelta(hours=1))
        self.account.current_subscription_status = "active"
        self.account.save()
        SatisfactionResponse.objects.all().delete()
        self.assertEqual(services.compute_churn_risk(), 0)
        self.assertFalse(ChurnRisk.objects.exists())

    def test_a_client_without_accounts_is_at_risk_when_a_renewal_has_no_opportunity(self):
        self.account.client = None
        self.account.save()
        Contract.objects.create(client=self.client_obj, product=self.product, title="Soporte anual", status="active", start_date=timezone.localdate() - timedelta(days=300), renewal_date=timezone.localdate() + timedelta(days=20), value=1000, currency="COP")
        services.compute_churn_risk()
        risk = ChurnRisk.objects.get(client=self.client_obj, account=None)
        self.assertEqual((risk.score, risk.level, risk.signals[0]["key"]), (20, "low", "renewal_without_opportunity"))

    def test_a_reactivated_subscription_closes_the_cancellation_as_recovered(self):
        canceled = self.event("subscription.canceled")
        services.open_cancellations()
        self.event("subscription.reactivated", when=canceled.occurred_at + timedelta(days=2))
        services.open_cancellations()
        self.assertEqual(Cancellation.objects.get().status, "recovered")

    def test_an_onboarding_copies_a_guide_and_finishes_with_its_last_step(self):
        guide = ProcessGuide.objects.create(title="Onboarding TerraCore", when_to_use="New farm")
        for position, content in enumerate(["Crear la finca", "Importar lotes"], start=1):
            ProcessStep.objects.create(guide=guide, position=position, content=content)
        self.login(self.seller)
        created = self.post("/api/v1/support/onboardings/", {"customer": "Finca Norte", "product": self.product.pk, "started_on": "2026-12-01", "guide": guide.pk}).json()
        self.assertEqual(([step["title"] for step in created["steps"]], created["progress"]), (["Crear la finca", "Importar lotes"], {"done": 0, "total": 2}))
        for step in created["steps"]:
            result = self.post(f"/api/v1/support/onboardings/{created['id']}/step/", {"step": step["id"], "done": True}).json()
        self.assertEqual((result["status"], result["progress"]["done"]), ("done", 2))
        typed = self.post("/api/v1/support/onboardings/", {"customer": "Agro Sur", "started_on": "2026-12-01", "steps_text": "Crear usuarios\n\nCapacitar"}).json()
        self.assertEqual([step["title"] for step in typed["steps"]], ["Crear usuarios", "Capacitar"])
        reopened = self.post(f"/api/v1/support/onboardings/{created['id']}/step/", {"step": created["steps"][0]["id"], "done": False}).json()
        self.assertEqual((reopened["status"], reopened["completed_on"]), ("active", None))

    def test_csat_and_nps_of_the_period(self):
        self.login(self.seller)
        for kind, score in (("csat", 5), ("csat", 4), ("csat", 2), ("nps", 10), ("nps", 9), ("nps", 3)):
            self.assertEqual(self.post("/api/v1/support/satisfaction/", {"kind": kind, "score": score, "product": self.product.pk, "responded_at": timezone.now().isoformat()}).status_code, 201)
        self.assertEqual(self.post("/api/v1/support/satisfaction/", {"kind": "csat", "score": 9, "responded_at": timezone.now().isoformat()}).status_code, 400)
        summary = self.client.get("/api/v1/support/satisfaction/summary/").json()
        self.assertEqual((summary["csat_satisfied_share"], summary["nps"], summary["promoters"]), (0.6667, 33.3, 2))


class HelpCenterTests(SupportBase):
    def test_only_published_articles_of_public_products_are_public(self):
        hidden = Product.objects.create(name="Internal", description="x")
        HelpArticle.objects.create(product=self.product, slug="primeros-pasos", title="Primeros pasos", body="Crea tu finca.", published=True)
        HelpArticle.objects.create(product=self.product, slug="borrador", title="Borrador", body="x")
        HelpArticle.objects.create(product=hidden, slug="interno", title="Interno", body="x", published=True)
        HelpArticle.objects.create(product=self.product, slug="first-steps", language="en", title="First steps", body="x", published=True)
        articles = self.client.get("/api/public/v1/help/?lang=es").json()["articles"]
        self.assertEqual([item["title"] for item in articles], ["Primeros pasos"])
        self.assertEqual(len(self.client.get("/api/public/v1/help/?lang=all&product=terracore").json()["articles"]), 2)

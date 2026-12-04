from datetime import date, timedelta
from decimal import Decimal
from unittest import mock

from django.test import override_settings
from django.utils import timezone

from api.tests import APITestCaseBase
from commercial import services
from commercial.actions import FollowUpDraft, ProposalDraft
from commercial.models import Contract, Demo, Proposal, ProposalTemplate
from governance.models import ChangeRecord
from orchestration import claude
from orchestration.tests.test_orchestration import FakeClaude, worker
from os_ui.models import CommercialRelationship, Opportunity
from work import engine
from work.models import Event, Task

JSON = "application/json"


class CommercialCycleBase(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.opportunity.client = self.client_obj
        self.opportunity.amount, self.opportunity.currency = Decimal("12000000"), "COP"
        self.opportunity.save()
        CommercialRelationship.objects.create(client=self.client_obj, product=self.product)
        self.seller = self._make_user("seller", "os-commercial", products=[self.product], sections=["commercial"])
        self.owner = self._make_user("owner", "os-owner")

    def login(self, user):
        from django_otp.plugins.otp_totp.models import TOTPDevice

        self.client.force_login(user)
        session = self.client.session
        session["otp_device_id"] = TOTPDevice.objects.get(user=user).persistent_id
        session.save()

    def post(self, url, data=None):
        return self.client.post(url, data or {}, content_type=JSON)


class ProposalFlowTests(CommercialCycleBase):
    def test_a_proposal_is_versioned_approved_by_the_owner_and_only_then_sent(self):
        self.login(self.seller)
        template = ProposalTemplate.objects.create(name="Software", body="Propuesta para {client}: {offer} por {amount} {currency}. {missing}")
        created = self.post("/api/v1/commercial/proposals/", {"opportunity": self.opportunity.pk, "title": "TerraCore rollout", "template": template.pk, "amount": "12000000", "currency": "cop"})
        self.assertEqual(created.status_code, 201, created.content)
        proposal = Proposal.objects.get()
        self.assertEqual(proposal.current.body, "Propuesta para Finca Norte: TerraCore por 12,000,000.00 COP. {missing}")
        base = f"/api/v1/commercial/proposals/{proposal.pk}"

        self.assertEqual(self.post(f"{base}/mark-sent/").status_code, 409)
        self.assertEqual(self.post(f"{base}/submit/").json()["status"], "pending")
        self.assertEqual(self.post(f"{base}/approve/").status_code, 403)

        self.login(self.owner)
        approved = self.post(f"{base}/approve/").json()
        self.assertEqual((approved["status"], approved["approved_by_name"]), ("approved", "Alex Rivera"))

        revised = self.post(f"{base}/revise/", {"body": "Nueva versión", "amount": "11000000", "currency": "COP", "notes": "Discount"}).json()
        self.assertEqual((revised["status"], revised["current"]["number"], len(revised["versions"])), ("draft", 2, 2))
        self.post(f"{base}/submit/")
        self.post(f"{base}/approve/")
        sent = self.post(f"{base}/mark-sent/").json()
        self.assertEqual(sent["status"], "sent")
        self.assertEqual(self.post(f"{base}/revise/", {"body": "x"}).status_code, 409)
        self.assertEqual(self.post(f"{base}/outcome/", {"outcome": "accepted"}).json()["status"], "accepted")
        self.assertEqual(
            list(Event.objects.filter(name__startswith="proposal.").values_list("name", flat=True).order_by("pk")),
            ["proposal.submitted", "proposal.approved", "proposal.submitted", "proposal.approved", "proposal.accepted"],
        )
        self.assertTrue(ChangeRecord.objects.filter(object_type="proposals", action=ChangeRecord.Action.APPROVE).exists())

    def test_a_salesperson_only_reaches_opportunities_in_scope(self):
        other = Opportunity.objects.create(party_name="Hidden", service=self.service, next_action="x", follow_up_date=date.today())
        other_product = self.product.__class__.objects.create(name="OKroot", description="x")
        other.service, other.product = None, other_product
        other.save()
        self.login(self.seller)
        refused = self.post("/api/v1/commercial/proposals/", {"opportunity": other.pk, "title": "Nope", "body": "x"})
        self.assertEqual(refused.status_code, 400)
        self.assertEqual(self.post("/api/v1/commercial/proposals/", {"opportunity": self.opportunity.pk, "title": "Empty"}).status_code, 400)

    def test_read_only_reads_but_cannot_write(self):
        reader = self._make_user("reader", "os-read-only")
        self.login(reader)
        self.assertEqual(self.client.get("/api/v1/commercial/proposals/").status_code, 200)
        self.assertEqual(self.post("/api/v1/commercial/proposals/", {"opportunity": self.opportunity.pk, "title": "x", "body": "x"}).status_code, 403)


class ContractTests(CommercialCycleBase):
    def contract(self, **fields):
        values = {"client": self.client_obj, "product": self.product, "title": "TerraCore annual", "status": Contract.Status.ACTIVE, "start_date": date.today() - timedelta(days=300), "renewal_date": date.today() + timedelta(days=20), "value": Decimal("1500000"), "currency": "COP", "billing": "monthly"}
        values.update(fields)
        return Contract.objects.create(**values)

    def test_only_the_owner_writes_contracts_and_a_salesperson_can_start_a_renewal(self):
        self.login(self.seller)
        payload = {"client": self.client_obj.pk, "title": "X", "start_date": "2026-01-01", "value": "10", "currency": "usd"}
        self.assertEqual(self.post("/api/v1/commercial/contracts/", payload).status_code, 403)
        self.login(self.owner)
        created = self.post("/api/v1/commercial/contracts/", payload)
        self.assertEqual((created.status_code, created.json()["currency"]), (201, "USD"))
        bad = self.post("/api/v1/commercial/contracts/", {**payload, "end_date": "2025-01-01"})
        self.assertEqual(bad.status_code, 400)

        contract = self.contract()
        self.login(self.seller)
        self.assertEqual([item["id"] for item in self.client.get("/api/v1/commercial/contracts/?renewal_due=1").json()], [contract.pk])
        first = self.post(f"/api/v1/commercial/contracts/{contract.pk}/renew/")
        self.assertEqual(first.status_code, 201)
        again = self.post(f"/api/v1/commercial/contracts/{contract.pk}/renew/")
        self.assertEqual((again.status_code, again.json()["opportunity"]), (200, first.json()["opportunity"]))
        renewal = Opportunity.objects.get(pk=first.json()["opportunity"])
        self.assertEqual((renewal.kind, renewal.contract, renewal.amount, renewal.owner), ("renewal", contract, Decimal("1500000"), self.seller))

    def test_renewal_reminders_open_one_task_per_renewal_date(self):
        due = self.contract()
        self.contract(title="Later", renewal_date=date.today() + timedelta(days=200))
        self.contract(title="Ended", status=Contract.Status.ENDED)
        created = services.renewal_reminders()
        self.assertEqual([task.external_ref for task in created], [f"contract-renewal:{due.pk}:{due.renewal_date.isoformat()}"])
        self.assertEqual(created[0].assignee, self.owner)
        self.assertEqual(services.renewal_reminders(), [])
        self.assertEqual(Event.objects.filter(name="contract.renewal_due").count(), 1)

    def test_summary_keeps_currencies_apart_and_counts_conversion(self):
        self.contract()
        Opportunity.objects.create(party_name="Won", product=self.product, stage="won", amount=Decimal("5"), currency="USD", next_action="x", follow_up_date=date.today())
        Opportunity.objects.create(party_name="Lost", product=self.product, stage="lost", next_action="x", follow_up_date=date.today())
        Opportunity.objects.create(party_name="Open USD", product=self.product, amount=Decimal("7"), currency="USD", kind="upsell", next_action="x", follow_up_date=date.today())
        Demo.objects.create(opportunity=self.opportunity, scheduled_at=timezone.now() + timedelta(days=2))
        summary = self.client.get("/api/v1/commercial/summary/").json()
        self.assertEqual(summary["pipeline"]["value"], {"COP": "12000000.00", "USD": "7.00"})
        self.assertEqual(summary["pipeline"]["by_kind"], {"new": 1, "upsell": 1})
        self.assertEqual(summary["conversion_90d"], {"won": 1, "lost": 1, "rate": 0.5})
        self.assertEqual((summary["contracts"]["active"], len(summary["contracts"]["renewals_60d"]), summary["demos_upcoming"]), (1, 1, 1))


@override_settings(ANTHROPIC_API_KEY="test-key")
class CommercialAgentTests(CommercialCycleBase):
    def test_the_agent_drafts_a_proposal_that_still_needs_approval(self):
        worker(self.owner, "Commercial", "commercial")
        fake = FakeClaude(ProposalDraft(title="Propuesta TerraCore", body="Alcance y entregables"))
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=fake):
            answer = self.post(f"/api/v1/commercial/opportunities/{self.opportunity.pk}/draft-proposal/")
        self.assertEqual((answer.status_code, answer.json()["status"]), (200, "done"), answer.content)
        proposal = Proposal.objects.get(pk=answer.json()["proposal"])
        self.assertEqual((proposal.status, proposal.drafted_by_agent, proposal.current.amount), ("draft", True, Decimal("12000000.00")))
        self.assertIn("Finca Norte", fake.calls[0]["messages"][0]["content"])

    def test_without_a_commercial_agent_the_draft_fails_with_a_clear_message(self):
        answer = self.post(f"/api/v1/commercial/opportunities/{self.opportunity.pk}/draft-proposal/").json()
        self.assertEqual(answer["status"], "failed")
        self.assertIn("No worker agent", answer["error"])

    def test_followups_become_tasks_for_the_salesperson_and_are_not_repeated(self):
        worker(self.owner, "Commercial", "commercial")
        self.opportunity.owner, self.opportunity.follow_up_date = self.seller, date.today()
        self.opportunity.save()
        fake = FakeClaude(FollowUpDraft(subject="Seguimiento", message="Hola Ana", suggested_next_step="Agendar demo"))
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=fake):
            task = engine.spawn(title="Follow-ups", action="agents.commercial_followups", created_by=self.owner)
            engine.execute(task.pk)
            again = engine.spawn(title="Follow-ups again", action="agents.commercial_followups", created_by=self.owner)
            engine.execute(again.pk)
        followup = Task.objects.get(external_ref__startswith="followup:")
        self.assertEqual((followup.assignee, followup.department), (self.seller, "commercial"))
        self.assertIn("Hola Ana", followup.description)
        self.assertEqual(len(fake.calls), 1)

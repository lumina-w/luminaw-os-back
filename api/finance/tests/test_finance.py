import uuid
from datetime import timedelta
from decimal import Decimal
from unittest import mock

import httpx
from django.test import override_settings
from django.utils import timezone

from commercial.tests.test_commercial import CommercialCycleBase
from finance import actions, services
from finance.models import ExchangeRate, Expense, FinanceReport, Invoice
from infra.models import Subscription
from integrations.models import CommercialEvent, ExternalAccount, ProductCatalog, ProductSource
from orchestration import claude
from orchestration.tests.test_orchestration import FakeClaude, worker
from projects.models import ClientProject, Story
from work.models import Run, Task


class FinanceBase(CommercialCycleBase):
    def setUp(self):
        super().setUp()
        self.today = timezone.localdate()
        ExchangeRate.objects.create(date=self.today - timedelta(days=40), currency="USD", cop_per_unit=Decimal("4000"))

    def invoice(self, **fields):
        values = {"number": f"FV-{Invoice.objects.count() + 1}", "client": self.client_obj, "concept": "Build", "issue_date": self.today, "due_date": self.today + timedelta(days=30), "amount": Decimal("1000000"), "currency": "COP"}
        values.update(fields)
        return Invoice.objects.create(**values)


class MoneyFlowTests(FinanceBase):
    def test_an_expense_is_paid_only_after_the_owner_approves_it(self):
        self.login(self.seller)
        created = self.post("/api/v1/finance/expenses/", {"date": self.today.isoformat(), "description": "Client visit", "category": "other", "amount": "120000", "currency": "cop", "status": "paid"})
        self.assertEqual((created.status_code, created.json()["status"], created.json()["currency"]), (201, "requested", "COP"))
        expense_id = created.json()["id"]
        self.assertEqual(self.post(f"/api/v1/finance/expenses/{expense_id}/approve/").status_code, 403)
        self.assertEqual([item["id"] for item in self.client.get("/api/v1/finance/expenses/").json()], [expense_id])

        self.login(self.owner)
        self.assertEqual(self.post(f"/api/v1/finance/expenses/{expense_id}/pay/").status_code, 409)
        self.assertEqual(self.post(f"/api/v1/finance/expenses/{expense_id}/approve/").json()["status"], "approved")
        paid = self.post(f"/api/v1/finance/expenses/{expense_id}/pay/", {"paid_on": self.today.isoformat()}).json()
        self.assertEqual((paid["status"], paid["paid_on"]), ("paid", self.today.isoformat()))
        self.assertEqual(self.client.delete(f"/api/v1/finance/expenses/{expense_id}/").status_code, 400)

    def test_invoices_go_from_draft_to_issued_to_paid(self):
        self.login(self.seller)
        payload = {"number": "FV-100", "client": self.client_obj.pk, "concept": "Sprint 1", "issue_date": self.today.isoformat(), "due_date": self.today.isoformat(), "amount": "500", "currency": "usd"}
        self.assertEqual(self.post("/api/v1/finance/invoices/", payload).status_code, 403)
        self.login(self.owner)
        invoice = self.post("/api/v1/finance/invoices/", payload).json()
        self.assertEqual(self.post(f"/api/v1/finance/invoices/{invoice['id']}/paid/").status_code, 409)
        self.post(f"/api/v1/finance/invoices/{invoice['id']}/issue/")
        self.assertEqual(self.client.patch(f"/api/v1/finance/invoices/{invoice['id']}/", {"amount": "1"}, content_type="application/json").status_code, 400)
        self.assertEqual(self.post(f"/api/v1/finance/invoices/{invoice['id']}/paid/").json()["status"], "paid")
        self.assertEqual(self.post(f"/api/v1/finance/invoices/{invoice['id']}/void/").status_code, 409)

    def test_the_month_converts_to_cop_with_the_rate_of_the_day(self):
        self.invoice(status="paid", paid_on=self.today, amount=Decimal("2000000"))
        self.invoice(status="paid", paid_on=self.today, amount=Decimal("100"), currency="USD")
        self.invoice(status="issued", due_date=self.today, issue_date=self.today - timedelta(days=5), amount=Decimal("300000"))
        self.invoice(status="paid", paid_on=self.today, amount=Decimal("10"), currency="EUR")
        Expense.objects.create(date=self.today, description="Contractor", category="contractors", amount=Decimal("500000"), currency="COP", status="paid", paid_on=self.today)
        Expense.objects.create(date=self.today, description="Not approved", amount=Decimal("999999"), currency="COP")
        Subscription.objects.create(provider="Hostinger", service="VPS", amount=Decimal("120"), currency="USD", period="yearly")
        Run.objects.create(cost_usd=Decimal("2.5"))
        overview = self.client.get("/api/v1/finance/overview/").json()
        self.assertEqual(overview["income"]["invoices"]["cop"], "2400000.00")
        self.assertEqual(overview["income"]["invoices"]["unconverted"], ["EUR"])
        self.assertEqual(overview["costs"]["operating"]["cop"], "50000.00")  # 10 USD a month of VPS + 2.5 USD of AI
        self.assertEqual((overview["costs"]["cop"], overview["net_cop"]), ("550000.00", "1850000.00"))
        self.assertEqual((overview["receivable"]["cop"], overview["expenses_waiting_approval"]), ("300000.00", 1))
        flow = self.client.get("/api/v1/finance/cash-flow/?months=3").json()
        self.assertEqual((len(flow), flow[-1]["net_cop"]), (3, "1850000.00"))

    def test_read_only_reads_finance_and_a_salesperson_does_not(self):
        reader = self._make_user("reader", "os-read-only")
        self.login(reader)
        self.assertEqual(self.client.get("/api/v1/finance/overview/").status_code, 200)
        self.login(self.seller)
        self.assertEqual(self.client.get("/api/v1/finance/overview/").status_code, 403)


class SubscriptionRevenueTests(FinanceBase):
    def setUp(self):
        super().setUp()
        self.source = ProductSource.objects.create(slug="terracore", name="TerraCore", product=self.product, base_url="https://terracore.example/internal/commercial/v1")
        ProductCatalog.objects.create(source=self.source, plans=[
            {"code": "pro", "prices": [{"currency": "USD", "interval": "month", "amount": "30.00"}, {"currency": "COP", "interval": "month", "amount": "120000.00"}]},
            {"code": "annual", "prices": [{"currency": "COP", "interval": "year", "amount": "1200000.00"}]},
        ])
        now = timezone.now()
        for index, (plan, state) in enumerate([("pro", "active"), ("annual", "past_due"), ("pro", "canceled"), ("legacy", "active")]):
            ExternalAccount.objects.create(source=self.source, external_id=f"a{index}", account_type="company", status="active", source_created_at=now, source_updated_at=now, current_plan_code=plan, current_subscription_status=state)
        self.event("subscription.canceled", "a2")
        self.event("payment.succeeded", "a0", {"amount_minor": 12000000, "currency": "COP", "refunded_amount_minor": 0}, subject="p1")
        self.event("payment.succeeded", "a1", {"amount_minor": 3000, "currency": "USD"}, subject="p2")
        self.event("payment.refunded", "a1", {"amount_minor": 3000, "currency": "USD", "refunded_amount_minor": 3000}, subject="p2")

    def event(self, kind, account, data=None, subject=""):
        sequence = CommercialEvent.objects.count() + 1
        CommercialEvent.objects.create(source=self.source, event_id=uuid.uuid4(), sequence=sequence, type=kind, occurred_at=timezone.now(), account_id=account, subject_id=subject, data=data or {})

    def test_mrr_arr_churn_and_collections_per_product(self):
        row = self.client.get("/api/v1/finance/subscriptions/").json()["products"][0]
        self.assertEqual((row["active_subscriptions"], row["unpriced_subscriptions"]), (3, 1))
        self.assertEqual(row["mrr"]["by_currency"], {"COP": "220000.00"})  # 120000 + 1200000 / 12
        self.assertEqual(row["arr_cop"], "2640000.00")
        self.assertEqual((row["churned"], row["churn_rate"]), (1, 0.25))
        self.assertEqual(row["collected"]["by_currency"], {"COP": "120000.00", "USD": "0.00"})

    def test_product_profitability_nets_collections_against_its_costs(self):
        Subscription.objects.create(provider="Vercel", service="Pro", product=self.product, amount=Decimal("20"), currency="USD")
        task = Task.objects.create(title="AI work", product=self.product)
        Run.objects.create(task=task, cost_usd=Decimal("1"))
        row = self.client.get("/api/v1/finance/profitability/").json()["products"][0]
        self.assertEqual((row["product"], row["revenue"]["cop"], row["cost"]["cop"], row["margin_cop"]), ("TerraCore", "120000.00", "84000.00", "36000.00"))


class ProjectProfitabilityAndAgentTests(FinanceBase):
    def test_project_profitability_counts_hours_expenses_and_ai(self):
        project = ClientProject.objects.create(name="App", client=self.client_obj, budget=Decimal("10000000"), currency="COP", hourly_cost=Decimal("50000"))
        task = Task.objects.create(title="Story")
        Story.objects.create(project=project, task=task, actual_hours=Decimal("10"))
        Run.objects.create(task=task, cost_usd=Decimal("0.5"))
        self.invoice(project=project, status="paid", paid_on=self.today, amount=Decimal("3000000"))
        self.invoice(project=project, status="issued", amount=Decimal("2000000"))
        Expense.objects.create(project=project, date=self.today, description="License", amount=Decimal("100000"), currency="COP", status="paid", paid_on=self.today)
        row = self.client.get("/api/v1/finance/profitability/").json()["projects"][0]
        self.assertEqual((row["invoiced"]["cop"], row["collected"]["cop"]), ("5000000.00", "3000000.00"))
        self.assertEqual((row["cost"]["cop"], row["margin_cop"]), ("602000.00", "2398000.00"))

    @override_settings(ANTHROPIC_API_KEY="test-key")
    def test_the_monthly_report_lists_anomalies_and_uses_the_finance_agent(self):
        self.invoice(status="issued", issue_date=self.today - timedelta(days=60), due_date=self.today - timedelta(days=30))
        worker(self.owner, "Finance", "finance")
        with mock.patch.object(claude.anthropic, "Anthropic", return_value=FakeClaude(actions.FinanceText(body="Informe financiero"))):
            report = self.post("/api/v1/finance/reports/compose/").json()
        self.assertEqual((report["body"], report["written_by_agent"]), ("Informe financiero", True))
        self.assertTrue(any("overdue" in item for item in report["anomalies"]))

    def test_without_a_finance_agent_the_report_is_the_facts(self):
        report = actions.compose()
        self.assertFalse(report.written_by_agent)
        self.assertIn("Net:", report.body)
        self.assertEqual(FinanceReport.objects.count(), 1)


@override_settings(TRM_SOURCE_URL="https://trm.example/resource.json")
class TrmTests(FinanceBase):
    def test_the_trm_is_stored_for_every_day_it_applies(self):
        rows = [{"valor": "4100.50", "unidad": "COP", "vigenciadesde": (self.today - timedelta(days=2)).isoformat() + "T00:00:00.000", "vigenciahasta": self.today.isoformat() + "T00:00:00.000"}, {"valor": "bad"}]
        transport = httpx.MockTransport(lambda request: httpx.Response(200, json=rows))
        with httpx.Client(transport=transport) as client:
            self.assertEqual(services.fetch_trm(client=client), 3)
        self.assertEqual(services.rate("USD", self.today), Decimal("4100.5000"))
        self.assertEqual(services.rate("cop", self.today), Decimal(1))
        self.assertIsNone(services.rate("EUR", self.today))

    def test_without_a_source_nothing_is_fetched(self):
        with override_settings(TRM_SOURCE_URL=""):
            self.assertEqual(services.fetch_trm(), 0)


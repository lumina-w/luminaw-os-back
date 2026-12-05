from datetime import timedelta
from decimal import Decimal

from django.utils import timezone

from engineering.tests.test_engineering import PlatformBase
from executive import services
from executive.models import KPIValue
from finance.models import ExchangeRate, Expense, Invoice
from finance.services import month_start, shift_month
from integrations.models import ActivityDaily, ProductSource
from os_ui.models import Opportunity
from security.models import Vulnerability
from work.models import Run, Task

JSON = "application/json"


class ExecutiveBase(PlatformBase):
    """A month with known numbers, so every KPI can be checked against a hand computation."""

    def setUp(self):
        super().setUp()
        self.today = timezone.localdate()
        ExchangeRate.objects.create(date=self.today - timedelta(days=40), currency="USD", cop_per_unit=Decimal("4000"))
        Invoice.objects.create(number="FV-1", client=self.client_obj, concept="Build", issue_date=self.today, due_date=self.today, amount=Decimal("3000000"), currency="COP", status="paid", paid_on=self.today)
        Invoice.objects.create(number="FV-2", client=self.client_obj, concept="Support", issue_date=self.today, due_date=self.today, amount=Decimal("250"), currency="USD", status="paid", paid_on=self.today)
        Expense.objects.create(date=self.today, description="Contractor", amount=Decimal("800000"), currency="COP", status="paid", paid_on=self.today)
        Run.objects.create(cost_usd=Decimal("5"))
        # Pipeline: 12,000,000 COP (from the base opportunity) + 1,000 USD = 16,000,000 COP; the won one is out.
        Opportunity.objects.create(party_name="Finca Sur", product=self.product, stage="proposal", amount=Decimal("1000"), currency="USD", next_action="Call", follow_up_date=self.today)
        Opportunity.objects.create(party_name="Won", product=self.product, stage="won", amount=Decimal("5000000"), currency="COP", next_action="-", follow_up_date=self.today)
        Opportunity.objects.create(party_name="Lost 1", product=self.product, stage="lost", next_action="-", follow_up_date=self.today)
        Opportunity.objects.create(party_name="Lost 2", product=self.product, stage="lost", next_action="-", follow_up_date=self.today)
        for index in range(3):
            Vulnerability.objects.create(title=f"V{index}", product=self.product, due_on=self.today, status="fixed" if index == 0 else "open")
        Task.objects.create(title="Done", product=self.product, status="done", completed_at=timezone.now())
        Task.objects.create(title="Open", product=self.product)
        source = ProductSource.objects.create(slug="okroot", name="OKRoot", product=self.product, base_url="https://okroot.example/internal/commercial/v1")
        ActivityDaily.objects.create(source=source, date=self.today, registered_users=200, new_users=5, active_users_1d=30, active_users_7d=60, active_users_30d=120)

    def kpi(self, **fields):
        response = self.post("/api/v1/executive/kpis/", fields)
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()


class KPITests(ExecutiveBase):
    def test_the_dashboard_reproduces_the_hand_computed_kpis(self):
        self.kpi(key="income", name="Income", metric="revenue_cop", target="4000000")
        self.kpi(key="net", name="Net", metric="net_cop")
        self.kpi(key="pipeline", name="Pipeline", metric="pipeline_cop", product=self.product.pk)
        self.kpi(key="win", name="Win rate", metric="win_rate", target="50")
        self.kpi(key="vulns", name="Open vulnerabilities", metric="open_vulnerabilities", direction="lower", target="1")
        self.kpi(key="users", name="Active users", metric="active_users_30d", product=self.product.pk)
        self.kpi(key="tasks", name="Tasks done", metric="tasks_completed")
        self.kpi(key="ai", name="AI cost", metric="ai_cost_usd")
        rows = {row["key"]: row for row in self.client.get("/api/v1/executive/dashboard/").json()["kpis"]}
        # Income: 3,000,000 + 250 USD x 4,000 = 4,000,000 COP. Costs: 800,000 + 5 USD x 4,000 of AI = 820,000.
        self.assertEqual((Decimal(rows["income"]["value"]), rows["income"]["status"]), (Decimal("4000000"), "on_track"))
        self.assertEqual(Decimal(rows["net"]["value"]), Decimal("3180000"))
        self.assertEqual(Decimal(rows["pipeline"]["value"]), Decimal("16000000"))
        self.assertEqual((Decimal(rows["win"]["value"]), rows["win"]["status"]), (Decimal("33.33"), "off_track"))  # 1 won of 3 closed
        self.assertEqual((Decimal(rows["vulns"]["value"]), rows["vulns"]["status"]), (Decimal(2), "off_track"))
        self.assertEqual(Decimal(rows["users"]["value"]), Decimal(120))
        self.assertEqual(Decimal(rows["tasks"]["value"]), Decimal(1))
        self.assertEqual(Decimal(rows["ai"]["value"]), Decimal("5"))
        self.assertEqual(services.refresh(), 8)
        self.assertEqual(KPIValue.objects.get(kpi__key="income", period=month_start(self.today)).value, Decimal("4000000"))

    def test_a_company_metric_cannot_be_scoped_to_a_product_and_unknown_metrics_are_refused(self):
        self.assertEqual(self.post("/api/v1/executive/kpis/", {"key": "x", "name": "x", "metric": "revenue_cop", "product": self.product.pk}).status_code, 400)
        self.assertEqual(self.post("/api/v1/executive/kpis/", {"key": "y", "name": "y", "metric": "made_up"}).status_code, 400)
        self.assertEqual(len(self.client.get("/api/v1/executive/metrics/").json()), 17)

    def test_a_manual_kpi_keeps_its_monthly_history(self):
        nps = self.kpi(key="nps", name="NPS", unit="count", target="40")
        last = shift_month(month_start(self.today), -1)
        self.assertEqual(self.post(f"/api/v1/executive/kpis/{nps['id']}/values/", {"period": f"{last:%Y-%m}", "value": "35"}).status_code, 200)
        self.post(f"/api/v1/executive/kpis/{nps['id']}/values/", {"period": f"{self.today:%Y-%m}", "value": "42", "note": "Survey of December"})
        self.assertEqual(self.post(f"/api/v1/executive/kpis/{nps['id']}/values/", {"period": "2026-13", "value": "1"}).status_code, 400)
        row = next(item for item in self.client.get("/api/v1/executive/dashboard/").json()["kpis"] if item["key"] == "nps")
        self.assertEqual((row["status"], [Decimal(point["value"]) for point in row["history"]]), ("on_track", [Decimal(35), Decimal(42)]))
        computed = self.kpi(key="inc", name="Income", metric="revenue_cop")
        self.assertEqual(self.post(f"/api/v1/executive/kpis/{computed['id']}/values/", {"period": f"{self.today:%Y-%m}", "value": "1"}).status_code, 409)

    def test_the_dashboard_brings_finance_product_health_alerts_and_decisions(self):
        board = self.client.get("/api/v1/executive/dashboard/").json()
        self.assertEqual(Decimal(board["finance"]["income_cop"]), Decimal("4000000"))
        health = next(row for row in board["products"] if row["product"] == self.product.pk)
        self.assertEqual((health["open_vulnerabilities"], health["active_users_30d"], health["repositories"]), (2, 120, 1))
        self.assertEqual(self.client.get("/api/v1/executive/dashboard/?month=2026-99").status_code, 400)

    def test_a_reader_reads_and_a_salesperson_does_not(self):
        self.login(self.reader)
        self.assertEqual(self.client.get("/api/v1/executive/dashboard/").status_code, 200)
        self.assertEqual(self.post("/api/v1/executive/kpis/", {"key": "z", "name": "z"}).status_code, 403)
        self.login(self.seller)
        self.assertEqual(self.client.get("/api/v1/executive/dashboard/").status_code, 403)


class DecisionTests(ExecutiveBase):
    def test_a_decision_is_proposed_decided_and_reversed_with_its_reason(self):
        created = self.post("/api/v1/executive/decisions/", {"title": "Raise the Pro price", "context": "Churn is low and costs rose", "product": self.product.pk, "status": "decided", "review_on": self.today.isoformat()}).json()
        self.assertEqual(created["status"], "proposed")
        self.assertEqual(self.post(f"/api/v1/executive/decisions/{created['id']}/decide/", {"text": " "}).status_code, 409)
        decided = self.post(f"/api/v1/executive/decisions/{created['id']}/decide/", {"text": "Raise it 10% from January"}).json()
        self.assertEqual((decided["status"], decided["decided_by_name"]), ("decided", "Alex Rivera"))
        self.assertEqual(self.client.get("/api/v1/executive/dashboard/").json()["decisions"]["to_review"], 1)
        reversed_ = self.post(f"/api/v1/executive/decisions/{created['id']}/reverse/", {"text": "Two large clients objected"}).json()
        self.assertEqual(reversed_["status"], "reversed")
        self.assertIn("Reversed: Two large clients objected", reversed_["decision"])

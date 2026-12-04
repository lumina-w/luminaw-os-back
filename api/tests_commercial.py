from datetime import date, timedelta

from django_otp.plugins.otp_totp.models import TOTPDevice

from api.tests import APITestCaseBase
from governance.models import Approval
from os_ui.models import Client, CommercialRelationship, Contact, Opportunity, Product, PublishState

JSON = "application/json"


class CommercialBaseTests(APITestCaseBase):
    """Stage 1.7: a salesperson manages their own pipeline within assigned products, under the approval rules."""

    def setUp(self):
        super().setUp()
        self.other_product = Product.objects.create(name="OKroot", description="x", state=PublishState.ACTIVE)
        CommercialRelationship.objects.create(client=self.client_obj, product=self.product)
        self.hidden_client = Client.objects.create(name="Hidden SAS", contact_name="H", email="h@example.com")
        CommercialRelationship.objects.create(client=self.hidden_client, product=self.other_product)
        self.seller = self._make_user("seller", "os-commercial", products=[self.product], sections=["catalog", "commercial"], can_request=True)
        self.owner = self._make_user("owner-commercial", "os-owner")

    def login(self, user):
        self.client.force_login(user)
        session = self.client.session
        session["otp_device_id"] = TOTPDevice.objects.get(user=user).persistent_id
        session.save()

    def propose(self, **overrides):
        payload = {
            "party_name": "Finca Sur",
            "product": self.product.pk,
            "stage": "conversation",
            "amount": "1200.00",
            "currency": "usd",
            "owner": self.seller.pk,
            "expected_close_date": (date.today() + timedelta(days=30)).isoformat(),
            "next_action": "Send pricing",
            "follow_up_date": (date.today() + timedelta(days=2)).isoformat(),
        }
        payload.update(overrides)
        return self.client.post("/api/v1/opportunities/", payload, content_type=JSON)

    def test_salesperson_requests_an_opportunity_that_the_owner_approves(self):
        self.login(self.seller)
        self.assertEqual(self.propose(currency="").status_code, 400)
        self.assertEqual(self.propose(product=self.other_product.pk).status_code, 403)
        requested = self.propose()
        self.assertEqual(requested.status_code, 202, requested.content)
        approval = Approval.objects.get(resource="opportunities")

        self.login(self.owner)
        self.assertEqual(self.client.post(f"/api/v1/approvals/{approval.pk}/approve/", {}, content_type=JSON).status_code, 200)
        created = Opportunity.objects.get(party_name="Finca Sur")
        self.assertEqual((created.amount, created.currency, created.owner), (1200, "USD", self.seller))

        self.login(self.seller)
        mine = self.client.get("/api/v1/opportunities/?mine=1").json()
        self.assertEqual([item["party_name"] for item in mine], ["Finca Sur"])
        self.assertEqual(mine[0]["owner_name"], "Alex Rivera")

    def test_contacts_are_separate_from_companies_and_scoped(self):
        created = self.client.post("/api/v1/contacts/", {"client": self.client_obj.pk, "name": "Ana Gómez", "role": "CFO", "email": "ana@finca.example"}, content_type=JSON)
        self.assertEqual(created.status_code, 201, created.content)
        Contact.objects.create(client=self.hidden_client, name="Hidden person")
        self.login(self.seller)
        names = [item["name"] for item in self.client.get("/api/v1/contacts/").json()]
        self.assertEqual(names, ["Ana Gómez"])
        refused = self.client.post("/api/v1/contacts/", {"client": self.hidden_client.pk, "name": "Nope"}, content_type=JSON)
        self.assertEqual(refused.status_code, 400)
        self.assertEqual(self.client.post("/api/v1/contacts/", {"client": self.client_obj.pk, "name": "Luis"}, content_type=JSON).status_code, 202)

    def test_commercial_tasks_are_assignable_to_a_salesperson(self):
        created = self.client.post("/api/v1/tasks/", {"title": "Call Finca Sur", "department": "commercial", "assignee": self.seller.pk, "product": self.product.pk}, content_type=JSON)
        self.assertEqual(created.status_code, 201, created.content)
        self.client.post("/api/v1/tasks/", {"title": "Fix bug", "department": "engineering", "assignee": self.seller.pk}, content_type=JSON)
        self.login(self.seller)
        mine = self.client.get("/api/v1/tasks/?mine=1&department=commercial").json()
        self.assertEqual([task["title"] for task in mine], ["Call Finca Sur"])
        done = self.client.post(f"/api/v1/tasks/{mine[0]['id']}/complete/", {}, content_type=JSON)
        self.assertEqual(done.json()["status"], "done")

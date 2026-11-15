from datetime import date

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse

from .models import Client, CommercialRelationship, Opportunity, ProcessGuide, ProcessStep, ProductAsset


class PhaseZeroFlowTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(username="owner", password="safe-password")
        self.terracore = ProductAsset.objects.create(name="TerraCore", kind="product", description="Test product", state="active", administration_url="https://admin.example.test")

    def test_private_routes_redirect_without_session(self):
        response = self.client.get(reverse("dashboard"))
        self.assertRedirects(response, f"{reverse('login')}?next={reverse('dashboard')}")
        self.assertEqual(self.client.post(reverse("opportunity-form"), {}).status_code, 302)

    def test_opportunity_is_visible_on_dashboard_and_winning_is_idempotent(self):
        self.client.force_login(self.user)
        response = self.client.post(reverse("opportunity-form"), {"party_name": "Northwind", "client": "", "interest_id": f"product:{self.terracore.pk}", "stage": "conversation", "next_action": "Send a walkthrough", "follow_up_date": date.today().isoformat()})
        self.assertRedirects(response, reverse("opportunity-list"))
        opportunity = Opportunity.objects.get(party_name="Northwind")
        dashboard = self.client.get(reverse("dashboard"))
        self.assertContains(dashboard, "Northwind")
        payload = {"new_client_name": "Northwind", "contact_name": "Nora Wind", "email": "nora@northwind.example.test", "terra_account_url": "https://admin.example.test/accounts/northwind"}
        self.client.post(reverse("opportunity-win", args=[opportunity.pk]), payload)
        self.client.post(reverse("opportunity-win", args=[opportunity.pk]), payload)
        client = Client.objects.get(name="Northwind")
        self.assertEqual(CommercialRelationship.objects.filter(client=client, product=self.terracore).count(), 1)
        detail = self.client.get(reverse("product-detail", args=[self.terracore.pk]))
        self.assertContains(detail, "Northwind")
        self.assertContains(detail, "https://admin.example.test")

    def test_guide_is_readable_after_login(self):
        guide = ProcessGuide.objects.create(title="Register a client", when_to_use="When a new client is confirmed.")
        ProcessStep.objects.create(guide=guide, position=1, content="Create the client record.")
        self.client.force_login(self.user)
        response = self.client.get(reverse("guide-detail", args=[guide.pk]))
        self.assertContains(response, "Create the client record.")

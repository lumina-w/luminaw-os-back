from django.apps import apps
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.test import TestCase, override_settings

from os_ui.models import Product
from os_ui.seed_data import SeedContext, core, growth
from product_intel.services import product_intelligence

APPS = ("integrations", "marketing", "support", "product_intel")


@override_settings(APP_ENV="local")
class GrowthSeedTests(TestCase):
    def counts(self):
        return {model._meta.label: model.objects.count() for label in APPS for model in apps.get_app_config(label).get_models()}

    def test_seeds_every_model_once_and_feeds_product_intelligence(self):
        owner = get_user_model().objects.create_superuser("owner-demo", "owner-demo@example.com", "unused-demo-pass")
        owner.groups.add(Group.objects.get_or_create(name="os-owner")[0])
        call_command("load_portfolio_data", verbosity=0)
        call_command("seed_office_agents", owner=owner.username, verbosity=0)
        ctx = SeedContext(owner=owner)
        core.seed(ctx)

        growth.seed(ctx)
        first = self.counts()
        growth.seed(ctx)

        self.assertEqual(self.counts(), first)
        empty = [label for label, total in first.items() if total == 0]
        self.assertEqual(empty, [])

        intel = product_intelligence(Product.objects.get(name="Mikairo"))
        self.assertGreater(intel["users"]["registered"], 0)
        self.assertGreater(intel["users"]["mau"], 0)
        self.assertTrue(any(row["adoption"] for row in intel["feature_adoption"]))
        self.assertTrue(any(row["accounts"] for row in intel["retention"]))
        self.assertGreater(intel["plans"], 0)
        self.assertGreater(intel["accounts"]["active"], 0)

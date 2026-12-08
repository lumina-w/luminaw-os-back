from django.apps import apps
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.test import TestCase, override_settings

from attention import services as attention
from os_ui.seed_data import SeedContext, core, platform

APPS = ("hub", "infra", "engineering", "security", "design")


def _counts():
    return {model._meta.label: model.objects.count() for label in APPS for model in apps.get_app_config(label).get_models()}


@override_settings(APP_ENV="local")
class PlatformSeedTests(TestCase):
    def setUp(self):
        self.owner = get_user_model().objects.create_superuser("owner-demo", "owner-demo@example.com", None)
        self.owner.groups.add(Group.objects.get_or_create(name="os-owner")[0])
        call_command("load_portfolio_data", verbosity=0)
        call_command("seed_office_agents", owner=self.owner.username, verbosity=0)
        self.ctx = SeedContext(owner=self.owner)
        core.seed(self.ctx)
        platform.seed(self.ctx)

    def test_every_model_has_rows_and_a_second_run_adds_nothing(self):
        counts = _counts()
        empty = [label for label, count in counts.items() if count == 0]
        self.assertEqual(empty, [])
        platform.seed(self.ctx)
        self.assertEqual(_counts(), counts)

    def test_attention_inbox_has_varied_items_for_the_owner(self):
        items = attention.collect(self.owner)
        self.assertGreaterEqual(len(items), 10)
        self.assertGreaterEqual(len({item.area for item in items}), 3)
        self.assertGreaterEqual(len({item.severity for item in items}), 3)

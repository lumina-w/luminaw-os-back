from django.apps import apps
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.test import TestCase, override_settings

from os_ui.seed_data import SeedContext, business, core

APP_LABELS = ["commercial", "projects", "finance", "executive"]


def _counts():
    return {
        model._meta.label: model.objects.count()
        for label in APP_LABELS
        for model in apps.get_app_config(label).get_models()
    }


@override_settings(APP_ENV="local")
class BusinessSeedTests(TestCase):
    def test_every_model_gets_rows_and_a_second_run_creates_nothing(self):
        owner = get_user_model().objects.create_user(
            username="owner", email="owner@example.com", is_staff=True, is_superuser=True
        )
        owner.groups.add(Group.objects.get_or_create(name="os-owner")[0])
        call_command("load_portfolio_data", verbosity=0)
        call_command("seed_office_agents", owner=owner.username, verbosity=0)

        ctx = SeedContext(owner=owner)
        core.seed(ctx)
        business.seed(ctx)
        first = _counts()
        empty = [label for label, count in first.items() if count == 0]
        self.assertEqual(empty, [])

        ctx = SeedContext(owner=owner)
        core.seed(ctx)
        business.seed(ctx)
        self.assertEqual(_counts(), first)

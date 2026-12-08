from django.apps import apps
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.test import TestCase, override_settings

from governance.models import Approval, ChangeRecord, Invitation
from os_ui.seed_data import SeedContext, core, operations_work

APPS = ["work", "orchestration", "autonomy", "knowledgebase", "handbook"]


def _models():
    models = [model for label in APPS for model in apps.get_app_config(label).get_models()]
    return models + [Approval, Invitation, ChangeRecord]


@override_settings(APP_ENV="local")
class OperationsWorkSeedTests(TestCase):
    def test_fills_every_model_once(self):
        owner = get_user_model().objects.create_superuser("owner", "owner@example.com", "unused-demo-password")
        owner.groups.add(Group.objects.get_or_create(name="os-owner")[0])
        call_command("load_portfolio_data", verbosity=0)
        call_command("seed_office_agents", owner=owner.username, verbosity=0)
        ctx = SeedContext(owner=owner)
        core.seed(ctx)

        operations_work.seed(ctx)
        counts = {model._meta.label: model.objects.count() for model in _models()}
        empty = [label for label, count in counts.items() if count == 0]
        self.assertEqual(empty, [])

        operations_work.seed(ctx)
        self.assertEqual({model._meta.label: model.objects.count() for model in _models()}, counts)

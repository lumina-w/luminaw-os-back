import uuid
from io import StringIO
from urllib.parse import urlsplit
from unittest import mock

from django.core.management import CommandError, call_command
from django.test import TestCase, override_settings
from django.utils import timezone

from integrations.management.commands import connect_local_producers
from integrations.models import CommercialEvent, ExternalAccount, ProductSource, SyncRun



def location(url):
    parts = urlsplit(url)
    return parts.hostname, parts.port, parts.path


def account(source, external_id):
    now = timezone.now()
    return ExternalAccount.objects.create(
        source=source, external_id=external_id, account_type="individual", status="active",
        source_created_at=now, source_updated_at=now, current_subscription_status="none",
    )


@override_settings(APP_ENV="local", INTEGRATIONS_ALLOWED_HOSTS=["mikairo-api"])
class ConnectLocalProducersTests(TestCase):
    def setUp(self):
        self.source = ProductSource.objects.create(
            slug="mikairo", name="Mikairo", enabled=True,
            base_url="https://api.mikairo.example.com/internal/commercial/v1",
            catalog_base_url="https://api.mikairo.example.com/internal/catalog/v1",
            event_cursor="57", contract_version="1.1.0", consecutive_failures=2,
        )
        self.terracore = ProductSource.objects.create(
            slug="terracore", name="TerraCore", enabled=True,
            base_url="https://api.terracore.example.com/internal/commercial/v1",
        )
        for source in (self.source, self.terracore):
            account(source, f"{source.slug}_1")
            SyncRun.objects.create(source=source, kind="events")
        CommercialEvent.objects.create(
            source=self.source, event_id=uuid.uuid4(), sequence=1, type="account.created", account_id="mikairo_1",
            occurred_at=timezone.now(),
        )

    def run_command(self, resolvable=("mikairo-api",)):
        out = StringIO()
        with mock.patch.object(connect_local_producers, "resolves", side_effect=lambda host: host in resolvable):
            call_command("connect_local_producers", stdout=out)
        return out.getvalue()

    def test_moves_a_source_whose_alias_answers_and_drops_its_replica(self):
        output = self.run_command()

        self.source.refresh_from_db()
        self.assertEqual(location(self.source.base_url), ("mikairo-api", 8000, "/internal/commercial/v1"))
        self.assertEqual(location(self.source.catalog_base_url), ("mikairo-api", 8000, "/internal/catalog/v1"))
        self.assertEqual((self.source.event_cursor, self.source.contract_version, self.source.consecutive_failures), ("", "", 0))
        self.assertTrue(self.source.reconcile_requested)
        self.assertFalse(ExternalAccount.objects.filter(source=self.source).exists())
        self.assertFalse(CommercialEvent.objects.filter(source=self.source).exists())
        self.assertFalse(SyncRun.objects.filter(source=self.source).exists())
        self.assertIn("mikairo: connected to mikairo-api", output)

    def test_keeps_the_replica_of_a_source_without_a_local_stack(self):
        output = self.run_command()

        self.terracore.refresh_from_db()
        self.assertEqual(urlsplit(self.terracore.base_url).hostname, "api.terracore.example.com")
        self.assertTrue(ExternalAccount.objects.filter(source=self.terracore).exists())
        self.assertIn("terracore: no terracore-api on os-net", output)

    def test_an_alias_outside_the_allowed_hosts_is_not_used(self):
        output = self.run_command(resolvable=("mikairo-api", "terracore-api"))

        self.terracore.refresh_from_db()
        self.assertEqual(urlsplit(self.terracore.base_url).hostname, "api.terracore.example.com")
        self.assertIn("terracore-api answers but is not in INTEGRATIONS_ALLOWED_HOSTS", output)

    def test_a_second_run_leaves_synced_rows_alone(self):
        self.run_command()
        account(self.source, "mikairo_real")

        output = self.run_command()

        self.assertTrue(ExternalAccount.objects.filter(source=self.source, external_id="mikairo_real").exists())
        self.assertIn("mikairo: already on mikairo-api", output)

    @override_settings(APP_ENV="prod")
    def test_refuses_outside_local_and_dev(self):
        with self.assertRaises(CommandError):
            call_command("connect_local_producers", stdout=StringIO())
        self.source.refresh_from_db()
        self.assertEqual(urlsplit(self.source.base_url).hostname, "api.mikairo.example.com")

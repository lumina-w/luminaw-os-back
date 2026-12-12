from datetime import timedelta
from io import StringIO
from unittest import mock

from django.core.exceptions import ValidationError
from django.core.management import CommandError, call_command
from django.urls import reverse
from django.utils import timezone

from integrations.client import ProducerError
from integrations.models import ExternalAccount, ProductSource, SyncKind, SyncRun
from integrations.scheduler import is_due, run_due
from integrations.selectors import Health, product_commercial_snapshot, source_health
from integrations.sync import leased, reconcile_full, sync_events, sync_incremental
from os_ui.models import AuditEvent, Client, Product
from os_ui.tests import make_user, sign_in_verified

from integrations.tests.fakes import ProducerTestCase, account, stamp


class ReconcileBeforeEventsTests(ProducerTestCase):
    """IPI-SYNC-06: after `cursor_expired`, events resume only once a full reconciliation succeeded."""

    def setUp(self):
        super().setUp()
        self.producer.save_account(account("a1", stamp(1)))
        self.factory = lambda source: self.make_client(source)

    def kinds_since(self, count):
        return list(SyncRun.objects.order_by("started_at", "pk").values_list("kind", flat=True))[count:]

    def test_events_wait_for_the_reconciliation(self):
        run_due(client_factory=self.factory)
        self.producer.save_account(account("a2", stamp(2)))
        self.producer.prune_events(2)
        original = self.producer.handle
        # The account list is refused, so the reconciliation cannot succeed yet.
        self.producer.handle = lambda request: self.producer.problem(400, "invalid_parameter") if request.url.path.endswith("/accounts") else original(request)
        later = timezone.now() + timedelta(minutes=5)
        run_due(now=later, client_factory=self.factory)
        self.source.refresh_from_db()
        self.assertTrue(self.source.reconcile_requested)
        before = SyncRun.objects.count()
        run_due(now=later + timedelta(minutes=20), client_factory=self.factory)
        self.assertIn("full", self.kinds_since(before))
        self.assertNotIn("events", self.kinds_since(before))
        self.producer.handle = original
        before = SyncRun.objects.count()
        run_due(now=later + timedelta(minutes=40), client_factory=self.factory)
        self.assertNotIn("events", self.kinds_since(before))
        self.assertEqual(SyncRun.objects.filter(kind=SyncKind.FULL).first().status, SyncRun.Status.SUCCEEDED)
        self.source.refresh_from_db()
        self.assertFalse(self.source.reconcile_requested)
        before = SyncRun.objects.count()
        run_due(now=later + timedelta(minutes=45), client_factory=self.factory)
        self.assertIn("events", self.kinds_since(before))
        self.assertTrue(ExternalAccount.objects.filter(external_id="a2").exists())


class LeaseTests(ProducerTestCase):
    def setUp(self):
        super().setUp()
        self.producer.save_account(account("a1", stamp(1)))
        self.factory = lambda source: self.make_client(source)

    def test_a_tick_skips_a_source_another_runner_holds(self):
        with leased(self.source):
            run_due(client_factory=self.factory)
        self.assertEqual(self.producer.requests, [])
        self.source.refresh_from_db()
        self.assertEqual(self.source.consecutive_failures, 0)
        run_due(client_factory=self.factory)
        self.assertTrue(self.producer.requests)

    def test_a_manual_run_refuses_a_busy_source(self):
        with leased(self.source), mock.patch("integrations.management.commands.sync_integrations.ProducerClient", self.factory):
            with self.assertRaisesMessage(CommandError, "mikairo (busy"):
                call_command("sync_integrations", "meta", stdout=StringIO())

    def test_the_lease_is_released_after_a_failure_and_expires_after_a_crash(self):
        with self.assertRaises(RuntimeError), leased(self.source):
            raise RuntimeError
        self.source.refresh_from_db()
        self.assertIsNone(self.source.lease_until)
        ProductSource.objects.filter(pk=self.source.pk).update(lease_until=timezone.now() - timedelta(seconds=1), lease_owner="crashed")
        with leased(self.source):
            pass


class CounterTests(ProducerTestCase):
    def setUp(self):
        super().setUp()
        self.with_meta()
        for index in (1, 2):
            self.producer.save_account(account(f"a{index}", stamp(index)))

    def test_runs_count_created_updated_skipped_and_retries(self):
        with self.make_client() as client:
            sync_incremental(self.source, client)
            self.producer.accounts["a1"] = account("a1", stamp(5), created_at=stamp(1), status="suspended")
            self.producer.fail_next(2, status=503)
            sync_incremental(self.source, client)
        first, second = SyncRun.objects.filter(kind=SyncKind.INCREMENTAL).order_by("pk")
        self.assertEqual((first.records, first.created, first.updated, first.skipped, first.retries), (2, 2, 0, 0, 0))
        # The overlap reads a2 again: unchanged, so skipped.
        self.assertEqual((second.records, second.created, second.updated, second.skipped, second.retries), (2, 0, 1, 1, 2))

    def test_an_older_snapshot_is_skipped_not_applied(self):
        with self.make_client() as client:
            sync_incremental(self.source, client)
        ExternalAccount.objects.filter(external_id="a1").update(source_updated_at=timezone.now())
        self.source.accounts_watermark = None
        self.source.save()
        with self.make_client() as client:
            sync_incremental(self.source, client)
        run = SyncRun.objects.filter(kind=SyncKind.INCREMENTAL).first()
        self.assertEqual((run.updated, run.skipped), (0, 2))


class ResumableReconciliationTests(ProducerTestCase):
    def setUp(self):
        super().setUp()
        self.with_meta()
        for index in range(1, 6):
            self.producer.save_account(account(f"a{index}", stamp(index)))

    def test_an_interrupted_walk_resumes_from_its_checkpoint(self):
        with mock.patch("integrations.sync.PAGE_LIMIT", 2):
            with self.make_client() as client:
                reconcile_full(self.source, client)
            # A second pass is interrupted after its first page; meanwhile a3 is erased.
            self.producer.accounts.pop("a3")
            original = self.producer.handle
            calls = {"pages": 0}

            def flaky(request):
                if request.url.path.endswith("/accounts"):
                    calls["pages"] += 1
                    if calls["pages"] == 2:
                        return self.producer.problem(400, "invalid_parameter")
                return original(request)

            self.producer.handle = flaky
            self.source.reconcile_requested = True
            self.source.save()
            with self.make_client() as client, self.assertRaises(ProducerError):
                reconcile_full(self.source, client)
            self.source.refresh_from_db()
            self.assertEqual(self.source.full_cursor, "2")
            self.assertTrue(self.source.reconcile_requested)
            self.assertTrue(is_due(self.source, SyncKind.FULL, timezone.now()))
            self.producer.handle = original
            requests_before = len(self.producer.requests)
            with self.make_client() as client:
                reconcile_full(self.source, client)
        listing = [r for r in self.producer.requests[requests_before:] if r["path"] == "/accounts"]
        self.assertEqual(listing[0]["params"].get("cursor"), "2")
        self.source.refresh_from_db()
        self.assertEqual((self.source.full_cursor, self.source.full_started_at, self.source.reconcile_requested), ("", None, False))
        # a1 and a2 were listed before the interruption, so only a3 is looked up, and it is erased.
        lookups = [r["path"] for r in self.producer.requests[requests_before:] if r["path"].startswith("/accounts/")]
        self.assertEqual(lookups, ["/accounts/a3"])
        self.assertTrue(ExternalAccount.objects.get(external_id="a3").erased)
        self.assertEqual(ExternalAccount.objects.filter(erased=False).count(), 4)

    def test_a_temporary_lookup_failure_never_erases(self):
        with self.make_client() as client:
            reconcile_full(self.source, client)
        self.producer.accounts.pop("a1")
        self.producer.tombstones.clear()
        original = self.producer.handle
        self.producer.handle = lambda request: self.producer.problem(503, "unavailable") if request.url.path.endswith("/accounts/a1") else original(request)
        with self.make_client() as client, self.assertRaises(ProducerError):
            reconcile_full(self.source, client)
        self.assertFalse(ExternalAccount.objects.get(external_id="a1").erased)


class DataModelTests(ProducerTestCase):
    def setUp(self):
        super().setUp()
        self.with_meta()

    def test_the_same_external_id_in_two_products_stays_separate(self):
        other = ProductSource.objects.create(slug="okroot", name="OKroot", base_url="https://mikairo.test/internal/commercial/v1")
        for source in (self.source, other):
            ExternalAccount.objects.create(source=source, external_id="same", account_type="individual", status="active", source_created_at=timezone.now(), source_updated_at=timezone.now(), current_subscription_status="free")
        self.assertEqual(ExternalAccount.objects.filter(external_id="same").count(), 2)

    def test_the_crm_link_survives_every_sync(self):
        self.producer.save_account(account("a1", stamp(1)))
        with self.make_client() as client:
            sync_events(self.source, client)
        crm = Client.objects.create(name="Acme", contact_name="A", email="a@example.test")
        ExternalAccount.objects.filter(external_id="a1").update(client=crm)
        self.producer.save_account(account("a1", stamp(2), created_at=stamp(1), status="suspended"), "account.updated")
        with self.make_client() as client:
            sync_events(self.source, client)
            reconcile_full(self.source, client)
        replica = ExternalAccount.objects.get(external_id="a1")
        self.assertEqual((replica.status, replica.client), ("suspended", crm))

    def test_no_restricted_field_has_a_column(self):
        restricted = {"email", "contact", "display_name", "name", "phone", "password", "token", "address"}
        for model in (ExternalAccount,):
            self.assertFalse(restricted & {field.name for field in model._meta.get_fields()}, model.__name__)

    def test_frequencies_stay_within_the_standard(self):
        for field, value in [("events_every_minutes", 16), ("events_every_minutes", 4), ("incremental_every_minutes", 61), ("full_every_hours", 25)]:
            with self.subTest(field=field, value=value):
                setattr(self.source, field, value)
                with self.assertRaises(ValidationError):
                    self.source.full_clean()
                self.source.refresh_from_db()

    def test_a_source_frequency_drives_the_scheduler(self):
        self.source.meta_checked_at = timezone.now()
        self.source.events_every_minutes = 15
        self.source.save()
        SyncRun.objects.create(source=self.source, kind=SyncKind.EVENTS, status=SyncRun.Status.SUCCEEDED)
        self.assertFalse(is_due(self.source, SyncKind.EVENTS, timezone.now() + timedelta(minutes=10)))
        self.assertTrue(is_due(self.source, SyncKind.EVENTS, timezone.now() + timedelta(minutes=15)))


class FreshnessTests(ProducerTestCase):
    def setUp(self):
        super().setUp()
        self.product = Product.objects.create(name="Mikairo", description="Habits")
        self.source.product = self.product
        self.source.save()

    def test_never_synced_is_unknown_not_zero(self):
        snapshot = product_commercial_snapshot(self.product)
        self.assertEqual(snapshot["health"]["state"], Health.PENDING)
        self.assertIsNone(snapshot["accounts"])
        self.assertIsNone(snapshot["health"]["data_as_of"])

    def test_a_synced_source_reports_counts_and_freshness(self):
        self.producer.save_account(account("a1", stamp(1)))
        run_due(client_factory=lambda source: self.make_client(source))
        snapshot = product_commercial_snapshot(self.product)
        self.assertEqual(snapshot["health"]["state"], Health.HEALTHY)
        self.assertEqual(snapshot["accounts"], {"total": 1, "active": 1, "deleted": 0})
        self.assertIn("payments", snapshot["unsupported"])
        self.source.refresh_from_db()
        later = timezone.now() + timedelta(minutes=45)
        stale = source_health(self.source, later)
        self.assertEqual(stale["state"], Health.STALE)
        self.assertGreaterEqual(stale["lag"], timedelta(minutes=45))

    def test_a_product_without_a_source_has_no_snapshot(self):
        self.assertIsNone(product_commercial_snapshot(Product.objects.create(name="Blog", description="")))


class AccountDataAuditTests(ProducerTestCase):
    def test_reading_replicated_accounts_is_audited(self):
        admin = make_user("ops", "os-owner")
        admin.is_staff = admin.is_superuser = True
        admin.save()
        sign_in_verified(self.client, admin)
        self.client.get(reverse("admin:integrations_externalaccount_changelist"))
        self.client.get(reverse("admin:integrations_syncrun_changelist"))
        audited = list(AuditEvent.objects.filter(action=AuditEvent.Action.ACCOUNT_DATA).values_list("path", flat=True))
        self.assertEqual(audited, [reverse("admin:integrations_externalaccount_changelist")])

from datetime import timedelta
from io import StringIO
from unittest import mock

from django.core.management import CommandError, call_command
from django.utils import timezone

from integrations.client import ProducerError
from integrations.metrics import compute_metrics
from integrations.models import ActivityDaily, CommercialEvent, ExternalAccount, MetricSnapshot, SyncKind, SyncRun
from integrations.scheduler import run_due
from integrations.sync import CIRCUIT_THRESHOLD, reconcile_full, refresh_meta, source_today, sync_activity, sync_events, sync_incremental

from integrations.tests.fakes import ProducerTestCase, account, stamp


class MetaTests(ProducerTestCase):
    def test_meta_records_identity_and_capabilities(self):
        with self.make_client() as client:
            refresh_meta(self.source, client)
        self.source.refresh_from_db()
        self.assertEqual((self.source.environment, self.source.contract_version), ("stg", "1.0.2"))
        self.assertEqual(self.source.capabilities, ["accounts", "events", "activity"])
        self.assertIsNotNone(self.source.meta_checked_at)

    def test_meta_refuses_another_product_environment_or_major(self):
        for field, value, code in [("product", "okroot", "product_mismatch"), ("environment", "prod", "environment_mismatch"), ("contract_version", "2.0.0", "unsupported_contract")]:
            with self.subTest(field=field):
                original = self.producer.meta[field]
                self.producer.meta[field] = value
                with self.make_client() as client, self.assertRaises(ProducerError) as caught:
                    refresh_meta(self.source, client)
                self.assertEqual(caught.exception.code, code)
                self.producer.meta[field] = original
        self.assertEqual(SyncRun.objects.filter(status=SyncRun.Status.FAILED).count(), 3)


class EventTests(ProducerTestCase):
    def setUp(self):
        super().setUp()
        self.with_meta()
        self.producer.save_account(account("a1", stamp(1)))
        self.producer.save_account(account("a2", stamp(2)))
        self.producer.save_account(account("a1", stamp(3), created_at=stamp(1), status="suspended"), "account.updated")

    def pull(self):
        with self.make_client() as client:
            sync_events(self.source, client)
        self.source.refresh_from_db()

    def test_events_are_archived_applied_and_the_cursor_advances(self):
        self.pull()
        self.assertEqual(CommercialEvent.objects.count(), 3)
        self.assertEqual(self.source.event_cursor, "3")
        self.assertEqual(ExternalAccount.objects.get(external_id="a1").status, "suspended")
        self.assertEqual(self.producer.requests[0]["scope"], "commercial.events:read")
        run = SyncRun.objects.get(kind=SyncKind.EVENTS)
        self.assertEqual((run.status, run.records, run.pages), (SyncRun.Status.SUCCEEDED, 3, 1))

    def test_replaying_the_same_batch_creates_no_duplicates(self):
        self.pull()
        call_command_events_from_start(self)
        self.assertEqual(CommercialEvent.objects.count(), 3)
        self.assertEqual(ExternalAccount.objects.count(), 2)
        replay = SyncRun.objects.filter(kind=SyncKind.EVENTS).first()
        self.assertEqual((replay.records, replay.created, replay.skipped), (3, 0, 3))

    def test_pages_until_the_producer_has_no_more(self):
        with mock.patch("integrations.sync.PAGE_LIMIT", 2):
            self.pull()
        self.assertEqual([r["params"].get("after") for r in self.producer.requests], [None, "2"])
        self.assertEqual(self.source.event_cursor, "3")

    def test_an_older_snapshot_never_overwrites_a_newer_one(self):
        self.pull()
        self.producer.emit("account.updated", "a1", account("a1", stamp(2), created_at=stamp(1)))
        self.pull()
        self.assertEqual(ExternalAccount.objects.get(external_id="a1").status, "suspended")

    def test_erasure_keeps_only_pseudonymous_facts(self):
        self.pull()
        self.producer.erase("a1", stamp(4))
        self.pull()
        replica = ExternalAccount.objects.get(external_id="a1")
        self.assertTrue(replica.erased)
        self.assertEqual((replica.status, replica.country, replica.acquisition), ("deleted", "", None))
        self.assertFalse(CommercialEvent.objects.filter(account_id="a1").exclude(data={}).exists())
        # A replay from the start cannot bring the account back.
        self.producer.emit("account.updated", "a1", account("a1", stamp(5), created_at=stamp(1)))
        self.pull()
        self.assertTrue(ExternalAccount.objects.get(external_id="a1").erased)

    def test_events_arriving_after_an_erasure_keep_no_data(self):
        self.producer.accounts.pop("a1")
        self.producer.tombstones["a1"] = {**account("a1", stamp(4)), "erased": True, "status": "deleted", "deleted_at": stamp(4), "members_count": 0, "current_plan_code": None}
        ExternalAccount.objects.create(source=self.source, external_id="a1", account_type="individual", status="active", source_created_at=timezone.now(), source_updated_at=timezone.now(), current_subscription_status="free")
        with self.make_client() as client:
            reconcile_full(self.source, client)
        self.assertTrue(ExternalAccount.objects.get(external_id="a1").erased)
        self.pull()
        self.assertEqual(list(CommercialEvent.objects.filter(account_id="a1").values_list("data", flat=True)), [{}, {}])
        self.assertNotEqual(CommercialEvent.objects.get(account_id="a2").data, {})

    def test_expired_cursor_rewinds_and_requests_reconciliation(self):
        self.pull()
        self.producer.save_account(account("a3", stamp(5)))
        self.producer.prune_events(3)
        with self.make_client() as client, self.assertRaises(ProducerError):
            sync_events(self.source, client)
        self.source.refresh_from_db()
        self.assertEqual((self.source.event_cursor, self.source.reconcile_requested), ("", True))
        self.pull()
        self.assertTrue(ExternalAccount.objects.filter(external_id="a3").exists())
        self.assertEqual(self.source.event_cursor, "4")


def call_command_events_from_start(case):
    with mock.patch("integrations.management.commands.sync_integrations.ProducerClient", lambda source: case.make_client(source)):
        call_command("sync_integrations", "events", "--source", "mikairo", "--from-start", stdout=StringIO())


class SnapshotTests(ProducerTestCase):
    def setUp(self):
        super().setUp()
        self.with_meta()
        for index in range(1, 4):
            self.producer.save_account(account(f"a{index}", stamp(index)))

    def test_incremental_asks_from_the_watermark_minus_the_overlap(self):
        with self.make_client() as client:
            sync_incremental(self.source, client)
            self.source.refresh_from_db()
            self.assertEqual(self.source.accounts_watermark.isoformat(), "2026-11-03T12:00:00+00:00")
            self.producer.save_account(account("a2", stamp(4), created_at=stamp(2), status="suspended"), "account.updated")
            sync_incremental(self.source, client)
        self.assertNotIn("updated_since", self.producer.requests[0]["params"])
        self.assertEqual(self.producer.requests[1]["params"]["updated_since"], "2026-11-03T11:50:00Z")
        self.assertEqual(self.producer.requests[1]["params"]["include_deleted"], "true")
        self.assertEqual(ExternalAccount.objects.get(external_id="a2").status, "suspended")

    def test_first_reconciliation_loads_without_drift(self):
        with self.make_client() as client:
            reconcile_full(self.source, client)
        self.assertEqual(ExternalAccount.objects.count(), 3)
        self.assertEqual(SyncRun.objects.get(kind=SyncKind.FULL).drift_count, 0)

    def test_reconciliation_corrects_and_counts_drift(self):
        with self.make_client() as client:
            reconcile_full(self.source, client)
            # Missed changes: a2 was suspended and a3 erased, and no event reached us.
            self.producer.accounts["a2"] = account("a2", stamp(5), created_at=stamp(2), status="suspended")
            self.producer.accounts.pop("a3")
            self.producer.tombstones["a3"] = {**account("a3", stamp(6)), "erased": True, "status": "deleted", "deleted_at": stamp(6), "members_count": 0, "current_plan_code": None}
            self.source.reconcile_requested = True
            self.source.save()
            with self.assertLogs("integrations", level="ERROR") as logs:
                reconcile_full(self.source, client)
        run = SyncRun.objects.filter(kind=SyncKind.FULL).first()
        self.assertEqual(run.drift_count, 2)
        self.assertIn("integrations.alert source=mikairo kind=drift", logs.output[0])
        self.assertTrue(ExternalAccount.objects.get(external_id="a3").erased)
        self.assertEqual(ExternalAccount.objects.get(external_id="a2").status, "suspended")
        self.source.refresh_from_db()
        self.assertFalse(self.source.reconcile_requested)

    def test_a_truncated_reconciliation_fails_and_stays_requested(self):
        self.source.reconcile_requested = True
        self.source.save()
        with mock.patch("integrations.sync.PAGE_LIMIT", 1), mock.patch("integrations.sync.MAX_FULL_PAGES", 2):
            with self.make_client() as client, self.assertRaises(ProducerError):
                reconcile_full(self.source, client)
        self.source.refresh_from_db()
        self.assertTrue(self.source.reconcile_requested)
        self.assertEqual(SyncRun.objects.get(kind=SyncKind.FULL).error_code, "page_cap")
        self.assertFalse(any(r["path"].startswith("/accounts/") for r in self.producer.requests))

    def test_an_account_the_producer_no_longer_knows_is_erased(self):
        with self.make_client() as client:
            reconcile_full(self.source, client)
            self.producer.accounts.pop("a1")
            reconcile_full(self.source, client)
        self.assertTrue(ExternalAccount.objects.get(external_id="a1").erased)


class ActivityAndMetricTests(ProducerTestCase):
    def setUp(self):
        super().setUp()
        self.with_meta()
        self.yesterday = source_today(self.source) - timedelta(days=1)

    def row(self, day, active=3):
        return {"date": day.isoformat(), "registered_users": 10, "new_users": 1, "active_users_1d": active, "active_users_7d": 5, "active_users_30d": 8, "active_accounts_30d": 8, "features": [{"key": "habits", "active_accounts_30d": 4, "events_1d": 9}]}

    def test_backfill_is_split_into_contract_sized_ranges(self):
        for back in range(1, 91):
            day = self.yesterday - timedelta(days=back - 1)
            self.producer.activity[day.isoformat()] = self.row(day)
        with self.make_client() as client:
            sync_activity(self.source, client)
        ranges = [(r["params"]["from"], r["params"]["to"]) for r in self.producer.requests]
        self.assertEqual(ranges[0][0], (self.yesterday - timedelta(days=89)).isoformat())
        self.assertEqual(ranges[-1][1], self.yesterday.isoformat())
        self.assertEqual(len(ranges), 1)
        self.assertEqual(ActivityDaily.objects.count(), 90)

    def test_a_day_the_producer_has_not_aggregated_is_asked_again(self):
        before = self.yesterday - timedelta(days=1)
        self.producer.activity[before.isoformat()] = self.row(before)
        with self.make_client() as client:
            sync_activity(self.source, client)
            self.source.refresh_from_db()
            self.assertEqual(self.source.activity_through, before)
            self.producer.activity[self.yesterday.isoformat()] = self.row(self.yesterday, active=4)
            sync_activity(self.source, client)
        self.assertEqual(self.producer.requests[-1]["params"], {"from": (self.yesterday - timedelta(days=6)).isoformat(), "to": self.yesterday.isoformat()})
        self.assertEqual(ActivityDaily.objects.get(date=self.yesterday).active_users_1d, 4)

    def test_a_gap_and_a_late_correction_inside_the_window_are_refetched(self):
        for back in (1, 3):
            day = self.yesterday - timedelta(days=back - 1)
            self.producer.activity[day.isoformat()] = self.row(day)
        with self.make_client() as client:
            sync_activity(self.source, client)
            gap = self.yesterday - timedelta(days=1)
            self.producer.activity[gap.isoformat()] = self.row(gap, active=6)
            self.producer.activity[self.yesterday.isoformat()] = self.row(self.yesterday, active=7)
            sync_activity(self.source, client)
        self.assertEqual(ActivityDaily.objects.get(date=gap).active_users_1d, 6)
        self.assertEqual(ActivityDaily.objects.get(date=self.yesterday).active_users_1d, 7)

    def test_metrics_are_derived_from_the_replica(self):
        ExternalAccount.objects.create(source=self.source, external_id="a1", account_type="individual", status="active", source_created_at=timezone.now(), source_updated_at=timezone.now(), current_subscription_status="free")
        ExternalAccount.objects.create(source=self.source, external_id="a2", account_type="individual", status="deleted", erased=True, source_created_at=timezone.now(), source_updated_at=timezone.now(), current_subscription_status="free")
        ActivityDaily.objects.create(source=self.source, date=self.yesterday, registered_users=10, new_users=1, active_users_1d=2, active_users_7d=5, active_users_30d=8)
        compute_metrics(self.source)
        values = {m.metric: m.value for m in MetricSnapshot.objects.all()}
        self.assertEqual(values["registered_accounts"], 1)
        self.assertEqual(values["daily_active_users"], 2)
        self.assertEqual(str(values["stickiness_dau_mau"]), "0.250000")
        self.assertEqual(set(MetricSnapshot.objects.values_list("definition_version", flat=True)), {1})
        compute_metrics(self.source)
        self.assertEqual(MetricSnapshot.objects.count(), 6)


class SchedulerTests(ProducerTestCase):
    def setUp(self):
        super().setUp()
        self.producer.save_account(account("a1", stamp(1)))
        self.factory = lambda source: self.make_client(source)

    def kinds_run(self):
        return list(SyncRun.objects.order_by("started_at", "pk").values_list("kind", flat=True))

    def test_first_tick_runs_every_job_once_in_order(self):
        run_due(client_factory=self.factory)
        self.assertEqual(self.kinds_run(), ["meta", "events", "incremental", "meta", "full", "activity", "metrics"])
        self.assertFalse(SyncRun.objects.exclude(status=SyncRun.Status.SUCCEEDED).exists())

    def test_next_tick_runs_only_what_is_due(self):
        run_due(client_factory=self.factory)
        before = len(self.kinds_run())
        run_due(now=timezone.now() + timedelta(minutes=5), client_factory=self.factory)
        self.assertEqual(self.kinds_run()[before:], ["events"])
        run_due(now=timezone.now() + timedelta(minutes=65), client_factory=self.factory)
        self.assertEqual(self.kinds_run()[before + 1:], ["events", "incremental"])

    def test_disabled_sources_are_not_pulled(self):
        self.source.enabled = False
        self.source.save()
        run_due(client_factory=self.factory)
        self.assertEqual(self.producer.requests, [])

    def test_outage_opens_the_circuit_then_catches_up(self):
        run_due(client_factory=self.factory)
        self.producer.save_account(account("a2", stamp(2)))
        later = timezone.now()
        for tick in range(CIRCUIT_THRESHOLD):
            self.producer.fail_next(5, status=503)
            later += timedelta(minutes=5)
            run_due(now=later, client_factory=self.factory)
        self.source.refresh_from_db()
        self.assertIsNotNone(self.source.circuit_open_until)
        calls = len(self.producer.requests)
        run_due(now=later + timedelta(minutes=5), client_factory=self.factory)
        self.assertEqual(len(self.producer.requests), calls)
        with self.assertLogs("integrations", level="ERROR") as logs:
            run_due(now=later + timedelta(minutes=10), client_factory=self.factory)
        self.assertTrue(any("integrations.alert source=mikairo kind=stale" in line for line in logs.output))
        run_due(now=self.source.circuit_open_until + timedelta(minutes=1), client_factory=self.factory)
        self.source.refresh_from_db()
        self.assertEqual((self.source.consecutive_failures, self.source.circuit_open_until), (0, None))
        self.assertTrue(ExternalAccount.objects.filter(external_id="a2").exists())

    def test_a_job_refused_by_the_producer_does_not_starve_the_others(self):
        run_due(client_factory=self.factory)
        later = timezone.now() + timedelta(hours=7)
        original = self.producer.handle
        self.producer.handle = lambda request: self.producer.problem(400, "range_too_large") if "/activity/" in request.url.path else original(request)
        run_due(now=later, client_factory=self.factory)
        latest = {kind: status for kind, status in SyncRun.objects.order_by("started_at", "pk").values_list("kind", "status")}
        self.assertEqual((latest["activity"], latest["metrics"]), (SyncRun.Status.FAILED, SyncRun.Status.SUCCEEDED))
        self.source.refresh_from_db()
        self.assertEqual(self.source.consecutive_failures, 1)

    def test_abandoned_runs_are_closed_and_old_runs_pruned(self):
        stuck = SyncRun.objects.create(source=self.source, kind=SyncKind.EVENTS)
        old = SyncRun.objects.create(source=self.source, kind=SyncKind.EVENTS, status=SyncRun.Status.SUCCEEDED)
        SyncRun.objects.filter(pk=stuck.pk).update(started_at=timezone.now() - timedelta(hours=1))
        SyncRun.objects.filter(pk=old.pk).update(started_at=timezone.now() - timedelta(days=181))
        self.source.enabled = False
        self.source.save()
        run_due(client_factory=self.factory)
        stuck.refresh_from_db()
        self.assertEqual((stuck.status, stuck.error_code), (SyncRun.Status.FAILED, "abandoned"))
        self.assertFalse(SyncRun.objects.filter(pk=old.pk).exists())

    def test_command_reports_failed_sources(self):
        self.producer.fail_next(5, status=503)
        with mock.patch("integrations.management.commands.sync_integrations.ProducerClient", self.factory):
            with self.assertRaisesMessage(CommandError, "mikairo (unavailable)"):
                call_command("sync_integrations", "meta", stdout=StringIO())

    def test_command_rejects_options_that_do_not_apply(self):
        with self.assertRaises(CommandError):
            call_command("sync_integrations", "due", "--source", "mikairo")
        with self.assertRaises(CommandError):
            call_command("sync_integrations", "full", "--from-start")

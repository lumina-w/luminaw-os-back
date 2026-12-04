from unittest import mock

from django.test import SimpleTestCase, TestCase
from procrastinate import exceptions, testing
from procrastinate.contrib.django import app

from integrations import tasks
from integrations.client import ProducerError
from integrations.models import ProductSource


class SyncDueTaskTests(SimpleTestCase):
    def test_runs_every_five_minutes_on_the_sync_queue(self):
        periodic = {p.periodic_id: p for p in app.periodic_registry.periodic_tasks.values()}
        self.assertEqual(periodic["integrations-sync-due"].cron, "*/5 * * * *")
        self.assertEqual(tasks.sync_due.queue, tasks.SYNC_QUEUE)
        self.assertEqual(tasks.sync_due.retry_strategy.max_attempts, 3)

    def test_runs_the_due_pulls(self):
        with mock.patch.object(tasks, "run_due") as run_due:
            tasks.sync_due(timestamp=0)
        run_due.assert_called_once_with()

    def test_queueing_lock_keeps_one_pending_tick(self):
        connector = testing.InMemoryConnector()
        with app.replace_connector(connector):
            tasks.sync_due.defer(timestamp=1)
            with self.assertRaises(exceptions.AlreadyEnqueued):
                tasks.sync_due.defer(timestamp=2)
        self.assertEqual([job["task_name"] for job in connector.jobs.values()], ["integrations.sync_due"])


class RefreshSourceTaskTests(TestCase):
    def setUp(self):
        self.source = ProductSource.objects.create(slug="terracore", name="TerraCore", enabled=True, base_url="https://example.test")

    def test_pulls_meta_then_supported_jobs(self):
        with mock.patch.object(tasks, "ProducerClient"), mock.patch.object(tasks, "refresh_meta") as meta, mock.patch.object(
            ProductSource, "supports", lambda self, capability: capability == "events"
        ), mock.patch.object(tasks, "sync_events") as events, mock.patch.object(tasks, "sync_profile") as profile:
            tasks.refresh_source(source_id=self.source.pk)
        meta.assert_called_once()
        events.assert_called_once()
        profile.assert_not_called()

    def test_producer_failure_is_logged_not_raised(self):
        with mock.patch.object(tasks, "ProducerClient", side_effect=ProducerError("network_error")), self.assertLogs("integrations.tasks", "WARNING"):
            tasks.refresh_source(source_id=self.source.pk)

    def test_disabled_source_is_skipped(self):
        self.source.enabled = False
        self.source.save(update_fields=["enabled"])
        with mock.patch.object(tasks, "ProducerClient") as producer:
            tasks.refresh_source(source_id=self.source.pk)
        producer.assert_not_called()

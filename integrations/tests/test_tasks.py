from unittest import mock

from django.test import SimpleTestCase
from procrastinate import exceptions, testing
from procrastinate.contrib.django import app

from integrations import tasks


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

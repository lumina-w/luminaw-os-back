from datetime import timedelta
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import TestCase
from django.utils import timezone
from procrastinate import testing
from procrastinate.contrib.django import app

from integrations import tasks as integration_tasks
from integrations.client import ProducerError
from integrations.models import ProductSource
from os_ui.models import Product, PublishState
from work import actions, engine, tasks
from work.events import UnknownEvent, publish
from work.models import Event, Objective, Run, Schedule, Task, Trigger

User = get_user_model()


class FlakyAction:
    """Fails the first `failures` calls, then succeeds."""

    def __init__(self, failures):
        self.failures, self.calls = failures, 0

    def __call__(self, task, params):
        self.calls += 1
        if self.calls <= self.failures:
            raise actions.ActionError(f"attempt {self.calls} failed")
        return {"calls": self.calls}


class EngineTestCase(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username="owner", email="owner@example.com", is_superuser=True)
        self.person = User.objects.create_user(username="dev", email="dev@example.com")
        self.product = Product.objects.create(name="TerraCore", description="SaaS", state=PublishState.ACTIVE)
        self.now = timezone.now()
        self.flaky = FlakyAction(failures=0)
        actions.REGISTRY["tests.flaky"] = actions.Action(name="tests.flaky", label="Flaky", description="", run=self.flaky)
        self.addCleanup(actions.REGISTRY.pop, "tests.flaky", None)

    def automated(self, **fields):
        return engine.spawn(title="Automated", action="tests.flaky", now=self.now, **fields)


class ScheduleTests(EngineTestCase):
    def test_due_schedule_creates_a_queued_task_that_runs_and_records_history(self):
        schedule = Schedule.objects.create(name="Hourly", cron="0 * * * *", task_title="Hourly check", action="tests.flaky", created_by=self.owner)
        self.assertIsNotNone(schedule.next_run_at)
        due = schedule.next_run_at

        self.assertEqual(engine.tick(due - timedelta(seconds=1)), [])
        [task_id] = engine.tick(due)
        schedule.refresh_from_db()
        self.assertEqual(schedule.last_run_at, due)
        self.assertEqual(schedule.next_run_at, due + timedelta(hours=1))

        run = engine.execute(task_id, due)
        task = Task.objects.get(pk=task_id)
        self.assertEqual((task.status, task.schedule, task.result), (Task.Status.DONE, schedule, {"calls": 1}))
        self.assertEqual((run.status, run.attempt, run.duration_ms is not None), (Run.Status.SUCCEEDED, 1, True))
        self.assertTrue(Event.objects.filter(name="task.completed", object_id=task_id).exists())

    def test_invalid_cron_and_unknown_action_are_rejected(self):
        with self.assertRaises(ValidationError):
            Schedule(name="Bad", cron="every hour", task_title="x", created_by=self.owner).full_clean()
        with self.assertRaises(ValidationError):
            Schedule(name="Bad", cron="* * * * *", task_title="x", action="nope", created_by=self.owner).full_clean()

    def test_disabled_schedule_never_fires(self):
        Schedule.objects.create(name="Off", cron="* * * * *", task_title="x", enabled=False, created_by=self.owner)
        engine.tick(self.now + timedelta(hours=2))
        self.assertFalse(Task.objects.exists())


class RetryTests(EngineTestCase):
    def test_failed_attempt_is_retried_with_backoff_then_succeeds(self):
        self.flaky.failures = 1
        task = self.automated()
        first = engine.execute(task.pk, self.now)
        task.refresh_from_db()
        self.assertEqual((first.status, first.error), (Run.Status.FAILED, "attempt 1 failed"))
        self.assertEqual((task.status, task.attempts, task.next_attempt_at), (Task.Status.QUEUED, 1, self.now + timedelta(seconds=30)))

        self.assertEqual(engine.tick(self.now + timedelta(seconds=29)), [])
        self.assertEqual(engine.tick(self.now + timedelta(seconds=30)), [task.pk])
        engine.execute(task.pk, self.now + timedelta(seconds=30))
        task.refresh_from_db()
        self.assertEqual((task.status, task.runs.count()), (Task.Status.DONE, 2))

    def test_last_failed_attempt_fails_the_task_and_publishes(self):
        self.flaky.failures = 10
        task = self.automated(max_attempts=2)
        engine.execute(task.pk, self.now)
        engine.execute(task.pk, self.now)
        task.refresh_from_db()
        self.assertEqual((task.status, task.attempts), (Task.Status.FAILED, 2))
        event = Event.objects.get(name="task.failed")
        self.assertEqual(event.payload["error"], "attempt 2 failed")

        engine.retry(task, self.now)
        self.flaky.failures = 0
        engine.execute(task.pk, self.now)
        task.refresh_from_db()
        self.assertEqual((task.status, task.attempts), (Task.Status.DONE, 3))

    def test_unexpected_exception_is_recorded_without_its_message(self):
        actions.REGISTRY["tests.flaky"] = actions.Action(name="tests.flaky", label="", description="", run=mock.Mock(side_effect=RuntimeError("secret=abc")))
        task = self.automated(max_attempts=1)
        with self.assertLogs("work.engine", "ERROR"):
            run = engine.execute(task.pk, self.now)
        self.assertNotIn("secret", run.error)

    def test_abandoned_run_is_failed_and_retried(self):
        task = self.automated()
        Task.objects.filter(pk=task.pk).update(status=Task.Status.RUNNING, attempts=1)
        run = Run.objects.create(task=task, attempt=1, action=task.action)
        Run.objects.filter(pk=run.pk).update(started_at=self.now - timedelta(minutes=31))
        engine.tick(self.now)
        run.refresh_from_db()
        task.refresh_from_db()
        self.assertEqual((run.status, task.status), (Run.Status.FAILED, Task.Status.QUEUED))

    def test_execute_ignores_a_task_that_is_not_queued(self):
        task = engine.spawn(title="Manual")
        self.assertIsNone(engine.execute(task.pk, self.now))
        self.assertFalse(Run.objects.exists())


class TriggerTests(EngineTestCase):
    def test_event_creates_a_task_for_a_person_and_respects_the_product_filter(self):
        other = Product.objects.create(name="OKroot", description="x", state=PublishState.ACTIVE)
        trigger = Trigger.objects.create(name="Follow up", event_name="task.completed", task_title="Review", assignee=self.person, created_by=self.owner)
        Trigger.objects.create(name="Other only", event_name="task.completed", task_title="Ignored", product_filter=other, created_by=self.owner)

        source = engine.spawn(title="Source", product=self.product)
        engine.complete(source, self.owner, now=self.now)
        engine.tick(self.now)

        created = Task.objects.get(trigger=trigger)
        self.assertEqual((created.title, created.assignee, created.product, created.status), ("Review", self.person, self.product, Task.Status.TODO))
        self.assertEqual(created.event.name, "task.completed")
        self.assertFalse(Task.objects.filter(title="Ignored").exists())
        self.assertFalse(Event.objects.filter(dispatched_at__isnull=True).exists())

    def test_trigger_with_an_action_queues_the_task(self):
        Trigger.objects.create(name="Auto", event_name="approval.requested", task_title="Run", action="tests.flaky", created_by=self.owner)
        publish("approval.requested", source="tests")
        [task_id] = engine.tick(self.now)
        engine.execute(task_id, self.now)
        self.assertEqual(Task.objects.get(pk=task_id).status, Task.Status.DONE)

    def test_unknown_event_cannot_be_published_or_subscribed(self):
        with self.assertRaises(UnknownEvent):
            publish("made.up", source="tests")
        with self.assertRaises(ValidationError):
            Trigger(name="x", event_name="made.up", task_title="x", created_by=self.owner).full_clean()


class DependencyAndObjectiveTests(EngineTestCase):
    def test_automated_dependent_waits_then_queues_when_its_dependency_is_done(self):
        manual = engine.spawn(title="Approve copy")
        automated = self.automated(depends_on=[manual])
        self.assertEqual(automated.status, Task.Status.TODO)
        with self.assertRaises(engine.TaskStateError):
            engine.start(automated, self.owner)

        engine.complete(manual, self.person, evidence=[{"label": "PR", "url": "https://github.com/x/y/pull/1"}], now=self.now)
        automated.refresh_from_db()
        self.assertEqual((automated.status, automated.next_attempt_at), (Task.Status.QUEUED, self.now))
        manual.refresh_from_db()
        self.assertEqual((manual.completed_by, manual.evidence[0]["label"]), (self.person, "PR"))

    def test_manual_task_cannot_start_before_its_dependencies(self):
        first = engine.spawn(title="First")
        second = engine.spawn(title="Second", depends_on=[first])
        with self.assertRaises(engine.TaskStateError):
            engine.start(second, self.person)
        with self.assertRaises(engine.TaskStateError):
            engine.complete(second, self.person)

    def test_objective_is_done_when_every_task_is_done(self):
        objective = Objective.objects.create(title="Launch", created_by=self.owner, status=Objective.Status.RUNNING)
        first = engine.spawn(title="One", objective=objective)
        second = engine.spawn(title="Two", objective=objective)
        engine.cancel(second, self.owner, now=self.now)
        objective.refresh_from_db()
        self.assertEqual(objective.status, Objective.Status.RUNNING)
        engine.complete(first, self.owner, now=self.now)
        objective.refresh_from_db()
        self.assertEqual(objective.status, Objective.Status.DONE)
        self.assertTrue(Event.objects.filter(name="objective.completed", object_id=objective.pk).exists())

    def test_check_overdue_publishes_once_per_task(self):
        engine.spawn(title="Late", due_date=timezone.localdate() - timedelta(days=1))
        engine.spawn(title="On time", due_date=timezone.localdate() + timedelta(days=1))
        self.assertEqual(actions.check_overdue(None, {}), {"overdue": 1})
        self.assertEqual(actions.check_overdue(None, {}), {"overdue": 0})


class RefreshProductActionTests(EngineTestCase):
    def test_refresh_requires_an_enabled_source_and_reports_producer_errors(self):
        with self.assertRaises(actions.ActionError):
            actions.refresh_product(None, {"product": self.product.pk})
        source = ProductSource.objects.create(slug="terracore", name="TerraCore", enabled=True, base_url="https://example.test", product=self.product)
        with mock.patch.object(integration_tasks, "ProducerClient", side_effect=ProducerError("network_error")):
            with self.assertRaisesMessage(actions.ActionError, "network_error"):
                actions.refresh_product(None, {"product": self.product.pk})
        with mock.patch.object(integration_tasks, "pull") as pull:
            self.assertEqual(actions.refresh_product(None, {"product": self.product.pk}), {"source": "terracore"})
        pull.assert_called_once_with(source)

    def test_params_are_validated(self):
        with self.assertRaises(ValidationError):
            actions.validate_action("integrations.refresh_product", {})
        with self.assertRaises(ValidationError):
            actions.validate_action("integrations.refresh_product", {"product": 999999})
        with self.assertRaises(ValidationError):
            actions.validate_action("integrations.refresh_product", {"product": self.product.pk, "extra": 1})
        actions.validate_action("integrations.refresh_product", {"product": self.product.pk})


class SyncFailureEventTests(EngineTestCase):
    def test_failed_pull_publishes_sync_failed(self):
        from integrations.models import SyncKind
        from integrations.sync import tracked

        source = ProductSource.objects.create(slug="okroot", name="OKroot", enabled=True, base_url="https://example.test", product=self.product)
        with self.assertRaises(RuntimeError), self.assertLogs("integrations.sync", "ERROR"):
            with tracked(source, SyncKind.EVENTS):
                raise RuntimeError("boom")
        event = Event.objects.get(name="integrations.sync_failed")
        self.assertEqual((event.product, event.payload["source"], event.payload["error_code"]), (self.product, "okroot", "internal_error"))


class QueueTaskTests(EngineTestCase):
    def test_tick_is_periodic_and_defers_each_due_task_once(self):
        periodic = {p.periodic_id: p for p in app.periodic_registry.periodic_tasks.values()}
        self.assertEqual(periodic["work-tick"].cron, "* * * * *")

        task = self.automated()
        connector = testing.InMemoryConnector()
        with app.replace_connector(connector):
            tasks.tick(timestamp=0)
            tasks.tick(timestamp=60)
        deferred = [job for job in connector.jobs.values() if job["task_name"] == "work.execute_task"]
        self.assertEqual(len(deferred), 1)
        self.assertEqual(deferred[0]["args"], {"task_id": task.pk})

        tasks.execute_task(task_id=task.pk)
        task.refresh_from_db()
        self.assertEqual(task.status, Task.Status.DONE)

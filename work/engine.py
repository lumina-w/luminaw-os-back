"""Task lifecycle: creation, dependencies, execution attempts with retries, completion and the queue tick."""

import logging
from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from governance.clock import action_time
from governance.models import IdempotencyRecord

from work.actions import REGISTRY, ActionError
from work.events import dispatch, publish
from work.models import Event, Objective, Run, Schedule, Task

logger = logging.getLogger(__name__)

RETRY_BASE = timedelta(seconds=30)
RETRY_CAP = timedelta(hours=1)
ABANDONED_AFTER = timedelta(minutes=30)
EVENTS_PER_TICK = 200
# Called with the task after a task is done and the change commits (the orchestrator registers one).
DONE_HOOKS = []


class TaskStateError(Exception):
    """A transition the task's current state does not allow; the message is shown to the user."""


def retry_delay(attempt):
    """30 s, 1 min, 2 min, ... capped at one hour."""
    return min(RETRY_BASE * (2 ** (attempt - 1)), RETRY_CAP)


def _ready(task):
    return not task.pending_dependencies().exists()


def spawn(*, depends_on=(), now=None, **fields):
    """Create a task; an automated task with nothing pending is queued at once."""
    now = now or timezone.now()
    task = Task.objects.create(**fields)
    if depends_on:
        task.depends_on.set(depends_on)
    if task.automated and _ready(task):
        task.status, task.next_attempt_at = Task.Status.QUEUED, now
        task.save(update_fields=["status", "next_attempt_at"])
    return task


def execute(task_id, now=None):
    """Run one attempt of a queued task. Returns the run, or None when the task is no longer queued."""
    with transaction.atomic():
        task = Task.objects.select_for_update().filter(pk=task_id).first()
        if task is None or task.status != Task.Status.QUEUED:
            return None
        task.attempts += 1
        task.status, task.next_attempt_at = Task.Status.RUNNING, None
        task.save(update_fields=["attempts", "status", "next_attempt_at", "updated_at"])
        run = Run.objects.create(task=task, attempt=task.attempts, action=task.action)
    action = REGISTRY.get(task.action)
    try:
        if action is None:
            raise ActionError("The action is no longer registered.")
        output = action.run(task, dict(task.params))
    except ActionError as exc:
        _fail(task, run, str(exc), now)
    except Exception:
        logger.exception("work.run failed task=%s action=%s attempt=%s", task.pk, task.action, run.attempt)
        _fail(task, run, "Unexpected error. See the worker log.", now)
    else:
        _succeed(task, run, output, now)
    return run


def _succeed(task, run, output, now=None):
    now = now or timezone.now()
    with transaction.atomic():
        run.status, run.output, run.finished_at = Run.Status.SUCCEEDED, output, now
        run.save(update_fields=["status", "output", "finished_at"])
        task.result = output
        _close(task, Task.Status.DONE, now)


def _fail(task, run, error, now=None):
    now = now or timezone.now()
    with transaction.atomic():
        run.status, run.error, run.finished_at = Run.Status.FAILED, error[:300], now
        run.save(update_fields=["status", "error", "finished_at"])
        task.refresh_from_db()
        if task.status != Task.Status.RUNNING:
            return
        if task.attempts < task.max_attempts:
            task.status, task.next_attempt_at = Task.Status.QUEUED, now + retry_delay(task.attempts)
            task.save(update_fields=["status", "next_attempt_at", "updated_at"])
            return
        task.status = Task.Status.FAILED
        task.save(update_fields=["status", "updated_at"])
        publish("task.failed", source="work", instance=task, product=task.product_id, payload={"title": task.title, "action": task.action, "error": run.error})


def _close(task, status, now, user=None):
    task.status, task.completed_at = status, now
    task.completed_by = user if getattr(user, "is_authenticated", False) else None
    task.save()
    if status != Task.Status.DONE:
        return
    publish("task.completed", source="work", instance=task, product=task.product_id, actor=user, payload={"title": task.title})
    for dependent in task.dependents.filter(status=Task.Status.TODO).exclude(action=""):
        if _ready(dependent):
            dependent.status, dependent.next_attempt_at = Task.Status.QUEUED, now
            dependent.save(update_fields=["status", "next_attempt_at", "updated_at"])
    _complete_objective(task.objective, now)
    for hook in DONE_HOOKS:
        transaction.on_commit(lambda hook=hook: hook(task))


def _complete_objective(objective, now):
    if objective is None or objective.status in (Objective.Status.DONE, Objective.Status.CANCELLED):
        return
    tasks = objective.tasks.exclude(status=Task.Status.CANCELLED)
    if tasks.exists() and not tasks.exclude(status=Task.Status.DONE).exists():
        objective.status, objective.completed_at = Objective.Status.DONE, now
        objective.save(update_fields=["status", "completed_at", "updated_at"])
        publish("objective.completed", source="work", instance=objective, product=objective.product_id, payload={"title": objective.title})


# Transitions a person makes from the UI or an agent through the API.


def start(task, user):
    _require_manual(task)
    if task.status not in (Task.Status.TODO, Task.Status.BLOCKED):
        raise TaskStateError("Only a task to do or blocked can be started.")
    _require_ready(task)
    task.status = Task.Status.IN_PROGRESS
    task.save(update_fields=["status", "updated_at"])


def block(task, user):
    _require_manual(task)
    if task.status not in (Task.Status.TODO, Task.Status.IN_PROGRESS):
        raise TaskStateError("Only an open task can be blocked.")
    task.status = Task.Status.BLOCKED
    task.save(update_fields=["status", "updated_at"])


def complete(task, user, evidence=None, now=None):
    _require_manual(task)
    if task.status not in (Task.Status.TODO, Task.Status.IN_PROGRESS, Task.Status.BLOCKED):
        raise TaskStateError("This task is already closed.")
    _require_ready(task)
    if evidence:
        task.evidence = list(task.evidence) + list(evidence)
    with transaction.atomic():
        _close(task, Task.Status.DONE, now or action_time(), user)


def cancel(task, user, now=None):
    if task.status in Task.CLOSED:
        raise TaskStateError("This task is already closed.")
    if task.status == Task.Status.RUNNING:
        raise TaskStateError("A running attempt cannot be cancelled; wait for it to finish.")
    task.next_attempt_at = None
    with transaction.atomic():
        _close(task, Task.Status.CANCELLED, now or action_time(), user)
        _complete_objective(task.objective, now or action_time())


def retry(task, now=None):
    """Give a failed automated task one more attempt now."""
    if not task.automated or task.status != Task.Status.FAILED:
        raise TaskStateError("Only a failed automated task can be retried.")
    task.status, task.max_attempts = Task.Status.QUEUED, task.attempts + 1
    task.next_attempt_at, task.completed_at = now or timezone.now(), None
    task.save(update_fields=["status", "max_attempts", "next_attempt_at", "completed_at", "updated_at"])


def _require_manual(task):
    if task.automated:
        raise TaskStateError("The queue runs this task; it cannot be moved by hand.")


def _require_ready(task):
    if not _ready(task):
        raise TaskStateError("This task waits for its dependencies.")


# The queue tick.


def fire_schedules(now):
    fired = []
    for schedule in Schedule.objects.filter(enabled=True, next_run_at__lte=now):
        fired.append(spawn(schedule=schedule, now=now, **schedule.task_fields()))
        schedule.last_run_at, schedule.next_run_at = now, schedule.following(now)
        Schedule.objects.filter(pk=schedule.pk).update(last_run_at=schedule.last_run_at, next_run_at=schedule.next_run_at)
    return fired


def dispatch_pending(now):
    events = Event.objects.filter(dispatched_at__isnull=True).order_by("created_at", "id")[:EVENTS_PER_TICK]
    for event in events:
        with transaction.atomic():
            dispatch(event, now)


def reap_abandoned(now):
    """A run still open after 30 minutes lost its worker: fail it so the task retries or fails."""
    for run in Run.objects.filter(source=Run.Source.QUEUE, status=Run.Status.RUNNING, started_at__lt=now - ABANDONED_AFTER).select_related("task"):
        _fail(run.task, run, "Abandoned: the worker stopped before the attempt finished.", now)


def due_tasks(now):
    return list(Task.objects.filter(status=Task.Status.QUEUED, next_attempt_at__lte=now).values_list("pk", flat=True))


def tick(now=None):
    """One pass of the engine; returns the ids of the tasks to run now."""
    now = now or timezone.now()
    IdempotencyRecord.purge(now)
    reap_abandoned(now)
    fire_schedules(now)
    dispatch_pending(now)
    return due_tasks(now)

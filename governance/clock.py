"""When the person acted, which is not when the server hears of it for a write queued offline."""

from contextlib import contextmanager
from contextvars import ContextVar

from django.utils import timezone

_occurred_at = ContextVar("occurred_at", default=None)


def action_time():
    """The moment of the action being applied: the device's time for a replayed write, now otherwise."""
    return _occurred_at.get() or timezone.now()


@contextmanager
def acting_at(moment):
    token = _occurred_at.set(moment)
    try:
        yield
    finally:
        _occurred_at.reset(token)

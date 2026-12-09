"""Writes an offline device queued and sends once the connection returns.

The installed front keeps internal changes made without a connection and replays them later.
Each replayed write carries:

- `Idempotency-Key`: the same key on every retry, so the write applies once and later retries get
  the first answer back (`Idempotent-Replayed: true`). A key reused for a different write is refused.
- `X-Occurred-At` (optional): when the person acted on the device, within the last 14 days. Services
  that stamp a moment (task completion, ticket deadlines, sprint closing) read it through
  `governance.clock.action_time`.
- `X-Base-Version` (optional, edits): the `updated_at` the device last saw. A record that changed
  since answers 409 `stale_version` instead of being overwritten.

Only signed-in people (session) use this; agent tokens authenticate later, in DRF, and pass through.
"""

import hashlib
import re
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.http import HttpResponse, JsonResponse
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import status
from rest_framework.exceptions import APIException

from governance.clock import acting_at
from governance.models import IdempotencyRecord

UNSAFE_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})
KEY_PATTERN = re.compile(r"^[A-Za-z0-9_-]{8,128}$")
MAX_AGE = timedelta(days=14)
MAX_SKEW = timedelta(minutes=5)

INVALID_KEY = "The idempotency key must be 8 to 128 letters, digits, hyphens or underscores."
INVALID_OCCURRED_AT = "The time of the action must be a moment with its time zone within the last 14 days."
KEY_REUSED = "This idempotency key was already used for a different change."
STALE_VERSION = "This record changed since you last saw it; review it and apply your change again."
INVALID_VERSION = "The base version must be the updated_at value of the record."


def _error(message, code, status_code):
    return JsonResponse({"detail": message, "code": code}, status=status_code)


def parse_occurred_at(value, now=None):
    """The moment the device reports, or None when it is missing, malformed or out of range."""
    moment = parse_datetime(value) if value else None
    if moment is None or timezone.is_naive(moment):
        return None
    now = now or timezone.now()
    if moment > now + MAX_SKEW or moment < now - MAX_AGE:
        return None
    return moment


class OfflineReplayMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        key = request.headers.get("Idempotency-Key")
        user = getattr(request, "user", None)
        if (
            key is None
            or request.method not in UNSAFE_METHODS
            or not request.path.startswith("/api/v1/")
            or user is None
            or not user.is_authenticated
        ):
            return self.get_response(request)
        if not KEY_PATTERN.match(key):
            return _error(INVALID_KEY, "invalid_idempotency_key", status.HTTP_400_BAD_REQUEST)
        occurred_header = request.headers.get("X-Occurred-At")
        occurred_at = parse_occurred_at(occurred_header) if occurred_header else None
        if occurred_header and occurred_at is None:
            return _error(INVALID_OCCURRED_AT, "invalid_occurred_at", status.HTTP_400_BAD_REQUEST)
        body_hash = hashlib.sha256(request.method.encode() + b" " + request.path.encode() + b"\n" + request.body).hexdigest()

        # One transaction holds the record and the write: a concurrent retry with the same key waits
        # on the unique constraint and then finds the stored answer.
        with transaction.atomic():
            try:
                with transaction.atomic():
                    record = IdempotencyRecord.objects.create(
                        user=user, key=key, method=request.method, path=request.path[:512], body_hash=body_hash, occurred_at=occurred_at
                    )
            except IntegrityError:
                return self._replay(IdempotencyRecord.objects.get(user=user, key=key), body_hash)
            with acting_at(occurred_at):
                response = self.get_response(request)
            if 200 <= response.status_code < 300 and not response.streaming:
                record.status_code = response.status_code
                record.response_body = response.content
                record.content_type = response.get("Content-Type", "")
                record.save(update_fields=["status_code", "response_body", "content_type"])
            elif response.status_code >= 500:
                # The view failed part way: undo whatever it wrote, so the retry the front sends
                # later starts clean instead of repeating half a change.
                transaction.set_rollback(True)
            else:
                # A refused write changed nothing to remember; a retry runs it again.
                record.delete()
        return response

    @staticmethod
    def _replay(record, body_hash):
        if record.body_hash != body_hash:
            return _error(KEY_REUSED, "idempotency_key_reused", status.HTTP_422_UNPROCESSABLE_ENTITY)
        response = HttpResponse(bytes(record.response_body), status=record.status_code, content_type=record.content_type or None)
        response["Idempotent-Replayed"] = "true"
        return response


class StaleVersion(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "stale_version"

    def __init__(self, current_version):
        super().__init__({"detail": STALE_VERSION, "code": "stale_version", "current_version": current_version})


class InvalidVersion(APIException):
    status_code = status.HTTP_400_BAD_REQUEST
    default_code = "invalid_base_version"

    def __init__(self):
        super().__init__({"detail": INVALID_VERSION, "code": "invalid_base_version"})


class StaleVersionMixin:
    """Refuses a write made against an older version of the record (header `X-Base-Version`)."""

    def get_object(self):
        instance = super().get_object()
        base = self.request.headers.get("X-Base-Version")
        if not base or self.request.method not in UNSAFE_METHODS or not hasattr(instance, "updated_at"):
            return instance
        seen = parse_datetime(base)
        if seen is None or timezone.is_naive(seen):
            raise InvalidVersion()
        if instance.updated_at != seen:
            raise StaleVersion(instance.updated_at.isoformat())
        return instance

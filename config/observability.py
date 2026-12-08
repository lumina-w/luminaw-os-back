"""One JSON object per log line, with the environment, the version and the request id (environment standard)."""
import contextvars
import json
import logging
import os
import uuid
from datetime import datetime, timezone

_request_id = contextvars.ContextVar("request_id", default="")

APP_VERSION = os.environ.get("APP_VERSION", "").strip() or "unknown"


class JsonFormatter(logging.Formatter):
    def format(self, record):
        entry = {
            "time": datetime.fromtimestamp(record.created, timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "message": record.getMessage(),
            "env": os.environ.get("APP_ENV", ""),
            "version": APP_VERSION,
            "request_id": _request_id.get(),
        }
        if record.exc_info:
            entry["exception"] = self.formatException(record.exc_info)
        return json.dumps(entry, ensure_ascii=False)


class RequestIdMiddleware:
    """Takes the edge's X-Request-ID when it is a sane value, otherwise makes one, and echoes it back."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        incoming = request.headers.get("X-Request-ID", "")
        request_id = incoming if 0 < len(incoming) <= 64 and incoming.replace("-", "").isalnum() else uuid.uuid4().hex
        token = _request_id.set(request_id)
        try:
            response = self.get_response(request)
        finally:
            _request_id.reset(token)
        response["X-Request-ID"] = request_id
        return response

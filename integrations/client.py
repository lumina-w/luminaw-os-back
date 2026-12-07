"""HTTP client for one producer's internal commercial API.

Retries follow IPI-SYNC-04: exponential backoff with jitter on network errors,
408, 429 and 5xx, honouring `Retry-After`; any other 4xx fails at once. Error
messages carry the producer's problem `code` and the HTTP status, never the
request headers, so no token can reach a log or a `SyncRun`.

Every attempt carries a fresh `X-Request-ID` (UUID4) that the producer stores
in its access log and returns in problems (IPI-OBS-05), and is logged here
with its status and latency. The base URL is checked against
INTEGRATIONS_ALLOWED_HOSTS before any request (SSRF guard).
"""

import logging
import random
import time
import uuid

import httpx

from integrations.models import destination_problem
from integrations.signer import AssertionSigner

logger = logging.getLogger(__name__)

USER_AGENT = "lumina-os-integrations/1"
RETRY_DELAYS = (1, 4, 16, 64)
MAX_RETRY_AFTER = 120
RETRYABLE_STATUSES = {408, 429}
# IPI-SYNC-04: 10 seconds to connect and to read.
TIMEOUT = httpx.Timeout(10.0)


def _field_errors(raw):
    """Validation messages of a producer problem, as `{field: [message]}` with bounded sizes."""
    errors = {}
    for field, items in list(raw.items())[:50]:
        messages = []
        for item in items if isinstance(items, list) else []:
            message = item.get("message") if isinstance(item, dict) else item
            if isinstance(message, str):
                messages.append(message[:200])
        if messages:
            errors[str(field)[:120]] = messages[:5]
    return errors


class ProducerError(Exception):
    def __init__(self, code, status=None, detail="", request_id="", errors=None):
        self.code = code
        self.status = status
        self.detail = detail
        self.request_id = request_id
        self.errors = errors or {}
        super().__init__(f"{code} (status {status})" if status else code)

    @property
    def is_auth_failure(self):
        return self.status in (401, 403)


class ProducerClient:
    def __init__(self, source, signer=None, transport=None, sleep=time.sleep):
        problem = destination_problem(source.base_url)
        if problem:
            raise ProducerError("destination_not_allowed", detail=problem)
        self.source = source
        self.signer = signer or AssertionSigner.from_settings()
        self.sleep = sleep
        self.retries = 0
        headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}
        self.http = httpx.Client(base_url=source.base_url.rstrip("/"), headers=headers, timeout=TIMEOUT, transport=transport, follow_redirects=False)

    def close(self):
        self.http.close()

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()

    def get(self, path, scope, params=None):
        params = {key: value for key, value in (params or {}).items() if value is not None}
        for attempt in range(len(RETRY_DELAYS) + 1):
            token = self.signer.sign(self.source.slug, scope)
            request_id = str(uuid.uuid4())
            started = time.monotonic()
            try:
                response = self.http.get(path, params=params, headers={"Authorization": f"Bearer {token}", "X-Request-ID": request_id})
            except httpx.TransportError as exc:
                self._log(path, "network_error", started, request_id, attempt)
                error = ProducerError("network_error", detail=type(exc).__name__, request_id=request_id)
                retry_after = None
            else:
                self._log(path, response.status_code, started, request_id, attempt)
                if response.status_code == 200:
                    return self._json(response)
                error = self._problem(response, request_id)
                if not (response.status_code in RETRYABLE_STATUSES or response.status_code >= 500):
                    raise error
                retry_after = self._retry_after(response)
            if attempt == len(RETRY_DELAYS):
                raise error
            delay = retry_after if retry_after is not None else RETRY_DELAYS[attempt] * random.uniform(0.75, 1.25)
            self.retries += 1
            self.sleep(delay)
        raise AssertionError("unreachable")

    def patch(self, path, scope, body, if_unmodified_since=None):
        """One write attempt: a write is never retried, so a timeout leaves the outcome to the next sync."""
        token = self.signer.sign(self.source.slug, scope)
        request_id = str(uuid.uuid4())
        headers = {"Authorization": f"Bearer {token}", "X-Request-ID": request_id}
        if if_unmodified_since:
            headers["If-Unmodified-Since"] = if_unmodified_since
        started = time.monotonic()
        try:
            response = self.http.patch(path, json=body, headers=headers)
        except httpx.TransportError as exc:
            self._log(path, "network_error", started, request_id, 0)
            raise ProducerError("network_error", detail=type(exc).__name__, request_id=request_id) from exc
        self._log(path, response.status_code, started, request_id, 0)
        if response.status_code == 200:
            return self._json(response)
        raise self._problem(response, request_id)

    @staticmethod
    def _json(response):
        if not response.headers.get("content-type", "").startswith("application/json"):
            raise ProducerError("invalid_response", response.status_code, "Not JSON.")
        try:
            return response.json()
        except ValueError as exc:
            raise ProducerError("invalid_response", response.status_code, "Unreadable JSON.") from exc

    def _log(self, path, status, started, request_id, attempt):
        logger.info(
            "integrations.request source=%s path=%s status=%s latency_ms=%s request_id=%s attempt=%s",
            self.source.slug, path, status, int((time.monotonic() - started) * 1000), request_id, attempt + 1,
        )

    @staticmethod
    def _problem(response, request_id=""):
        code = "http_error"
        try:
            body = response.json()
        except ValueError:
            body = None
        errors = {}
        if isinstance(body, dict) and isinstance(body.get("code"), str):
            code = body["code"][:40]
        if isinstance(body, dict) and isinstance(body.get("errors"), dict):
            errors = _field_errors(body["errors"])
        return ProducerError(code, response.status_code, request_id=request_id, errors=errors)

    @staticmethod
    def _retry_after(response):
        raw = response.headers.get("retry-after", "")
        return min(int(raw), MAX_RETRY_AFTER) if raw.isdigit() else None

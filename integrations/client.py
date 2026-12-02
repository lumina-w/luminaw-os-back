"""HTTP client for one producer's internal commercial API.

Retries follow IPI-SYNC-04: exponential backoff with jitter on network errors,
408, 429 and 5xx, honouring `Retry-After`; any other 4xx fails at once. Error
messages carry the producer's problem `code` and the HTTP status, never the
request headers, so no token can reach a log or a `SyncRun`.
"""

import random
import time

import httpx
from django.conf import settings

from .signer import AssertionSigner

USER_AGENT = "lumina-os-integrations/1"
RETRY_DELAYS = (1, 4, 16, 64)
MAX_RETRY_AFTER = 120
RETRYABLE_STATUSES = {408, 429}
TIMEOUT = httpx.Timeout(15.0, connect=5.0)


class ProducerError(Exception):
    def __init__(self, code, status=None, detail=""):
        self.code = code
        self.status = status
        self.detail = detail
        super().__init__(f"{code} (status {status})" if status else code)


class ProducerClient:
    def __init__(self, source, signer=None, transport=None, sleep=time.sleep):
        self.source = source
        self.signer = signer or AssertionSigner.from_settings()
        self.sleep = sleep
        headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}
        if settings.INTEGRATIONS_CF_ACCESS_CLIENT_ID:
            headers["CF-Access-Client-Id"] = settings.INTEGRATIONS_CF_ACCESS_CLIENT_ID
            headers["CF-Access-Client-Secret"] = settings.INTEGRATIONS_CF_ACCESS_CLIENT_SECRET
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
            try:
                response = self.http.get(path, params=params, headers={"Authorization": f"Bearer {token}"})
            except httpx.TransportError as exc:
                error = ProducerError("network_error", detail=type(exc).__name__)
                retry_after = None
            else:
                if response.status_code == 200:
                    return self._json(response)
                error = self._problem(response)
                if not (response.status_code in RETRYABLE_STATUSES or response.status_code >= 500):
                    raise error
                retry_after = self._retry_after(response)
            if attempt == len(RETRY_DELAYS):
                raise error
            delay = retry_after if retry_after is not None else RETRY_DELAYS[attempt] * random.uniform(0.75, 1.25)
            self.sleep(delay)
        raise AssertionError("unreachable")

    @staticmethod
    def _json(response):
        if not response.headers.get("content-type", "").startswith("application/json"):
            raise ProducerError("invalid_response", response.status_code, "Not JSON.")
        try:
            return response.json()
        except ValueError as exc:
            raise ProducerError("invalid_response", response.status_code, "Unreadable JSON.") from exc

    @staticmethod
    def _problem(response):
        code = "http_error"
        try:
            body = response.json()
        except ValueError:
            body = None
        if isinstance(body, dict) and isinstance(body.get("code"), str):
            code = body["code"][:40]
        return ProducerError(code, response.status_code)

    @staticmethod
    def _retry_after(response):
        raw = response.headers.get("retry-after", "")
        return min(int(raw), MAX_RETRY_AFTER) if raw.isdigit() else None

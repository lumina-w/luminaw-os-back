"""Phase 3 security controls of the integration client (LW-STD-IPI 1.2.0)."""

from datetime import timedelta

from django.core import mail
from django.core.exceptions import ValidationError
from django.test import override_settings
from django.utils import timezone

from integrations.alerts import alert
from integrations.client import ProducerClient, ProducerError
from integrations.models import AlertNotice, SyncRun, validate_https
from integrations.scheduler import run_due
from integrations.sync import refresh_meta
from os_ui.models import AuditEvent

from integrations.tests.fakes import ProducerTestCase


class DestinationAllowlistTests(ProducerTestCase):
    @override_settings(INTEGRATIONS_ALLOWED_HOSTS=["mikairo-production-nginx", "app.mikairo.co"])
    def test_only_listed_hosts_are_valid_base_urls(self):
        validate_https("http://mikairo-production-nginx:8081/internal/commercial/v1")
        validate_https("https://app.mikairo.co/internal/commercial/v1")
        refused = (
            "http://db:5432/x",  # another container on the same network
            "http://web:8000/x",
            "https://evil.example/internal/commercial/v1",
            "https://app.mikairo.co@evil.example/x",  # userinfo trick
            "https://user:pass@app.mikairo.co/x",
            "http://127.0.0.1/x",
            "http://[::1]/x",
            "http://localhost/x",
            "file:///etc/passwd",
        )
        for url in refused:
            with self.subTest(url=url), self.assertRaises(ValidationError):
                validate_https(url)

    def test_client_refuses_a_source_outside_the_allowlist_before_any_request(self):
        self.source.base_url = "https://elsewhere.test/internal/commercial/v1"
        with self.assertRaises(ProducerError) as caught:
            self.make_client()
        self.assertEqual(caught.exception.code, "destination_not_allowed")
        self.assertEqual(self.producer.requests, [])

    @override_settings(INTEGRATIONS_ALLOWED_HOSTS=[])
    def test_empty_allowlist_allows_nothing(self):
        with self.assertRaises(ProducerError):
            self.make_client()

    def test_scheduler_skips_and_alerts_a_source_outside_the_allowlist(self):
        self.source.base_url = "https://elsewhere.test/internal/commercial/v1"
        self.source.save(update_fields=["base_url"])
        calls = []
        with self.assertLogs("integrations", level="ERROR") as logs:
            run_due(client_factory=lambda source: calls.append(source))
        self.assertEqual(calls, [])
        self.assertIn("kind=destination", "\n".join(logs.output))
        self.source.refresh_from_db()
        self.assertEqual(self.source.consecutive_failures, 1)


class RequestIdTests(ProducerTestCase):
    def test_every_attempt_gets_its_own_request_id_and_failures_keep_it(self):
        self.producer.fail_next(5, status=503)
        with self.make_client() as client, self.assertRaises(ProducerError) as caught:
            client.get("/meta", "commercial.meta:read")
        ids = [r["headers"]["x-request-id"] for r in self.producer.requests]
        self.assertEqual(len(ids), 5)
        self.assertEqual(len(set(ids)), 5)
        self.assertEqual(caught.exception.request_id, ids[-1])

    def test_each_request_is_logged_with_status_and_latency_but_no_token(self):
        with self.assertLogs("integrations.client", level="INFO") as logs, self.make_client() as client:
            client.get("/meta", "commercial.meta:read")
        line = logs.output[0]
        self.assertIn("path=/meta status=200", line)
        self.assertIn("latency_ms=", line)
        self.assertIn(self.producer.requests[0]["headers"]["x-request-id"], line)
        self.assertNotIn("Bearer", line)
        self.assertNotIn(self.producer.requests[0]["headers"]["authorization"].removeprefix("Bearer "), line)

    def test_timeouts_follow_the_standard(self):
        with self.make_client() as client:
            self.assertEqual((client.http.timeout.connect, client.http.timeout.read), (10.0, 10.0))


class AuthFailureTests(ProducerTestCase):
    def test_a_401_disables_the_source_audits_and_is_not_retried(self):
        self.producer.fail_next(1, status=401, code="unknown_key")
        with self.make_client() as client, self.assertRaises(ProducerError):
            refresh_meta(self.source, client)
        self.assertEqual(len(self.producer.requests), 1)
        self.source.refresh_from_db()
        self.assertFalse(self.source.enabled)
        event = AuditEvent.objects.get(action=AuditEvent.Action.INTEGRATION_AUTH)
        self.assertEqual((event.username, event.status_code, event.path), ("system", 401, "integrations:mikairo:unknown_key"))
        run = SyncRun.objects.get()
        self.assertIn("request_id=", run.detail)

    def test_a_403_also_stops_the_source(self):
        self.producer.fail_next(1, status=403, code="insufficient_scope")
        with self.make_client() as client, self.assertRaises(ProducerError):
            refresh_meta(self.source, client)
        self.source.refresh_from_db()
        self.assertFalse(self.source.enabled)

    def test_a_500_does_not_disable_the_source(self):
        self.producer.fail_next(5, status=500, code="internal_error")
        with self.make_client() as client, self.assertRaises(ProducerError):
            refresh_meta(self.source, client)
        self.source.refresh_from_db()
        self.assertTrue(self.source.enabled)


class SigningKeyAuditTests(ProducerTestCase):
    def test_a_new_kid_is_audited_once(self):
        self.with_meta()
        noop = lambda source: _NullClient()  # noqa: E731
        run_due(client_factory=noop)
        run_due(client_factory=noop)
        events = AuditEvent.objects.filter(action=AuditEvent.Action.INTEGRATION_KEY)
        self.assertEqual([e.path for e in events], ["integrations:kid:lumina-os-test"])
        with override_settings(INTEGRATIONS_SIGNING_KEY_ID="lumina-os-test-2"):
            run_due(client_factory=noop)
        self.assertEqual(AuditEvent.objects.filter(action=AuditEvent.Action.INTEGRATION_KEY).count(), 2)


class _NullClient:
    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def get(self, *args, **kwargs):
        raise ProducerError("unavailable", 503)


@override_settings(INTEGRATIONS_ALERT_EMAILS=["ops@example.test"])
class AlertTests(ProducerTestCase):
    def test_alert_is_emailed_once_per_hour_per_source_and_kind(self):
        now = timezone.now()
        self.assertTrue(alert(self.source, AlertNotice.Kind.STALE, "No pull.", now))
        self.assertFalse(alert(self.source, AlertNotice.Kind.STALE, "No pull.", now + timedelta(minutes=30)))
        self.assertTrue(alert(self.source, AlertNotice.Kind.DRIFT, "drift=9", now))
        self.assertTrue(alert(self.source, AlertNotice.Kind.STALE, "No pull.", now + timedelta(minutes=61)))
        self.assertEqual(len(mail.outbox), 3)
        self.assertEqual(mail.outbox[0].to, ["ops@example.test"])
        self.assertIn("mikairo", mail.outbox[0].body)

    def test_mail_failure_never_breaks_the_caller(self):
        with override_settings(EMAIL_BACKEND="integrations.tests.test_security.BrokenBackend"), self.assertLogs("integrations.alerts", level="ERROR"):
            self.assertFalse(alert(self.source, AlertNotice.Kind.STALE, "No pull."))
        self.assertFalse(AlertNotice.objects.exists())

    @override_settings(INTEGRATIONS_ALERT_EMAILS=[])
    def test_without_recipients_alerts_are_only_logged(self):
        with self.assertLogs("integrations.alerts", level="ERROR"):
            self.assertFalse(alert(self.source, AlertNotice.Kind.STALE, "No pull."))
        self.assertEqual(mail.outbox, [])

    def test_auth_failure_alert_reaches_email(self):
        self.producer.fail_next(1, status=401, code="invalid_audience")
        with self.make_client() as client, self.assertRaises(ProducerError):
            refresh_meta(self.source, client)
        self.assertEqual(len(mail.outbox), 1)
        self.assertNotIn("Bearer", mail.outbox[0].body)


class BrokenBackend:
    def __init__(self, *args, **kwargs):
        pass

    def send_messages(self, messages):
        raise OSError("smtp down")

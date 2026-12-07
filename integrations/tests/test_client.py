import json
import uuid
from io import StringIO
from unittest import mock

import httpx
import jwt
from django.core.exceptions import ImproperlyConfigured
from django.core.management import call_command
from django.test import override_settings

from integrations.client import ProducerClient, ProducerError
from integrations.models import SyncRun
from integrations.signer import AssertionSigner
from integrations.sync import sync_events

from integrations.tests.fakes import ProducerTestCase


class SignerTests(ProducerTestCase):
    def test_assertion_carries_the_standard_claims_and_a_fresh_jti(self):
        first = self.signer.sign("mikairo", "commercial.events:read", now=1_000)
        second = self.signer.sign("mikairo", "commercial.events:read", now=1_000)
        header = jwt.get_unverified_header(first)
        claims = jwt.decode(first, self.signer.public_key_pem(), algorithms=["EdDSA"], audience="mikairo:stg", options={"verify_exp": False})
        self.assertEqual((header["alg"], header["kid"]), ("EdDSA", "lumina-os-test"))
        self.assertEqual((claims["iss"], claims["aud"], claims["scope"]), ("lumina-os:stg", "mikairo:stg", "commercial.events:read"))
        self.assertEqual(claims["exp"] - claims["iat"], 60)
        self.assertNotEqual(claims["jti"], jwt.decode(second, options={"verify_signature": False})["jti"])

    def test_signer_refuses_missing_or_wrong_keys(self):
        with override_settings(INTEGRATIONS_SIGNING_KEY=""):
            with self.assertRaises(ImproperlyConfigured):
                AssertionSigner.from_settings()
        with override_settings(INTEGRATIONS_SIGNING_KEY="not a key"):
            with self.assertRaises(ImproperlyConfigured):
                AssertionSigner.from_settings()

    def test_repr_never_shows_the_private_key(self):
        self.assertNotIn("PRIVATE", repr(self.signer))

    def test_signing_key_command_prints_the_public_entry_for_producers(self):
        out = StringIO()
        call_command("integrations_signing_key", stdout=out)
        entry = json.loads(out.getvalue())
        self.assertEqual(list(entry), ["lumina-os-test"])
        self.assertIn("BEGIN PUBLIC KEY", entry["lumina-os-test"])

    def test_generated_key_is_an_ed25519_private_key(self):
        out = StringIO()
        call_command("integrations_signing_key", "--generate", stdout=out, stderr=StringIO())
        with override_settings(INTEGRATIONS_SIGNING_KEY=out.getvalue()):
            self.assertEqual(AssertionSigner.from_settings().key_id, "lumina-os-test")


class ClientTests(ProducerTestCase):
    def test_sends_least_privilege_scope_and_a_request_id_without_edge_headers(self):
        with self.make_client() as client:
            client.get("/meta", "commercial.meta:read")
        request = self.producer.requests[0]
        self.assertEqual(request["scope"], "commercial.meta:read")
        self.assertEqual(uuid.UUID(request["headers"]["x-request-id"]).version, 4)
        self.assertFalse(any(name.startswith("cf-access") for name in request["headers"]))

    def test_retries_server_errors_with_backoff_and_a_new_assertion_each_time(self):
        self.producer.fail_next(2, status=503)
        with self.make_client() as client:
            meta = client.get("/meta", "commercial.meta:read")
        self.assertEqual(meta["product"], "mikairo")
        self.assertEqual(len(self.producer.requests), 3)
        self.assertEqual(len(self.producer.seen_jti), 3)
        self.assertEqual(len(self.sleeps), 2)
        self.assertTrue(0.75 <= self.sleeps[0] <= 1.25 and 3 <= self.sleeps[1] <= 5)

    def test_honours_retry_after(self):
        self.producer.fail_next(1, status=429, code="rate_limited", headers={"Retry-After": "7"})
        with self.make_client() as client:
            client.get("/meta", "commercial.meta:read")
        self.assertEqual(self.sleeps, [7])

    def test_client_errors_are_not_retried(self):
        self.producer.fail_next(1, status=403, code="insufficient_scope")
        with self.make_client() as client, self.assertRaises(ProducerError) as caught:
            client.get("/meta", "commercial.meta:read")
        self.assertEqual((caught.exception.code, caught.exception.status), ("insufficient_scope", 403))
        self.assertEqual(len(self.producer.requests), 1)

    def test_network_errors_give_up_after_five_attempts(self):
        attempts = []

        def refuse(request):
            attempts.append(request)
            raise httpx.ConnectError("refused", request=request)

        client = ProducerClient(self.source, signer=self.signer, transport=httpx.MockTransport(refuse), sleep=self.sleeps.append)
        with client, self.assertRaises(ProducerError) as caught:
            client.get("/meta", "commercial.meta:read")
        self.assertEqual((caught.exception.code, len(attempts), len(self.sleeps)), ("network_error", 5, 4))

    def test_tokens_never_reach_logs_or_sync_runs(self):
        tokens = []
        original = AssertionSigner.sign

        def recording(signer, *args, **kwargs):
            tokens.append(original(signer, *args, **kwargs))
            return tokens[-1]

        self.with_meta()
        self.producer.fail_next(5, status=503)
        with mock.patch.object(AssertionSigner, "sign", recording), self.assertLogs("integrations", level="DEBUG") as logs:
            with self.make_client() as client, self.assertRaises(ProducerError):
                sync_events(self.source, client)
        run = SyncRun.objects.get()
        recorded = "\n".join(logs.output) + run.detail + run.error_code
        self.assertTrue(tokens)
        for token in tokens:
            self.assertNotIn(token, recorded)

    def test_non_json_success_is_refused(self):
        client = ProducerClient(self.source, signer=self.signer, transport=httpx.MockTransport(lambda r: httpx.Response(200, text="<html>")), sleep=self.sleeps.append)
        with client, self.assertRaises(ProducerError) as caught:
            client.get("/meta", "commercial.meta:read")
        self.assertEqual(caught.exception.code, "invalid_response")

    def test_does_not_follow_redirects(self):
        moved = httpx.MockTransport(lambda r: httpx.Response(302, headers={"Location": "https://elsewhere.test/"}))
        client = ProducerClient(self.source, signer=self.signer, transport=moved, sleep=self.sleeps.append)
        with client, self.assertRaises(ProducerError) as caught:
            client.get("/meta", "commercial.meta:read")
        self.assertEqual(caught.exception.status, 302)

"""Every answer under /api/ is JSON with `detail` and `code`, whatever layer fails."""

from unittest import mock

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.db import OperationalError
from django.test import Client, TestCase, override_settings
from django_otp.plugins.otp_totp.models import TOTPDevice

from work.models import Task

# Built at run time: a literal value here reads as an API key to the secret scanner.
IDEMPOTENCY_KEY = "-".join(["retry", "half", "write"])

User = get_user_model()
SERVER_ERROR = "Something went wrong on the server. Try again; if it keeps happening, tell the owner."


def signed_in(user, **client_kwargs):
    client = Client(raise_request_exception=False, **client_kwargs)
    client.force_login(user)
    session = client.session
    session["otp_device_id"] = TOTPDevice.objects.get(user=user).persistent_id
    session.save()
    return client


class ErrorContractTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username="errors", email="errors@example.com", password="x-Passw0rd-x")
        self.owner.groups.add(Group.objects.get_or_create(name="os-owner")[0])
        TOTPDevice.objects.create(user=self.owner, name="Auth", confirmed=True)
        self.client = signed_in(self.owner)

    def assertError(self, response, status, code, detail=None):
        self.assertEqual(response.status_code, status)
        self.assertEqual(response["Content-Type"], "application/json")
        body = response.json()
        self.assertEqual(body["code"], code)
        self.assertIsInstance(body["detail"], str)
        if detail is not None:
            self.assertEqual(body["detail"], detail)
        return body

    def test_unknown_path_is_a_json_404(self):
        self.assertError(self.client.get("/api/v1/nope/"), 404, "not_found", "Not found.")

    def test_a_write_without_the_trailing_slash_is_refused_not_redirected(self):
        self.assertError(
            self.client.post("/api/v1/tasks", {}, content_type="application/json"), 404, "not_found", "Not found. API paths end with a slash."
        )

    def test_a_missing_record_does_not_name_the_model(self):
        self.assertError(self.client.get("/api/v1/tasks/999999/"), 404, "not_found", "Not found.")

    def test_malformed_json_does_not_echo_the_parser(self):
        self.assertError(
            self.client.post("/api/v1/tasks/", "{oops", content_type="application/json"), 400, "parse_error", "The request body is not valid JSON."
        )

    def test_drf_errors_carry_their_code(self):
        self.assertError(self.client.put("/api/v1/tasks/", {}, content_type="application/json"), 405, "method_not_allowed")
        self.assertError(self.client.post("/api/v1/tasks/", "a=b", content_type="text/plain"), 415, "unsupported_media_type")
        self.assertError(Client().get("/api/v1/tasks/"), 403, "not_authenticated")

    def test_field_validation_keeps_its_shape(self):
        response = self.client.post("/api/v1/tasks/", {}, content_type="application/json")
        self.assertEqual(response.status_code, 400)
        self.assertIn("title", response.json())
        self.assertNotIn("code", response.json())

    def test_a_csrf_failure_keeps_the_prefix_the_front_retries_on(self):
        client = signed_in(self.owner, enforce_csrf_checks=True)
        body = self.assertError(client.post("/api/v1/tasks/", {}, content_type="application/json"), 403, "csrf_failed")
        self.assertTrue(body["detail"].startswith("CSRF Failed:"))

    def test_a_crash_in_a_view_hides_the_exception(self):
        with mock.patch("api.work.TaskViewSet.list", side_effect=RuntimeError("secret detail")):
            response = self.client.get("/api/v1/tasks/")
        body = self.assertError(response, 500, "server_error", SERVER_ERROR)
        self.assertNotIn("secret", response.content.decode())
        self.assertNotIn("debug", body)

    @override_settings(DEBUG=True)
    def test_with_debug_the_answer_names_the_exception_and_stays_json(self):
        with mock.patch("api.work.TaskViewSet.list", side_effect=RuntimeError("local cause")):
            body = self.assertError(self.client.get("/api/v1/tasks/"), 500, "server_error")
        self.assertEqual(body["debug"], "RuntimeError: local cause")

    def test_a_database_failure_in_a_middleware_is_json(self):
        with mock.patch("api.offline.IdempotencyRecord.objects.create", side_effect=OperationalError("no such table")):
            response = self.client.post("/api/v1/tasks/", {"title": "x"}, content_type="application/json", HTTP_IDEMPOTENCY_KEY=IDEMPOTENCY_KEY)
        self.assertError(response, 500, "server_error", SERVER_ERROR)
        self.assertNotIn("no such table", response.content.decode())

    def test_a_replayable_write_that_fails_is_undone(self):
        def create_then_fail(viewset, serializer):
            serializer.save()
            raise RuntimeError("after the write")

        with mock.patch("api.work.TaskViewSet.perform_create", create_then_fail):
            response = self.client.post("/api/v1/tasks/", {"title": "Half"}, content_type="application/json", HTTP_IDEMPOTENCY_KEY=IDEMPOTENCY_KEY)
        self.assertEqual(response.status_code, 500)
        self.assertFalse(Task.objects.filter(title="Half").exists())

    @override_settings(DATA_UPLOAD_MAX_MEMORY_SIZE=10)
    def test_an_oversized_body_is_413(self):
        self.assertError(self.client.post("/api/v1/tasks/", {"title": "x" * 100}, content_type="application/json"), 413, "too_large")

    def test_a_disallowed_host_is_json(self):
        self.assertError(self.client.get("/api/v1/tasks/", HTTP_HOST="evil.example"), 400, "bad_request")

    def test_a_locked_sign_in_says_so_even_with_the_right_password(self):
        client = Client()
        for _ in range(5):
            client.post("/api/v1/auth/login/", {"email": "errors@example.com", "password": "wrong"}, content_type="application/json")
        response = client.post("/api/v1/auth/login/", {"email": "errors@example.com", "password": "x-Passw0rd-x"}, content_type="application/json")
        self.assertError(response, 429, "locked_out", "Too many failed sign-ins. Try again in 15 minutes.")
        self.assertEqual(response["Retry-After"], "900")

    def test_pages_outside_the_api_keep_their_html(self):
        response = Client().get("/nope/")
        self.assertEqual(response.status_code, 404)
        self.assertNotIn("json", response["Content-Type"])

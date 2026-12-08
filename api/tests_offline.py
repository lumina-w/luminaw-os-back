from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.test import TestCase
from django.utils import timezone
from django_otp.plugins.otp_totp.models import TOTPDevice

from governance.models import IdempotencyRecord
from os_ui.models import Product
from support.models import SupportPolicy, Ticket
from work import engine
from work.models import Task

User = get_user_model()
JSON = "application/json"


class OfflineReplayTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(username="owner-offline", email="owner-offline@example.com", password="x-Passw0rd-x")
        self.owner.groups.add(Group.objects.get_or_create(name="os-owner")[0])
        device = TOTPDevice.objects.create(user=self.owner, name="Auth", confirmed=True)
        self.client.force_login(self.owner)
        session = self.client.session
        session["otp_device_id"] = device.persistent_id
        session.save()
        self.product = Product.objects.create(name="TerraCore", description="Farms")

    def post(self, path, data, **headers):
        return self.client.post(path, data, content_type=JSON, headers=headers)

    def test_a_retried_write_applies_once_and_gets_the_first_answer(self):
        payload = {"title": "Call Finca Sur", "assignee": self.owner.pk}
        first = self.post("/api/v1/tasks/", payload, **{"Idempotency-Key": "device-1-0001"})
        again = self.post("/api/v1/tasks/", payload, **{"Idempotency-Key": "device-1-0001"})

        self.assertEqual(first.status_code, 201)
        self.assertEqual(again.status_code, 201)
        self.assertEqual(again["Idempotent-Replayed"], "true")
        self.assertEqual(again.json(), first.json())
        self.assertEqual(Task.objects.filter(title="Call Finca Sur").count(), 1)

    def test_a_key_reused_for_another_change_is_refused(self):
        self.post("/api/v1/tasks/", {"title": "One", "assignee": self.owner.pk}, **{"Idempotency-Key": "device-1-0002"})
        other = self.post("/api/v1/tasks/", {"title": "Two", "assignee": self.owner.pk}, **{"Idempotency-Key": "device-1-0002"})

        self.assertEqual(other.status_code, 422)
        self.assertEqual(other.json()["code"], "idempotency_key_reused")
        self.assertFalse(Task.objects.filter(title="Two").exists())

    def test_a_refused_write_is_not_remembered(self):
        refused = self.post("/api/v1/tasks/", {"title": ""}, **{"Idempotency-Key": "device-1-0003"})
        fixed = self.post("/api/v1/tasks/", {"title": "Fixed", "assignee": self.owner.pk}, **{"Idempotency-Key": "device-1-0003"})

        self.assertEqual(refused.status_code, 400)
        self.assertEqual(fixed.status_code, 201)
        self.assertFalse(fixed.has_header("Idempotent-Replayed"))

    def test_writes_without_a_key_are_untouched(self):
        self.post("/api/v1/tasks/", {"title": "Plain", "assignee": self.owner.pk})
        self.assertFalse(IdempotencyRecord.objects.exists())

    def test_malformed_keys_and_times_are_refused(self):
        payload = {"title": "Bad", "assignee": self.owner.pk}
        now = timezone.now()
        cases = [
            ({"Idempotency-Key": "short"}, "invalid_idempotency_key"),
            ({"Idempotency-Key": "device-1-0004", "X-Occurred-At": "yesterday"}, "invalid_occurred_at"),
            ({"Idempotency-Key": "device-1-0005", "X-Occurred-At": (now + timedelta(hours=1)).isoformat()}, "invalid_occurred_at"),
            ({"Idempotency-Key": "device-1-0006", "X-Occurred-At": (now - timedelta(days=15)).isoformat()}, "invalid_occurred_at"),
            ({"Idempotency-Key": "device-1-0007", "X-Occurred-At": "2026-12-01T10:00:00"}, "invalid_occurred_at"),
        ]
        for headers, code in cases:
            with self.subTest(headers=headers):
                response = self.post("/api/v1/tasks/", payload, **headers)
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.json()["code"], code)
        self.assertFalse(Task.objects.filter(title="Bad").exists())

    def test_a_task_completed_offline_keeps_the_time_it_was_done(self):
        task = engine.spawn(title="Visit the farm", assignee=self.owner)
        done_at = timezone.now() - timedelta(hours=5)

        response = self.post(f"/api/v1/tasks/{task.pk}/complete/", {}, **{"Idempotency-Key": "device-1-0008", "X-Occurred-At": done_at.isoformat()})

        self.assertEqual(response.status_code, 200, response.content)
        task.refresh_from_db()
        self.assertEqual(task.status, Task.Status.DONE)
        self.assertEqual(task.completed_at, done_at)

    def test_a_ticket_opened_offline_counts_its_deadlines_from_then(self):
        opened_at = timezone.now() - timedelta(hours=3)
        first_hours, _ = SupportPolicy.current().hours(Ticket.Priority.HIGH)

        response = self.post(
            "/api/v1/support/tickets/",
            {"product": self.product.pk, "requester_name": "Ana", "subject": "No carga", "body": "Error al abrir", "priority": "high"},
            **{"Idempotency-Key": "device-1-0009", "X-Occurred-At": opened_at.isoformat()},
        )

        self.assertEqual(response.status_code, 201, response.content)
        ticket = Ticket.objects.get(pk=response.json()["id"])
        self.assertEqual(ticket.first_response_due, opened_at + timedelta(hours=first_hours))

    def test_an_edit_made_against_an_older_version_is_refused(self):
        task = engine.spawn(title="Draft", assignee=self.owner)
        seen = self.client.get(f"/api/v1/tasks/{task.pk}/").json()["updated_at"]
        Task.objects.filter(pk=task.pk).update(title="Changed elsewhere", updated_at=timezone.now() + timedelta(seconds=1))

        stale = self.client.patch(f"/api/v1/tasks/{task.pk}/", {"title": "Mine"}, content_type=JSON, headers={"X-Base-Version": seen})

        self.assertEqual(stale.status_code, 409)
        self.assertEqual(stale.json()["code"], "stale_version")
        task.refresh_from_db()
        self.assertEqual(task.title, "Changed elsewhere")

        current = stale.json()["current_version"]
        applied = self.client.patch(f"/api/v1/tasks/{task.pk}/", {"title": "Mine"}, content_type=JSON, headers={"X-Base-Version": current})
        self.assertEqual(applied.status_code, 200, applied.content)

    def test_a_malformed_base_version_is_refused(self):
        task = engine.spawn(title="Draft", assignee=self.owner)
        response = self.client.patch(f"/api/v1/tasks/{task.pk}/", {"title": "Mine"}, content_type=JSON, headers={"X-Base-Version": "v2"})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json()["code"], "invalid_base_version")

    def test_old_records_are_purged(self):
        old = IdempotencyRecord.objects.create(user=self.owner, key="device-1-old", method="POST", path="/api/v1/tasks/", body_hash="x", status_code=201)
        IdempotencyRecord.objects.filter(pk=old.pk).update(created_at=timezone.now() - timedelta(days=31))
        recent = IdempotencyRecord.objects.create(user=self.owner, key="device-1-new", method="POST", path="/api/v1/tasks/", body_hash="y", status_code=201)

        IdempotencyRecord.purge()

        self.assertEqual(list(IdempotencyRecord.objects.values_list("pk", flat=True)), [recent.pk])

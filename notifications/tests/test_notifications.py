import json
import os
from datetime import timedelta
from unittest import mock

import httpx
import jwt
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.test import TestCase, override_settings
from django.utils import timezone
from django_otp.plugins.otp_totp.models import TOTPDevice
from procrastinate import testing
from procrastinate.contrib.django import app as procrastinate_app

from governance.clock import acting_at
from governance.models import Agent
from notifications import tasks, webpush
from notifications.models import Notification, PushSubscription
from work.events import publish
from work.models import Objective, Priority, Task

User = get_user_model()
PUSH_ENDPOINT = "https://fcm.googleapis.com/fcm/send/device-1"


def browser_keys():
    """A browser's subscription keys, generated per run so no key is ever a literal in the repository."""
    private_key = ec.generate_private_key(ec.SECP256R1())
    public_bytes = private_key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    return private_key, webpush.b64url_encode(public_bytes), webpush.b64url_encode(os.urandom(16))


def decrypt(body, private_key, auth):
    """What a browser does with an `aes128gcm` push body (RFC 8291), to check the server's encryption."""
    salt, key_length = body[:16], body[20]
    sender_bytes = body[21 : 21 + key_length]
    receiver_bytes = private_key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    shared = private_key.exchange(ec.ECDH(), ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), sender_bytes))
    ikm = HKDF(algorithm=hashes.SHA256(), length=32, salt=webpush.b64url_decode(auth), info=b"WebPush: info\x00" + receiver_bytes + sender_bytes).derive(shared)
    key = HKDF(algorithm=hashes.SHA256(), length=16, salt=salt, info=b"Content-Encoding: aes128gcm\x00").derive(ikm)
    nonce = HKDF(algorithm=hashes.SHA256(), length=12, salt=salt, info=b"Content-Encoding: nonce\x00").derive(ikm)
    plain = AESGCM(key).decrypt(nonce, body[21 + key_length :], None)
    assert plain.endswith(b"\x02")
    return plain[:-1]


def push_settings():
    public_key, private_key = webpush.generate_vapid_keypair()
    return override_settings(WEBPUSH_ENABLED=True, WEBPUSH_VAPID_PUBLIC_KEY=public_key, WEBPUSH_VAPID_PRIVATE_KEY=private_key, WEBPUSH_VAPID_SUBJECT="mailto:ops@example.test")


class WebPushClientTests(TestCase):
    def test_payload_decrypts_with_the_browser_keys(self):
        private_key, p256dh, auth = browser_keys()
        body = webpush.encrypt(b'{"title": "Hola"}', p256dh, auth)
        self.assertEqual(decrypt(body, private_key, auth), b'{"title": "Hola"}')

    def test_vapid_header_is_signed_by_the_configured_key_for_the_push_service(self):
        with push_settings():
            header = webpush.vapid_authorization(PUSH_ENDPOINT)
            from django.conf import settings

            public_key = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), webpush.b64url_decode(settings.WEBPUSH_VAPID_PUBLIC_KEY))
            token = header.split("t=")[1].split(",")[0]
            claims = jwt.decode(token, public_key, algorithms=["ES256"], audience="https://fcm.googleapis.com")
        self.assertEqual(claims["sub"], "mailto:ops@example.test")
        self.assertIn(f"k={settings.WEBPUSH_VAPID_PUBLIC_KEY}", header)

    def test_endpoint_must_be_https_on_an_allowed_push_service(self):
        self.assertEqual(webpush.validate_endpoint(PUSH_ENDPOINT), PUSH_ENDPOINT)
        self.assertTrue(webpush.validate_endpoint("https://updates.push.services.mozilla.com/wpush/v2/abc"))
        for bad in ("http://fcm.googleapis.com/x", "https://example.test/x", "https://10.0.0.1/x", "https://fcm.googleapis.com:8443/x", "https://user@fcm.googleapis.com/x", "https://push.apple.com/x"):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                webpush.validate_endpoint(bad)

    def test_send_refuses_without_configuration(self):
        _, p256dh, auth = browser_keys()
        with self.assertRaises(webpush.WebPushError):
            webpush.send(PUSH_ENDPOINT, p256dh, auth, {"title": "x"})

    def test_send_posts_an_encrypted_body_and_classifies_failures(self):
        private_key, p256dh, auth = browser_keys()
        with push_settings():
            with mock.patch.object(httpx.Client, "post", return_value=httpx.Response(201)) as post:
                self.assertEqual(webpush.send(PUSH_ENDPOINT, p256dh, auth, {"title": "Hola"}), 201)
            kwargs = post.call_args.kwargs
            self.assertEqual(json.loads(decrypt(kwargs["content"], private_key, auth)), {"title": "Hola"})
            self.assertEqual(kwargs["headers"]["Content-Encoding"], "aes128gcm")
            for code, gone, retryable in ((410, True, False), (404, True, False), (429, False, True), (503, False, True), (400, False, False)):
                with self.subTest(code=code), mock.patch.object(httpx.Client, "post", return_value=httpx.Response(code)):
                    with self.assertRaises(webpush.WebPushError) as caught:
                        webpush.send(PUSH_ENDPOINT, p256dh, auth, {})
                    self.assertEqual((caught.exception.gone, caught.exception.retryable), (gone, retryable))
            with mock.patch.object(httpx.Client, "post", side_effect=httpx.ConnectError("down")):
                with self.assertRaises(webpush.WebPushError) as caught:
                    webpush.send(PUSH_ENDPOINT, p256dh, auth, {})
            self.assertTrue(caught.exception.retryable)


class NotificationRulesTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user("owner", email="owner@luminaw.co")
        Group.objects.get_or_create(name="os-owner")[0].user_set.add(self.owner)
        self.dana = User.objects.create_user("dana", email="dana@luminaw.co")

    def test_an_assigned_open_task_notifies_the_person_and_a_high_one_is_urgent(self):
        task = Task.objects.create(title="Review the contract", assignee=self.dana, created_by=self.owner)
        urgent = Task.objects.create(title="WhatsApp: Ana needs a person", assignee=self.owner, priority=Priority.HIGH)
        first = Notification.objects.get(recipient=self.dana)
        self.assertEqual((first.kind, first.object_type, first.object_id, first.urgent), ("task.assigned", "task", task.pk, False))
        self.assertEqual(first.params, {"title": "Review the contract", "priority": "medium"})
        self.assertTrue(Notification.objects.get(recipient=self.owner, object_id=urgent.pk).urgent)

    def test_saving_again_does_not_repeat_but_reassigning_notifies_the_new_person(self):
        task = Task.objects.create(title="Prepare the demo", assignee=self.dana)
        task.status = Task.Status.IN_PROGRESS
        task.save()
        self.assertEqual(Notification.objects.filter(recipient=self.dana).count(), 1)
        task = Task.objects.get(pk=task.pk)
        task.assignee = self.owner
        task.save()
        self.assertEqual(Notification.objects.filter(recipient=self.owner).count(), 1)

    def test_no_notification_for_oneself_an_agent_a_closed_task_or_the_queue(self):
        Task.objects.create(title="Mine", assignee=self.owner, created_by=self.owner)
        robot = User.objects.create_user("robot")
        Agent.objects.create(user=robot, name="Robot", created_by=self.owner)
        Task.objects.create(title="Agent work", assignee=robot)
        Task.objects.create(title="Already done", assignee=self.dana, status=Task.Status.DONE)
        Task.objects.create(title="Queue work", action="")
        self.assertFalse(Notification.objects.exists())

    def test_approval_requests_and_objective_reports_reach_every_owner(self):
        publish("approval.requested", source="governance", actor=self.dana, payload={"resource": "clients", "action": "update", "label": "Acme"})
        objective = Objective.objects.create(title="Launch the help center", created_by=self.owner)
        publish("objective.reported", source="orchestration", instance=objective, payload={"title": objective.title, "report": "Done."})
        approval = Notification.objects.get(kind="approval.requested")
        self.assertEqual(approval.recipient, self.owner)
        self.assertEqual(approval.params["requested_by"], "dana")
        self.assertTrue(approval.urgent)
        reported = Notification.objects.get(kind="objective.reported")
        self.assertEqual((reported.recipient, reported.object_id, reported.params["title"]), (self.owner, objective.pk, "Launch the help center"))

    def test_an_owner_requesting_approval_is_not_notified_of_their_own_request(self):
        publish("approval.requested", source="governance", actor=self.owner, payload={"resource": "clients", "action": "update"})
        self.assertFalse(Notification.objects.exists())

    def test_an_access_request_from_the_sign_in_page_reaches_the_owner_as_urgent(self):
        self.client.post(
            "/api/v1/auth/recovery/requests/",
            {"owner": self.owner.pk, "reason": "password", "name": "Dana Ríos", "email": "dana@luminaw.co", "details": "I lost my phone."},
            content_type="application/json",
        )
        notification = Notification.objects.get(recipient=self.owner)
        self.assertTrue(notification.urgent)
        self.assertIn("Dana", notification.params["title"])


class PushDeliveryTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user("owner", email="owner@luminaw.co")
        _, p256dh, auth = browser_keys()
        self.subscription = PushSubscription.objects.create(user=self.owner, endpoint=PUSH_ENDPOINT, p256dh=p256dh, auth=auth)

    def test_urgent_notifications_are_queued_once_per_device_after_commit(self):
        connector = testing.InMemoryConnector()
        with push_settings(), procrastinate_app.replace_connector(connector), self.captureOnCommitCallbacks(execute=True):
            Task.objects.create(title="Low", assignee=self.owner)
            task = Task.objects.create(title="Urgent", assignee=self.owner, priority=Priority.CRITICAL)
        notification = Notification.objects.get(object_id=task.pk)
        jobs = [(job["task_name"], job["args"]) for job in connector.jobs.values()]
        self.assertEqual(jobs, [("notifications.push", {"notification_id": notification.pk, "subscription_id": self.subscription.pk})])

    def test_nothing_is_queued_while_push_is_disabled(self):
        connector = testing.InMemoryConnector()
        with procrastinate_app.replace_connector(connector), self.captureOnCommitCallbacks(execute=True):
            Task.objects.create(title="Urgent", assignee=self.owner, priority=Priority.HIGH)
        self.assertEqual(connector.jobs, {})

    def _notification(self):
        return Notification.objects.create(recipient=self.owner, kind="task.assigned", params={"title": "Ana needs a person"}, urgent=True)

    def test_the_push_carries_the_text_in_the_person_language(self):
        notification = self._notification()
        with mock.patch("notifications.webpush.send") as send:
            tasks.push(notification_id=notification.pk, subscription_id=self.subscription.pk)
        payload = send.call_args.args[3]
        self.assertEqual((payload["title"], payload["body"], payload["object_type"]), ("Tarea urgente", "Ana needs a person", ""))
        self.assertEqual(send.call_args.kwargs["urgency"], "high")

    def test_an_expired_device_is_forgotten_and_a_transient_failure_retries(self):
        notification = self._notification()
        with mock.patch("notifications.webpush.send", side_effect=webpush.WebPushError("x", retryable=True)):
            with self.assertRaises(tasks.RetryablePushError):
                tasks.push(notification_id=notification.pk, subscription_id=self.subscription.pk)
        with mock.patch("notifications.webpush.send", side_effect=webpush.WebPushError("x", gone=True)):
            tasks.push(notification_id=notification.pk, subscription_id=self.subscription.pk)
        self.assertFalse(PushSubscription.objects.exists())

    def test_a_notification_read_before_delivery_is_not_pushed(self):
        notification = self._notification()
        notification.read_at = timezone.now()
        notification.save()
        with mock.patch("notifications.webpush.send") as send:
            tasks.push(notification_id=notification.pk, subscription_id=self.subscription.pk)
        send.assert_not_called()


class NotificationAPITests(TestCase):
    def setUp(self):
        self.person = User.objects.create_user("dana", email="dana@luminaw.co")
        Group.objects.get_or_create(name="os-owner")[0].user_set.add(self.person)
        device = TOTPDevice.objects.create(user=self.person, name="Auth", confirmed=True)
        self.client.force_login(self.person)
        session = self.client.session
        session["otp_device_id"] = device.persistent_id
        session.save()
        self.other = User.objects.create_user("other")

    def _make(self, user=None, **fields):
        return Notification.objects.create(recipient=user or self.person, kind="task.assigned", params={"title": "x"}, **fields)

    def test_list_pages_and_counts_only_my_notifications(self):
        read = self._make(read_at=timezone.now())
        unread = self._make()
        self._make(user=self.other)
        body = self.client.get("/api/v1/notifications/").json()
        self.assertEqual((body["count"], body["unread"]), (2, 1))
        self.assertEqual([row["id"] for row in body["results"]], [unread.pk, read.pk])
        only_unread = self.client.get("/api/v1/notifications/?unread=true").json()
        self.assertEqual([row["id"] for row in only_unread["results"]], [unread.pk])

    def test_reading_keeps_the_moment_the_person_acted_and_never_touches_others(self):
        mine = self._make()
        theirs = self._make(user=self.other)
        acted = timezone.now() - timedelta(hours=2)
        with acting_at(acted):
            self.assertEqual(self.client.post(f"/api/v1/notifications/{mine.pk}/read/").status_code, 204)
        mine.refresh_from_db()
        self.assertEqual(mine.read_at, acted)
        self.assertEqual(self.client.post(f"/api/v1/notifications/{theirs.pk}/read/").status_code, 404)

    def test_read_all_offline_leaves_newer_notifications_unread(self):
        old = self._make()
        Notification.objects.filter(pk=old.pk).update(created_at=timezone.now() - timedelta(hours=3))
        newer = self._make()
        with acting_at(timezone.now() - timedelta(hours=1)):
            self.assertEqual(self.client.post("/api/v1/notifications/read-all/").status_code, 204)
        old.refresh_from_db()
        newer.refresh_from_db()
        self.assertIsNotNone(old.read_at)
        self.assertIsNone(newer.read_at)

    def test_subscribing_needs_push_enabled_and_a_valid_browser_subscription(self):
        _, p256dh, auth = browser_keys()
        body = {"endpoint": PUSH_ENDPOINT, "keys": {"p256dh": p256dh, "auth": auth}}
        self.assertEqual(self.client.get("/api/v1/notifications/push/").json(), {"enabled": False, "public_key": "", "devices": 0})
        refused = self.client.post("/api/v1/notifications/push/subscribe/", body, content_type="application/json")
        self.assertEqual((refused.status_code, refused.json()["code"]), (409, "push_disabled"))
        with push_settings():
            settings_body = self.client.get("/api/v1/notifications/push/").json()
            self.assertTrue(settings_body["enabled"])
            self.assertTrue(settings_body["public_key"])
            bad = {"endpoint": "https://example.test/steal", "keys": {"p256dh": p256dh, "auth": auth}}
            self.assertEqual(self.client.post("/api/v1/notifications/push/subscribe/", bad, content_type="application/json").status_code, 400)
            self.assertEqual(self.client.post("/api/v1/notifications/push/subscribe/", body, content_type="application/json").status_code, 201)
            self.assertEqual(self.client.post("/api/v1/notifications/push/subscribe/", body, content_type="application/json").status_code, 201)
        self.assertEqual(PushSubscription.objects.get().user, self.person)
        self.assertEqual(self.client.post("/api/v1/notifications/push/unsubscribe/", {"endpoint": PUSH_ENDPOINT}, content_type="application/json").status_code, 204)
        self.assertFalse(PushSubscription.objects.exists())

    def test_signed_out_requests_are_refused(self):
        self.client.logout()
        self.assertIn(self.client.get("/api/v1/notifications/").status_code, (401, 403))

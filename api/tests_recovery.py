import re
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.cache import cache
from unittest import mock

from django.test import TestCase
from django.utils import timezone
from django_otp.oath import TOTP
from django_otp.plugins.otp_totp.models import TOTPDevice

from api.recovery import RecoveryThrottle
from governance.models import ChangeRecord, PasswordResetCode, PersonProfile, SignInSession
from work.models import Priority, Task

User = get_user_model()
PASSWORD = "Old-Valid-" + "Pass-123"
NEW_PASSWORD = "Another-Valid-" + "Pass-987"


def code_of(device):
    totp = TOTP(device.bin_key, device.step, device.t0, device.digits, device.drift)
    return f"{totp.token():06d}"


def verify_then_reset(client, body):
    """The two steps of the form: verify the code, then set the password with the token it answers."""
    verify = {key: body[key] for key in ("method", "email", "token")}
    verified = client.post("/api/v1/auth/password-reset/verify/", verify, content_type="application/json")
    if verified.status_code != 200:
        return verified
    reset = {"reset_token": verified.json()["reset_token"], "new_password": body["new_password"]}
    return client.post("/api/v1/auth/password-reset/", reset, content_type="application/json")


class RecoveryTests(TestCase):
    def setUp(self):
        cache.clear()
        self.person = User.objects.create_user("dana", email="dana@luminaw.co", password=PASSWORD)
        Group.objects.get_or_create(name="os-development")[0].user_set.add(self.person)
        self.device = TOTPDevice.objects.create(user=self.person, name="Auth", confirmed=True)
        owners = Group.objects.get_or_create(name="os-owner")[0]
        self.owner = User.objects.create_user("owner", email="owner@luminaw.co", password=PASSWORD, first_name="Sam", last_name="Ríos")
        owners.user_set.add(self.owner)

    def reset(self, **overrides):
        body = {"method": "authenticator", "email": "Dana@luminaw.co", "token": code_of(self.device), "new_password": NEW_PASSWORD, **overrides}
        return verify_then_reset(self.client, body)

    def test_email_and_a_fresh_code_set_a_new_password_and_end_every_session(self):
        SignInSession.objects.create(user=self.person, session_key="old-session")
        response = self.reset()
        self.assertEqual(response.status_code, 200)
        self.person.refresh_from_db()
        self.assertTrue(self.person.check_password(NEW_PASSWORD))
        self.assertFalse(SignInSession.objects.filter(user=self.person).exists())
        self.assertIsNotNone(PersonProfile.objects.get(user=self.person).password_changed_at)
        self.assertTrue(ChangeRecord.objects.filter(actor=self.person, note__startswith="Password reset").exists())

    def test_a_wrong_code_or_an_unknown_email_answer_the_same(self):
        wrong = self.reset(token="000000" if code_of(self.device) != "000000" else "111111")
        unknown = self.reset(email="nobody@luminaw.co")
        self.assertEqual(wrong.status_code, 400)
        self.assertEqual(wrong.json(), unknown.json())
        self.assertEqual(wrong.json()["code"], "invalid_recovery")
        self.person.refresh_from_db()
        self.assertTrue(self.person.check_password(PASSWORD))

    def test_a_person_without_an_authenticator_cannot_reset(self):
        self.device.delete()
        self.assertEqual(self.reset(token="123456").json()["code"], "invalid_recovery")

    def test_a_weak_password_is_refused_only_after_the_code_is_checked(self):
        response = self.reset(new_password="123")
        self.assertEqual(response.status_code, 400)
        self.assertIn("new_password", response.json())

    def test_recovery_calls_are_limited_per_address(self):
        with mock.patch.object(RecoveryThrottle, "THROTTLE_RATES", {"recovery": "2/hour"}):
            codes = [self.reset(token="999999").status_code for _ in range(3)]
        self.assertEqual(codes, [400, 400, 429])

    def test_every_active_owner_is_listed_superusers_included(self):
        root = User.objects.create_superuser("root", email="root@luminaw.co", password=PASSWORD, first_name="Ana", last_name="Gómez")
        User.objects.create_user("gone", email="gone@luminaw.co", password=PASSWORD, is_active=False).groups.add(Group.objects.get(name="os-owner"))
        names = [owner["name"] for owner in self.client.get("/api/v1/auth/recovery/owners/").json()]
        self.assertEqual(names, ["Ana Gómez", "Sam Ríos"])
        self.assertNotIn(root.username, names)

    def test_the_owner_list_names_only_owners(self):
        response = self.client.get("/api/v1/auth/recovery/owners/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), [{"id": self.owner.pk, "name": "Sam Ríos"}])

    def test_a_reset_request_becomes_a_task_for_the_chosen_owner(self):
        body = {"owner": self.owner.pk, "reason": "authenticator", "name": "Dana Dev", "email": "dana@luminaw.co", "details": "New phone, the app is gone."}
        response = self.client.post("/api/v1/auth/recovery/requests/", body, content_type="application/json")
        self.assertEqual(response.status_code, 202)
        task = Task.objects.get(assignee=self.owner)
        self.assertEqual(task.priority, Priority.HIGH)
        self.assertIn("Lost the authenticator app", task.description)
        self.assertIn("New phone, the app is gone.", task.description)
        self.assertEqual(task.params, {"kind": "access_reset", "reason": "authenticator"})
        from django.core import mail

        self.assertEqual(mail.outbox[-1].to, ["owner@luminaw.co"])
        self.assertIn("New phone, the app is gone.", mail.outbox[-1].body)

    def test_a_reset_request_needs_an_owner_and_an_email_unless_the_email_is_what_was_lost(self):
        base = {"owner": self.owner.pk, "name": "Dana Dev", "details": "Locked out."}
        post = lambda body: self.client.post("/api/v1/auth/recovery/requests/", body, content_type="application/json")  # noqa: E731
        self.assertEqual(post({**base, "reason": "password"}).status_code, 400)
        self.assertEqual(post({**base, "reason": "email"}).status_code, 202)
        self.assertEqual(post({**base, "reason": "email", "owner": self.person.pk}).status_code, 400)
        self.assertEqual(Task.objects.count(), 1)


class EmailCodeRecoveryTests(TestCase):
    def setUp(self):
        cache.clear()
        self.person = User.objects.create_user("dana", email="dana@luminaw.co", password=PASSWORD)

    def ask_code(self, email="dana@luminaw.co"):
        return self.client.post("/api/v1/auth/password-reset/code/", {"email": email}, content_type="application/json")

    def reset(self, token, **overrides):
        body = {"method": "email", "email": "dana@luminaw.co", "token": token, "new_password": NEW_PASSWORD, **overrides}
        return verify_then_reset(self.client, body)

    def mailed_code(self):
        from django.core import mail

        return re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)

    def test_a_mailed_code_resets_the_password_once(self):
        from django.core import mail

        self.assertEqual(self.ask_code().status_code, 202)
        self.assertEqual(mail.outbox[-1].to, ["dana@luminaw.co"])
        code = self.mailed_code()
        self.assertFalse(PasswordResetCode.objects.filter(code_hash=code).exists())
        self.assertEqual(self.reset(code).status_code, 200)
        self.person.refresh_from_db()
        self.assertTrue(self.person.check_password(NEW_PASSWORD))
        self.assertEqual(self.reset(code, new_password="Third-Valid-" + "Pass-555").json()["code"], "invalid_recovery")

    def test_an_unknown_email_gets_the_same_answer_and_no_mail(self):
        from django.core import mail

        self.assertEqual(self.ask_code("nobody@luminaw.co").status_code, 202)
        self.assertEqual(len(mail.outbox), 0)

    def test_wrong_guesses_spend_the_code(self):
        self.ask_code()
        code = self.mailed_code()
        wrong = "000000" if code != "000000" else "111111"
        for _ in range(PasswordResetCode.MAX_ATTEMPTS):
            self.assertEqual(self.reset(wrong).status_code, 400)
        self.assertEqual(self.reset(code).json()["code"], "invalid_recovery")

    def test_an_expired_code_or_a_replaced_one_does_not_work(self):
        self.ask_code()
        first = self.mailed_code()
        self.ask_code()
        second = self.mailed_code()
        if first != second:
            self.assertEqual(self.reset(first).status_code, 400)
        PasswordResetCode.objects.update(expires_at=timezone.now() - timedelta(minutes=1))
        self.assertEqual(self.reset(second).status_code, 400)

    def test_an_authenticator_code_is_not_accepted_as_an_emailed_one(self):
        TOTPDevice.objects.create(user=self.person, name="Auth", confirmed=True)
        device = self.person.totpdevice_set.get()
        self.assertEqual(self.reset(code_of(device)).status_code, 400)


class ResetTokenTests(TestCase):
    def setUp(self):
        cache.clear()
        self.person = User.objects.create_user("dana", email="dana@luminaw.co", password=PASSWORD)
        self.device = TOTPDevice.objects.create(user=self.person, name="Auth", confirmed=True)

    def token(self):
        body = {"method": "authenticator", "email": "dana@luminaw.co", "token": code_of(self.device)}
        return self.client.post("/api/v1/auth/password-reset/verify/", body, content_type="application/json").json()["reset_token"]

    def set_password(self, token, password=NEW_PASSWORD):
        body = {"reset_token": token, "new_password": password}
        return self.client.post("/api/v1/auth/password-reset/", body, content_type="application/json")

    def test_a_reset_token_changes_the_password_only_once(self):
        token = self.token()
        self.assertEqual(self.set_password(token).status_code, 200)
        again = self.set_password(token, "Third-Valid-" + "Pass-555")
        self.assertEqual(again.json()["code"], "reset_expired")

    def test_a_forged_or_old_token_is_refused(self):
        self.assertEqual(self.set_password("forged").json()["code"], "reset_expired")
        token = self.token()
        with mock.patch("api.recovery.RESET_MAX_AGE", -1):
            self.assertEqual(self.set_password(token).json()["code"], "reset_expired")
        self.person.refresh_from_db()
        self.assertTrue(self.person.check_password(PASSWORD))

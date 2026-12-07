"""Fictitious local and dev data (environment standard): never real people, never in stg or prod."""
import base64
import os

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django_otp.plugins.otp_totp.models import TOTPDevice

from os_ui.seed_data import seed_all


class Command(BaseCommand):
    help = "Load the fictitious owner, the portfolio catalogue and the office agents into a local or dev database. Idempotent."

    def handle(self, *args, **options):
        if settings.APP_ENV not in {"local", "dev"}:
            raise CommandError("seed only runs in local and dev.")
        email = os.environ.get("SEED_OWNER_EMAIL", "").strip()
        password = os.environ.get("SEED_OWNER_PASSWORD", "")
        totp_key = os.environ.get("SEED_OWNER_TOTP_KEY", "").strip().replace(" ", "").upper()
        if not (email and password):
            raise CommandError("SEED_OWNER_EMAIL and SEED_OWNER_PASSWORD are required.")
        hex_key = None
        if totp_key:
            try:
                hex_key = base64.b32decode(totp_key + "=" * (-len(totp_key) % 8)).hex()
            except ValueError as exc:
                raise CommandError("SEED_OWNER_TOTP_KEY must be base32.") from exc

        user_model = get_user_model()
        owner, created = user_model.objects.get_or_create(
            username=email.split("@")[0],
            defaults={"email": email, "first_name": "Owner", "last_name": "Local"},
        )
        owner.email = email
        owner.is_staff = True
        owner.is_superuser = True
        owner.set_password(password)
        owner.save()
        owner.groups.add(Group.objects.get_or_create(name="os-owner")[0])
        # Without a key the owner enrolls their own authenticator at the first sign-in (the app shows the QR);
        # a device they enrolled is never touched here.
        if hex_key:
            TOTPDevice.objects.update_or_create(
                user=owner, name="Seed authenticator", defaults={"key": hex_key, "confirmed": True}
            )
        call_command("load_portfolio_data", verbosity=0)
        call_command("seed_office_agents", owner=owner.username, verbosity=0)
        seed_all(owner)
        self.stdout.write(f"{'Created' if created else 'Updated'} the owner {email} and loaded the catalogue.")

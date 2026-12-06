from datetime import timedelta

from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from os_ui.models import AuditEvent

# LW-STD-IPI IPI-LOS-09 keeps access logs for at least one year.
MINIMUM_DAYS = 365


class Command(BaseCommand):
    help = "Delete audit events older than the retention period (365 days by default, never less). Run daily by cron."

    def add_arguments(self, parser):
        parser.add_argument("--days", type=int, default=MINIMUM_DAYS)

    def handle(self, *args, **options):
        days = options["days"]
        if days < MINIMUM_DAYS:
            raise CommandError(f"Retention must be at least {MINIMUM_DAYS} days.")
        cutoff = timezone.now() - timedelta(days=days)
        deleted, _ = AuditEvent.objects.filter(created_at__lt=cutoff).delete()
        self.stdout.write(f"Deleted {deleted} audit event(s) older than {days} days.")

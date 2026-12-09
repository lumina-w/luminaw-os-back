"""Point seeded sources at product stacks running next to this one (local and dev only).

A product joins the `os-net` network as `<slug>-api` (mikairo-back's docker-compose.os.yml
does it). When that alias resolves and is in INTEGRATIONS_ALLOWED_HOSTS, its source stops
being a seeded replica: the replica rows go, the URLs move to the alias, and the next
scheduler tick (or `sync_integrations`) pulls the real local producer. A source already on
its alias is left alone, so the compose `migrate` service can run this on every `up`.
"""
import socket

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from integrations.models import (
    ActivityDaily, AlertNotice, CommercialEvent, ExternalAccount, MetricSnapshot, ProductCatalog, ProductProfile,
    ProductSource, SyncRun,
)

PORT = 8000
REPLICA_MODELS = (
    CommercialEvent, ActivityDaily, MetricSnapshot, ProductCatalog, ProductProfile, SyncRun, AlertNotice, ExternalAccount,
)


def local_urls(source):
    host = f"{source.slug}-api"
    base = f"http://{host}:{PORT}/internal"
    catalog = f"{base}/catalog/v1" if source.catalog_base_url else ""
    return host, f"{base}/commercial/v1", catalog


def resolves(host):
    try:
        socket.getaddrinfo(host, PORT)
    except OSError:
        return False
    return True


class Command(BaseCommand):
    help = "Switch seeded sources to the local product stacks that answer on os-net. Local and dev only."

    def handle(self, *args, **options):
        if settings.APP_ENV not in {"local", "dev"}:
            raise CommandError("connect_local_producers only runs in local and dev.")
        for source in ProductSource.objects.order_by("slug"):
            host, base_url, catalog_url = local_urls(source)
            if source.base_url == base_url:
                self.stdout.write(f"{source.slug}: already on {host}.")
            elif not resolves(host):
                self.stdout.write(f"{source.slug}: no {host} on os-net, keeping the seeded replica.")
            elif host not in settings.INTEGRATIONS_ALLOWED_HOSTS:
                self.stdout.write(f"{source.slug}: {host} answers but is not in INTEGRATIONS_ALLOWED_HOSTS.")
            else:
                connect(source, base_url, catalog_url)
                self.stdout.write(f"{source.slug}: connected to {host}; the next sync pulls it.")


@transaction.atomic
def connect(source, base_url, catalog_url):
    for model in REPLICA_MODELS:
        model.objects.filter(source=source).delete()
    ProductSource.objects.filter(pk=source.pk).update(
        base_url=base_url, catalog_base_url=catalog_url, enabled=True,
        environment="", contract_version="", capabilities=[], meta_checked_at=None,
        event_cursor="", accounts_watermark=None, activity_through=None, full_cursor="", full_started_at=None,
        reconcile_requested=True, consecutive_failures=0, circuit_open_until=None, lease_until=None, lease_owner="",
    )

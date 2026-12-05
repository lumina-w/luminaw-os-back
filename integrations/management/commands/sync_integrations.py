from django.core.management.base import BaseCommand, CommandError

from integrations.client import ProducerClient
from integrations.metrics import compute_metrics
from integrations.models import ProductSource
from integrations.scheduler import run_due
from integrations.sync import SourceBusy, enabled_sources, leased, reconcile_full, refresh_meta, sync_activity, sync_catalog, sync_events, sync_incremental, sync_profile

JOBS = {
    "meta": refresh_meta,
    "events": sync_events,
    "incremental": sync_incremental,
    "full": reconcile_full,
    "activity": sync_activity,
    "profile": sync_profile,
    "catalog": sync_catalog,
}


class Command(BaseCommand):
    help = "Pull product data into the integrations replica. `due` is what the cron service runs every 5 minutes."

    def add_arguments(self, parser):
        parser.add_argument("job", choices=["due", *JOBS, "metrics"])
        parser.add_argument("--source", help="Slug of one source; it runs even when disabled. Default: every enabled source.")
        parser.add_argument("--from-start", action="store_true", help="With `events`: forget the cursor and replay every retained event (idempotent).")

    def handle(self, *args, job, source=None, from_start=False, **options):
        if job == "due":
            if source or from_start:
                raise CommandError("`due` takes no other option.")
            run_due()
            return
        if from_start and job != "events":
            raise CommandError("--from-start only applies to `events`.")
        sources = ProductSource.objects.filter(slug=source) if source else enabled_sources()
        if source and not sources.exists():
            raise CommandError(f"No source with slug {source!r}.")
        failed = []
        for item in sources:
            try:
                with leased(item):
                    if from_start:
                        item.event_cursor = ""
                        item.save(update_fields=["event_cursor"])
                    if job == "metrics":
                        compute_metrics(item)
                    else:
                        with ProducerClient(item) as client:
                            JOBS[job](item, client)
            except SourceBusy:
                failed.append(f"{item.slug} (busy: another run holds it)")
                continue
            except Exception as exc:
                failed.append(f"{item.slug} ({getattr(exc, 'code', type(exc).__name__)})")
                continue
            self.stdout.write(f"{item.slug}: {job} succeeded")
        if failed:
            raise CommandError(f"{job} failed for {', '.join(failed)}; see the sync runs.")

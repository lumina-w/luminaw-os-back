from django.shortcuts import render
from django.utils import timezone
from django.utils.translation import gettext as _

from os_ui.roles import Role, role_required
from os_ui.views import page_context

from integrations.models import ProductSource, SyncKind, SyncRun
from integrations.scheduler import last_run
from integrations.selectors import Health, source_health

STATUS_KINDS = [SyncKind.EVENTS, SyncKind.INCREMENTAL, SyncKind.FULL, SyncKind.ACTIVITY, SyncKind.METRICS]


def _latest_metrics(source):
    latest = {}
    for snapshot in source.metrics.order_by("metric", "-date"):
        latest.setdefault(snapshot.metric, snapshot)
    return list(latest.values())


@role_required(Role.ADMIN)
def integration_status(request):
    """Read-only operational view. It reads the replica only and never calls a producer (IPI-SYNC-05)."""
    now = timezone.now()
    sources = []
    for source in ProductSource.objects.all():
        full = last_run(source, SyncKind.FULL, SyncRun.Status.SUCCEEDED)
        health = source_health(source, now)
        sources.append({
            "source": source,
            "health": health,
            "stale": health["stale"],
            "circuit_open": health["state"] == Health.CIRCUIT_OPEN,
            "last_success": [(kind.label, last_run(source, kind, SyncRun.Status.SUCCEEDED)) for kind in STATUS_KINDS],
            "drift": full.drift_count if full else None,
            "last_failure": source.runs.filter(status=SyncRun.Status.FAILED).first(),
            "metrics": _latest_metrics(source),
        })
    data = page_context(_("Integrations"))
    data.update({"sources": sources, "runs": SyncRun.objects.select_related("source")[:25]})
    return render(request, "pages/integrations.html", data)

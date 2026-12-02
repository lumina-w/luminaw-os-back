from django.shortcuts import render
from django.utils import timezone

from os_ui.roles import Role, role_required
from os_ui.views import page_context

from .models import ProductSource, SyncKind, SyncRun
from .scheduler import is_stale, last_run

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
        sources.append({
            "source": source,
            "stale": source.enabled and is_stale(source, now),
            "circuit_open": bool(source.circuit_open_until and source.circuit_open_until > now),
            "last_success": [(kind.label, last_run(source, kind, SyncRun.Status.SUCCEEDED)) for kind in STATUS_KINDS],
            "drift": full.drift_count if full else None,
            "last_failure": source.runs.filter(status=SyncRun.Status.FAILED).first(),
            "metrics": _latest_metrics(source),
        })
    data = page_context("Integrations")
    data.update({"sources": sources, "runs": SyncRun.objects.select_related("source")[:25]})
    return render(request, "pages/integrations.html", data)

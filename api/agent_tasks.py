"""Agent work asked for from the API: queued on PostgreSQL, run inline on the local SQLite database."""

from django.db import connection
from rest_framework import status
from rest_framework.response import Response

from work import engine

from api.errors import AGENT_FALLBACK, public_detail


def run_or_queue(task, **extra):
    if connection.vendor == "postgresql":
        return Response({"task": task.pk, "queued": True, **extra}, status=status.HTTP_202_ACCEPTED)
    run = engine.execute(task.pk)
    task.refresh_from_db()
    error = public_detail(run.error, AGENT_FALLBACK) if run and run.error else ""
    return Response({"task": task.pk, "queued": False, "status": task.status, "error": error, **extra})

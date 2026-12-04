"""Orchestrator plans, product issue drafts, the daily briefing and the knowledge index (stage 1.6)."""

import logging

from django.db import connection
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from governance.access import access_for
from governance.audit import record
from governance.models import ChangeRecord
from governance.roles import Section
from hub import github
from orchestration import actions, knowledge, orchestrator
from orchestration.claude import AgentRunError
from orchestration.models import Briefing, KnowledgeDocument
from orchestration.tasks import plan_objective
from work.engine import TaskStateError
from work.models import Objective, Task

from .office import OfficeReader
from .permissions import IsOwner, IsVerifiedOSUser
from .work import ObjectiveSerializer, TaskDetailSerializer

logger = logging.getLogger(__name__)


def _queue_available():
    return connection.vendor == "postgresql"


@extend_schema(tags=["orchestration"], request=None, responses=ObjectiveSerializer)
@api_view(["POST"])
@permission_classes([IsOwner])
def propose_plan(request, pk):
    """Ask the orchestrator for a plan. Queued on PostgreSQL (answer 202); run inline elsewhere (local SQLite)."""
    objective = Objective.objects.filter(pk=pk).first()
    if objective is None:
        return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
    if _queue_available():
        plan_objective.defer(objective_id=objective.pk, user_id=request.user.pk)
        return Response({"queued": True}, status=status.HTTP_202_ACCEPTED)
    try:
        orchestrator.propose(objective, request.user)
    except (AgentRunError, TaskStateError) as exc:
        return Response({"detail": str(exc), "code": "agent_unavailable"}, status=status.HTTP_409_CONFLICT)
    record(request.user, ChangeRecord.Action.UPDATE, "objectives", instance=objective, object_label=objective.title, note="Plan proposed by the orchestrator")
    return Response(ObjectiveSerializer(objective).data)


@extend_schema(tags=["orchestration"], request=None, responses=OpenApiTypes.OBJECT)
@api_view(["POST"])
@permission_classes([IsOwner])
def approve_plan(request, pk):
    objective = Objective.objects.filter(pk=pk).first()
    if objective is None:
        return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
    try:
        created, dispatched = orchestrator.approve(objective, request.user)
    except TaskStateError as exc:
        return Response({"detail": str(exc), "code": "invalid_state"}, status=status.HTTP_409_CONFLICT)
    record(request.user, ChangeRecord.Action.APPROVE, "objectives", instance=objective, object_label=objective.title, note=f"Plan approved: {len(created)} tasks, {len(dispatched)} dispatched")
    objective.refresh_from_db()
    return Response({"objective": ObjectiveSerializer(objective).data, "tasks": len(created), "dispatched": [task.pk for task in dispatched]})


@extend_schema(tags=["orchestration"], request=None, responses=TaskDetailSerializer)
@api_view(["POST"])
@permission_classes([IsOwner])
def publish_issue(request, pk):
    """Open the GitHub issue the product agent drafted for this task."""
    task = Task.objects.filter(pk=pk).first()
    draft = (task.result or {}).get("draft") if task else None
    if task is None or not draft:
        return Response({"detail": "This task has no issue draft.", "code": "no_draft"}, status=status.HTTP_409_CONFLICT)
    if task.result.get("published"):
        return Response({"detail": "The issue was already published.", "code": "published"}, status=status.HTTP_409_CONFLICT)
    if not github.configured():
        return Response({"detail": "The GitHub App is not configured.", "code": "github"}, status=status.HTTP_409_CONFLICT)
    criteria = "\n".join(f"- [ ] {line}" for line in draft["acceptance_criteria"])
    body = f"{draft['body']}\n\n## Acceptance criteria\n\n{criteria}\n\nLúmina OS task #{task.pk}"
    try:
        with github.GitHubClient() as client:
            issue = client.create_issue(task.result["repository"], draft["title"], body)
    except github.GitHubError as exc:
        return Response({"detail": str(exc), "code": "github_error"}, status=status.HTTP_502_BAD_GATEWAY)
    task.result = {**task.result, "published": issue["html_url"]}
    task.evidence = list(task.evidence) + [{"label": f"Issue #{issue['number']}", "url": issue["html_url"]}]
    task.save(update_fields=["result", "evidence", "updated_at"])
    record(request.user, ChangeRecord.Action.CREATE, "github-issues", instance=task, object_label=draft["title"], note=issue["html_url"])
    return Response(TaskDetailSerializer(task, context={"request": request}).data)


class BriefingSerializer(serializers.ModelSerializer):
    written_by_agent = serializers.SerializerMethodField()

    class Meta:
        model = Briefing
        fields = ["id", "date", "summary", "facts", "emailed_to", "written_by_agent", "created_at"]
        read_only_fields = fields

    def get_written_by_agent(self, obj) -> bool:
        return obj.run_id is not None


@extend_schema(tags=["orchestration"], responses=BriefingSerializer(many=True))
@api_view(["GET"])
@permission_classes([OfficeReader])
def briefings(request):
    return Response(BriefingSerializer(Briefing.objects.all()[:30], many=True).data)


@extend_schema(tags=["orchestration"], request=None, responses=BriefingSerializer)
@api_view(["POST"])
@permission_classes([IsOwner])
def compose_briefing(request):
    """Write today's briefing now (it is also written every morning)."""
    return Response(BriefingSerializer(actions.compose_briefing()).data, status=status.HTTP_201_CREATED)


class KnowledgeReader(IsVerifiedOSUser):
    def has_permission(self, request, view):
        return super().has_permission(request, view) and access_for(request.user).can_see(Section.TECHNICAL)


@extend_schema(tags=["orchestration"], parameters=[OpenApiParameter("q", str)], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([KnowledgeReader])
def knowledge_index(request):
    """The indexed documents by repository, or the documents matching ?q= with a snippet."""
    query = request.query_params.get("q", "").strip()
    if query:
        rows = []
        for doc in knowledge.search(query):
            at = doc.content.lower().find(query.split()[0].lower())
            start = max(at - 120, 0) if at >= 0 else 0
            rows.append({"repository": doc.repository, "path": doc.path, "kind": doc.kind, "title": doc.title, "snippet": doc.content[start : start + 360]})
        return Response({"query": query, "results": rows})
    sources = {}
    for doc in KnowledgeDocument.objects.only("repository", "path", "kind", "title", "indexed_at"):
        source = sources.setdefault(doc.repository, {"repository": doc.repository, "kind": doc.kind, "documents": 0, "indexed_at": doc.indexed_at})
        source["documents"] += 1
        source["indexed_at"] = max(source["indexed_at"], doc.indexed_at)
    return Response({"sources": sorted(sources.values(), key=lambda item: item["repository"])})


@extend_schema(tags=["orchestration"], request=None, responses=OpenApiTypes.OBJECT)
@api_view(["POST"])
@permission_classes([IsOwner])
def refresh_knowledge(request):
    written = knowledge.index()
    if written is None:
        return Response({"detail": "The GitHub App is not configured.", "code": "github"}, status=status.HTTP_409_CONFLICT)
    return Response({"documents_written": written})

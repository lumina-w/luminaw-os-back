"""Business knowledge (Phase 4). Every member reads and searches the entries of their products and the company-wide
ones, and may ask the knowledge agent; the owner writes manual entries, marks reviews and rebuilds the index."""

from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from governance.access import access_for
from governance.audit import record
from governance.models import ChangeRecord
from knowledgebase import actions, services
from knowledgebase.models import Entry, Question
from orchestration import claude

from api.errors import AGENT_FALLBACK, public_detail
from api.permissions import IsVerifiedOSUser

SAFE = ("GET", "HEAD", "OPTIONS")


class KnowledgePermission(IsVerifiedOSUser):
    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        return request.method in SAFE or access_for(request.user).is_owner


def visible_entries(request):
    return access_for(request.user).scope(Entry.objects.all(), field="product", include_unassigned=True)


class EntrySerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    owner_name = serializers.SerializerMethodField()
    review_due = serializers.DateField(read_only=True)

    class Meta:
        model = Entry
        fields = [
            "id", "ref", "source", "kind", "title", "url", "content", "product", "product_name", "owner", "owner_name",
            "source_updated_at", "reviewed_at", "review_every_days", "review_due", "indexed_at",
        ]
        read_only_fields = ["ref", "source", "source_updated_at", "reviewed_at", "indexed_at"]

    def get_owner_name(self, obj) -> str | None:
        return (obj.owner.get_full_name() or obj.owner.username) if obj.owner_id else None


class EntryListSerializer(EntrySerializer):
    class Meta(EntrySerializer.Meta):
        fields = [field for field in EntrySerializer.Meta.fields if field != "content"]


@extend_schema(tags=["knowledge"], parameters=[OpenApiParameter("kind", str), OpenApiParameter("stale", bool)])
class EntryViewSet(viewsets.ModelViewSet):
    permission_classes = [KnowledgePermission]
    queryset = Entry.objects.all()
    resource = "knowledge"

    def get_serializer_class(self):
        return EntryListSerializer if self.action == "list" else EntrySerializer

    def get_queryset(self):
        queryset = visible_entries(self.request).select_related("product", "owner")
        kind = self.request.query_params.get("kind", "")
        return queryset.filter(kind=kind) if kind else queryset

    def list(self, request, *args, **kwargs):
        entries = list(self.get_queryset())
        if request.query_params.get("stale") == "true":
            due = {entry.pk for entry in services.stale()}
            entries = [entry for entry in entries if entry.pk in due]
        return Response(self.get_serializer(entries, many=True).data)

    def perform_create(self, serializer):
        entry = serializer.save(source=Entry.Source.MANUAL, ref="manual:pending")
        entry.ref = f"manual:{entry.pk}"
        entry.save(update_fields=["ref"])
        services.index_entry(entry)
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=entry, object_label=entry.title, after=EntryListSerializer(entry).data, product_id=entry.product_id)

    def perform_update(self, serializer):
        entry = serializer.instance
        if entry.source != Entry.Source.MANUAL and set(serializer.validated_data) - {"owner", "review_every_days", "product"}:
            raise serializers.ValidationError("A synced entry changes at its source; here only its owner, product and review frequency.")
        before = EntryListSerializer(entry).data
        entry = serializer.save()
        services.index_entry(entry)
        record(self.request.user, ChangeRecord.Action.UPDATE, self.resource, instance=entry, object_label=entry.title, before=before, after=EntryListSerializer(entry).data, product_id=entry.product_id)

    def perform_destroy(self, instance):
        if instance.source != Entry.Source.MANUAL:
            raise serializers.ValidationError("A synced entry is removed at its source.")
        pk, title, product_id = instance.pk, instance.title, instance.product_id
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, self.resource, object_id=pk, object_label=title, product_id=product_id)

    @extend_schema(request=None, responses=EntrySerializer)
    @action(detail=True, methods=["post"])
    def reviewed(self, request, pk=None):
        entry = services.mark_reviewed(self.get_object())
        record(request.user, ChangeRecord.Action.UPDATE, self.resource, instance=entry, object_label=entry.title, product_id=entry.product_id, note="Reviewed")
        return Response(EntrySerializer(entry).data)

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=False, methods=["post"])
    def sync(self, request):
        return Response(services.sync())


@extend_schema(tags=["knowledge"], parameters=[OpenApiParameter("q", str, required=True)], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([KnowledgePermission])
def knowledge_search(request):
    """Ranked passages for a query, from the entries the person may read."""
    query = request.query_params.get("q", "").strip()
    if not query:
        return Response([])
    return Response(
        [
            {"entry": chunk.entry_id, "title": chunk.entry.title, "kind": chunk.entry.kind, "url": chunk.entry.url, "chunk": chunk.pk, "text": chunk.text[:600], "score": score}
            for chunk, score in services.search(query, visible_entries(request), limit=20)
        ]
    )


class AskSerializer(serializers.Serializer):
    question = serializers.CharField(max_length=1000)


class QuestionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Question
        fields = ["id", "question", "answer", "citations", "answered", "created_at"]




@extend_schema(tags=["knowledge"], request=AskSerializer, responses=QuestionSerializer)
@api_view(["POST"])
@permission_classes([IsVerifiedOSUser])
def knowledge_ask(request):
    """The knowledge agent answers from the entries the person may read, citing them."""
    data = AskSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    try:
        question = actions.ask(data.validated_data["question"], request.user, visible_entries(request))
    except claude.AgentRunError as exc:
        return Response({"detail": public_detail(exc, AGENT_FALLBACK), "code": "agent_error"}, status=status.HTTP_409_CONFLICT)
    return Response(QuestionSerializer(question).data, status=status.HTTP_201_CREATED)

"""Security and compliance (stage 3.3). The owner writes and decides; the owner and read-only users read."""

from django.db.models import Count
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from governance.audit import record
from governance.models import ChangeRecord
from hub.github import GitHubError
from infra.models import Alert, Credential
from security import services
from security.models import (
    AccessReview,
    AccessReviewItem,
    DependencyRule,
    LegalNotice,
    PersonalDataRecord,
    SecretRotation,
    SecurityAudit,
    SecurityPolicy,
    Vulnerability,
)
from work.engine import TaskStateError

from api.errors import conflict, github_failed
from api.platform import AuditedViewSet, PlatformPermission

PRODUCT = OpenApiParameter("product", int)


def _name(user):
    return (user.get_full_name() or user.username) if user else None


def _audited_move(view, request, item, change, note, code):
    before = view.get_serializer(item).data
    try:
        change(item)
    except TaskStateError as exc:
        return conflict(exc, code)
    item.refresh_from_db()
    after = view.get_serializer(item).data
    record(request.user, ChangeRecord.Action.UPDATE, view.resource, instance=item, before=before, after=after, product_id=getattr(item, "product_id", None), note=note)
    return Response(after)


class PolicySerializer(serializers.ModelSerializer):
    class Meta:
        model = SecurityPolicy
        fields = ["critical_days", "high_days", "medium_days", "low_days", "access_review_every_days", "updated_at"]
        read_only_fields = ["updated_at"]

    def validate(self, attrs):
        for field, value in attrs.items():
            if field != "updated_at" and value < 1:
                raise serializers.ValidationError({field: "At least one day."})
        return attrs


@extend_schema(tags=["security"], request=PolicySerializer, responses=PolicySerializer, methods=["GET", "PATCH"])
@api_view(["GET", "PATCH"])
@permission_classes([PlatformPermission])
def policy(request):
    current = SecurityPolicy.current()
    if request.method == "GET":
        return Response(PolicySerializer(current).data)
    before = PolicySerializer(current).data
    serializer = PolicySerializer(current, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    record(request.user, ChangeRecord.Action.UPDATE, "security_policy", instance=current, object_label="Security policy", before=before, after=serializer.data)
    return Response(serializer.data)


class VulnerabilitySerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    repository_name = serializers.CharField(source="repository.full_name", read_only=True, default=None)
    owner_name = serializers.SerializerMethodField()
    overdue = serializers.SerializerMethodField()
    due_on = serializers.DateField(required=False)

    class Meta:
        model = Vulnerability
        fields = [
            "id", "source", "audit", "product", "product_name", "repository", "repository_name", "title", "detail", "url", "severity", "status",
            "owner", "owner_name", "due_on", "overdue", "task", "resolution", "opened_at", "closed_at",
        ]
        read_only_fields = ["source", "status", "task", "resolution", "opened_at", "closed_at"]

    def get_owner_name(self, obj) -> str | None:
        return _name(obj.owner)

    def get_overdue(self, obj) -> bool:
        return obj.status not in Vulnerability.CLOSED and obj.due_on < timezone.localdate()


class ResolutionSerializer(serializers.Serializer):
    resolution = serializers.CharField(allow_blank=True, required=False, default="")


@extend_schema(tags=["security"], parameters=[PRODUCT, OpenApiParameter("status", str), OpenApiParameter("open", bool)])
class VulnerabilityViewSet(AuditedViewSet):
    serializer_class = VulnerabilitySerializer
    resource = "vulnerabilities"
    label_field = "title"

    def get_queryset(self):
        queryset = self.filter_product(Vulnerability.objects.select_related("product", "repository", "owner"))
        if self.request.query_params.get("status"):
            queryset = queryset.filter(status=self.request.query_params["status"])
        if self.request.query_params.get("open") == "true":
            queryset = queryset.exclude(status__in=Vulnerability.CLOSED)
        return queryset

    def perform_create(self, serializer):
        data = dict(serializer.validated_data)
        due = data.pop("due_on", None)
        item = services.open_vulnerability(**data)
        if due:
            item.due_on = due
            item.save(update_fields=["due_on"])
        serializer.instance = item
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=item, after=self.get_serializer(item).data, product_id=item.product_id)

    @extend_schema(request=None, responses=VulnerabilitySerializer)
    @action(detail=True, methods=["post"])
    def start(self, request, pk=None):
        return _audited_move(self, request, self.get_object(), lambda item: services.start_fix(item, request.user), "Fix started", "vulnerability_state")

    def _close(self, request, status_value, note):
        data = ResolutionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        return _audited_move(self, request, self.get_object(), lambda item: services.close(item, status_value, data.validated_data["resolution"]), note, "vulnerability_state")

    @extend_schema(request=ResolutionSerializer, responses=VulnerabilitySerializer)
    @action(detail=True, methods=["post"])
    def fixed(self, request, pk=None):
        return self._close(request, Vulnerability.Status.FIXED, "Fixed")

    @extend_schema(request=ResolutionSerializer, responses=VulnerabilitySerializer)
    @action(detail=True, methods=["post"], url_path="accept-risk")
    def accept_risk(self, request, pk=None):
        return self._close(request, Vulnerability.Status.ACCEPTED, "Risk accepted")

    @extend_schema(request=ResolutionSerializer, responses=VulnerabilitySerializer)
    @action(detail=True, methods=["post"], url_path="false-positive")
    def false_positive(self, request, pk=None):
        return self._close(request, Vulnerability.Status.FALSE_POSITIVE, "False positive")


class AuditSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    repository_name = serializers.CharField(source="repository.full_name", read_only=True, default=None)
    requested_by_name = serializers.SerializerMethodField()
    findings = serializers.SerializerMethodField()

    class Meta:
        model = SecurityAudit
        fields = [
            "id", "kind", "product", "product_name", "repository", "repository_name", "target_url", "scope", "status", "task", "issue_url",
            "summary", "report_url", "findings", "requested_by_name", "created_at", "completed_at",
        ]
        read_only_fields = ["status", "task", "issue_url", "summary", "report_url", "created_at", "completed_at"]

    def get_requested_by_name(self, obj) -> str | None:
        return _name(obj.requested_by)

    def get_findings(self, obj) -> int:
        return obj.findings.count()

    def validate(self, attrs):
        if attrs.get("kind") == SecurityAudit.Kind.DAST and not attrs.get("target_url"):
            raise serializers.ValidationError({"target_url": "A DAST run needs the URL it probes."})
        if attrs.get("kind") == SecurityAudit.Kind.SAST and not attrs.get("repository"):
            raise serializers.ValidationError({"repository": "A SAST run needs a repository."})
        return attrs


class CompleteAuditSerializer(serializers.Serializer):
    summary = serializers.CharField()
    report_url = serializers.URLField(required=False, allow_blank=True, default="")


@extend_schema(tags=["security"], parameters=[PRODUCT])
class SecurityAuditViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = AuditSerializer
    permission_classes = [PlatformPermission]
    resource = "security_audits"

    def get_queryset(self):
        queryset = SecurityAudit.objects.select_related("product", "repository", "requested_by")
        product = self.request.query_params.get("product", "")
        return queryset.filter(product_id=int(product)) if product.isdigit() else queryset

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        if data.get("repository") and not data.get("product"):
            data["product"] = data["repository"].product
        audit = SecurityAudit.objects.create(requested_by=request.user, **data)
        try:
            services.request_audit(audit, request.user)
        except TaskStateError as exc:
            return conflict(exc, "agent_blocked")
        except GitHubError as exc:
            return github_failed(exc)
        body = self.get_serializer(audit).data
        record(request.user, ChangeRecord.Action.CREATE, self.resource, instance=audit, object_label=str(audit)[:200], after=body, product_id=audit.product_id)
        return Response(body, status=status.HTTP_201_CREATED)

    @extend_schema(request=CompleteAuditSerializer, responses=AuditSerializer)
    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        data = CompleteAuditSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        return _audited_move(self, request, self.get_object(), lambda audit: services.complete_audit(audit, data.validated_data["summary"], data.validated_data["report_url"]), "Completed", "audit_state")

    @extend_schema(request=None, responses=AuditSerializer)
    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        return _audited_move(self, request, self.get_object(), services.cancel_audit, "Cancelled", "audit_state")


class DependencyRuleSerializer(serializers.ModelSerializer):
    class Meta:
        model = DependencyRule
        fields = ["id", "package", "kind", "minimum_version", "reason", "active"]

    def validate(self, attrs):
        kind = attrs.get("kind", getattr(self.instance, "kind", ""))
        minimum = attrs.get("minimum_version", getattr(self.instance, "minimum_version", ""))
        if kind == DependencyRule.Kind.MINIMUM and not minimum:
            raise serializers.ValidationError({"minimum_version": "A minimum version rule needs the version."})
        return attrs


@extend_schema(tags=["security"])
class DependencyRuleViewSet(AuditedViewSet):
    serializer_class = DependencyRuleSerializer
    resource = "dependency_rules"
    label_field = "package"
    queryset = DependencyRule.objects.all()

    @extend_schema(responses=OpenApiTypes.OBJECT)
    @action(detail=False, methods=["get"])
    def violations(self, request):
        return Response(services.policy_violations())


class ReviewItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = AccessReviewItem
        fields = ["id", "subject", "subject_id", "label", "access", "last_seen_at", "decision", "note"]
        read_only_fields = ["subject", "subject_id", "label", "access", "last_seen_at"]


class AccessReviewSerializer(serializers.ModelSerializer):
    started_by_name = serializers.SerializerMethodField()
    items = ReviewItemSerializer(many=True, read_only=True)
    pending = serializers.SerializerMethodField()

    class Meta:
        model = AccessReview
        fields = ["id", "status", "started_by_name", "started_at", "completed_at", "pending", "items"]

    def get_started_by_name(self, obj) -> str | None:
        return _name(obj.started_by)

    def get_pending(self, obj) -> int:
        return sum(item.decision == AccessReviewItem.Decision.PENDING for item in obj.items.all())


@extend_schema(tags=["security"])
class AccessReviewViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    serializer_class = AccessReviewSerializer
    permission_classes = [PlatformPermission]
    resource = "access_reviews"

    def get_queryset(self):
        return AccessReview.objects.select_related("started_by").prefetch_related("items")

    @extend_schema(request=None, responses=AccessReviewSerializer)
    def create(self, request):
        try:
            review = services.start_review(request.user)
        except TaskStateError as exc:
            return conflict(exc, "review_state")
        record(request.user, ChangeRecord.Action.CREATE, self.resource, instance=review, object_label=f"Access review {review.pk}")
        return Response(self.get_serializer(self.get_queryset().get(pk=review.pk)).data, status=status.HTTP_201_CREATED)

    @extend_schema(request=None, responses=AccessReviewSerializer)
    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        review = self.get_object()
        try:
            services.complete_review(review)
        except TaskStateError as exc:
            return conflict(exc, "review_state")
        revoked = [f"{item.subject}:{item.label}" for item in review.items.filter(decision=AccessReviewItem.Decision.REVOKE)]
        record(request.user, ChangeRecord.Action.UPDATE, self.resource, instance=review, object_label=f"Access review {review.pk}", after={"revoked": revoked}, note="Completed")
        return Response(self.get_serializer(self.get_queryset().get(pk=review.pk)).data)


@extend_schema(tags=["security"])
class AccessReviewItemViewSet(mixins.UpdateModelMixin, viewsets.GenericViewSet):
    serializer_class = ReviewItemSerializer
    permission_classes = [PlatformPermission]
    http_method_names = ["patch", "options"]
    queryset = AccessReviewItem.objects.select_related("review")

    def update(self, request, *args, **kwargs):
        item = self.get_object()
        serializer = self.get_serializer(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        try:
            services.decide_item(item, serializer.validated_data.get("decision", item.decision), serializer.validated_data.get("note", item.note))
        except TaskStateError as exc:
            return conflict(exc, "review_state")
        return Response(self.get_serializer(item).data)


class RotationSerializer(serializers.ModelSerializer):
    credential_name = serializers.CharField(source="credential.name", read_only=True)
    requested_by_name = serializers.SerializerMethodField()
    completed_by_name = serializers.SerializerMethodField()

    class Meta:
        model = SecretRotation
        fields = ["id", "credential", "credential_name", "status", "task", "note", "requested_by_name", "requested_at", "completed_by_name", "completed_at"]
        read_only_fields = ["status", "task", "requested_at", "completed_at"]

    def get_requested_by_name(self, obj) -> str | None:
        return _name(obj.requested_by)

    def get_completed_by_name(self, obj) -> str | None:
        return _name(obj.completed_by)


class StartRotationSerializer(serializers.Serializer):
    credential = serializers.PrimaryKeyRelatedField(queryset=Credential.objects.all())


class RotationNoteSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, default="", max_length=300)


@extend_schema(tags=["security"])
class SecretRotationViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = RotationSerializer
    permission_classes = [PlatformPermission]
    resource = "secret_rotations"

    def get_queryset(self):
        return SecretRotation.objects.select_related("credential", "requested_by", "completed_by")

    @extend_schema(request=StartRotationSerializer, responses=RotationSerializer)
    def create(self, request, *args, **kwargs):
        serializer = StartRotationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            rotation = services.start_rotation(serializer.validated_data["credential"], request.user)
        except TaskStateError as exc:
            return conflict(exc, "rotation_state")
        body = self.get_serializer(rotation).data
        record(request.user, ChangeRecord.Action.CREATE, self.resource, instance=rotation, object_label=body["credential_name"], after=body, product_id=rotation.credential.product_id)
        return Response(body, status=status.HTTP_201_CREATED)

    @extend_schema(request=RotationNoteSerializer, responses=RotationSerializer)
    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        data = RotationNoteSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        return _audited_move(self, request, self.get_object(), lambda rotation: services.complete_rotation(rotation, request.user, data.validated_data["note"]), "Rotated", "rotation_state")


class PersonalDataSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)

    class Meta:
        model = PersonalDataRecord
        fields = ["id", "product", "product_name", "name", "data_subjects", "data_fields", "purpose", "legal_basis", "retention_days", "storage", "processors", "sensitive", "reviewed_on"]


@extend_schema(tags=["security"], parameters=[PRODUCT])
class PersonalDataViewSet(AuditedViewSet):
    serializer_class = PersonalDataSerializer
    resource = "personal_data"

    def get_queryset(self):
        return self.filter_product(PersonalDataRecord.objects.select_related("product"))


class LegalNoticeSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    review_due = serializers.DateField(read_only=True)

    class Meta:
        model = LegalNotice
        fields = ["id", "product", "product_name", "kind", "title", "url", "version", "published_on", "reviewed_on", "review_every_days", "review_due"]


@extend_schema(tags=["security"], parameters=[PRODUCT])
class LegalNoticeViewSet(AuditedViewSet):
    serializer_class = LegalNoticeSerializer
    resource = "legal_notices"
    label_field = "title"

    def get_queryset(self):
        return self.filter_product(LegalNotice.objects.select_related("product"))


@extend_schema(tags=["security"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([PlatformPermission])
def security_overview(request):
    today = timezone.localdate()
    open_items = Vulnerability.objects.exclude(status__in=Vulnerability.CLOSED)
    by_severity = dict(open_items.values_list("severity").annotate(total=Count("pk")).values_list("severity", "total"))
    last_review = AccessReview.objects.filter(status=AccessReview.Status.COMPLETED).order_by("-completed_at").first()
    return Response(
        {
            "open_vulnerabilities": by_severity,
            "overdue_vulnerabilities": open_items.filter(due_on__lt=today).count(),
            "open_audits": SecurityAudit.objects.filter(status=SecurityAudit.Status.REQUESTED).count(),
            "policy_violations": len(services.policy_violations()),
            "open_access_review": AccessReview.objects.filter(status=AccessReview.Status.OPEN).values_list("pk", flat=True).first(),
            "last_access_review": last_review.completed_at if last_review else None,
            "rotations_in_progress": SecretRotation.objects.filter(status=SecretRotation.Status.OPEN).count(),
            "compliance_alerts": Alert.objects.filter(kind=Alert.Kind.COMPLIANCE, resolved_at=None).count(),
            "personal_data_records": PersonalDataRecord.objects.count(),
        }
    )

"""Basic platform (stage 1.5): infrastructure, security posture, design systems, engineering and costs.
The owner writes; the owner and read-only users read."""

from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from governance.access import access_for
from governance.audit import record
from governance.models import ChangeRecord
from hub.models import Repository, SecurityAlert
from infra import checks, probes, selectors
from infra.models import Alert, ChecklistItem, Credential, DesignSystem, Incident, IncidentEvent, Resource, Subscription
from infra.posture import CHECKLIST
from os_ui.models import Product

from api.hub import AlertSerializer, RepositorySerializer
from api.office import OfficeReader


class PlatformPermission(OfficeReader):
    def has_permission(self, request, view):
        if not super().has_permission(request, view):
            return False
        return request.method in ("GET", "HEAD", "OPTIONS") or access_for(request.user).is_owner


class AuditedViewSet(viewsets.ModelViewSet):
    permission_classes = [PlatformPermission]
    resource = ""
    label_field = "name"

    def _label(self, data):
        return str(data.get(self.label_field, ""))[:200]

    def perform_create(self, serializer):
        extra = {"created_by": self.request.user} if "created_by" in {f.name for f in serializer.Meta.model._meta.fields} else {}
        instance = serializer.save(**extra)
        record(self.request.user, ChangeRecord.Action.CREATE, self.resource, instance=instance, after=serializer.data, product_id=getattr(instance, "product_id", None))

    def perform_update(self, serializer):
        before = self.get_serializer(serializer.instance).data
        instance = serializer.save()
        record(self.request.user, ChangeRecord.Action.UPDATE, self.resource, instance=instance, before=before, after=self.get_serializer(instance).data, product_id=getattr(instance, "product_id", None))

    def perform_destroy(self, instance):
        before, object_id, product_id = self.get_serializer(instance).data, instance.pk, getattr(instance, "product_id", None)
        instance.delete()
        record(self.request.user, ChangeRecord.Action.DELETE, self.resource, object_id=object_id, object_label=self._label(before), before=before, product_id=product_id)

    def filter_product(self, queryset):
        product = self.request.query_params.get("product", "")
        return queryset.filter(product_id=int(product)) if product.isdigit() else queryset


class ResourceSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)

    class Meta:
        model = Resource
        fields = [
            "id",
            "product",
            "product_name",
            "environment",
            "kind",
            "provider",
            "name",
            "url",
            "identifier",
            "monitored",
            "notes",
            "status",
            "status_detail",
            "response_ms",
            "checked_at",
            "certificate_expires_at",
            "domain_expires_at",
            "backup_every_hours",
            "last_backup_at",
            "restore_drill_every_days",
            "created_at",
        ]
        read_only_fields = ["status", "status_detail", "response_ms", "checked_at", "certificate_expires_at", "domain_expires_at", "last_backup_at", "created_at"]


@extend_schema(tags=["platform"], parameters=[OpenApiParameter("product", int)])
class ResourceViewSet(AuditedViewSet):
    serializer_class = ResourceSerializer
    resource = "resources"

    def get_queryset(self):
        return self.filter_product(Resource.objects.select_related("product"))

    @extend_schema(request=None, responses=ResourceSerializer)
    @action(detail=True, methods=["post"])
    def check(self, request, pk=None):
        """Run the live status check of this resource now."""
        resource = self.get_object()
        with probes.http_client() as client:
            checks.check_resource(resource, client)
        return Response(ResourceSerializer(resource).data)

    @extend_schema(request=None, responses=ResourceSerializer)
    @action(detail=True, methods=["post"], url_path="backup-done")
    def backup_done(self, request, pk=None):
        """Record that this resource's backup just ran."""
        resource = self.get_object()
        resource.last_backup_at = timezone.now()
        resource.save(update_fields=["last_backup_at"])
        record(request.user, ChangeRecord.Action.UPDATE, self.resource, instance=resource, product_id=resource.product_id, note="Backup recorded")
        return Response(ResourceSerializer(resource).data)


class OpsAlertSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    resource_name = serializers.CharField(source="resource.name", read_only=True, default=None)

    class Meta:
        model = Alert
        fields = ["id", "key", "kind", "severity", "title", "detail", "product", "product_name", "resource", "resource_name", "task", "opened_at", "resolved_at"]
        read_only_fields = fields


@extend_schema(tags=["platform"], parameters=[OpenApiParameter("open", bool), OpenApiParameter("product", int)])
class OpsAlertViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = OpsAlertSerializer
    permission_classes = [PlatformPermission]

    def get_queryset(self):
        alerts = Alert.objects.select_related("product", "resource")
        if self.request.query_params.get("open") in ("1", "true"):
            alerts = alerts.filter(resolved_at=None)
        product = self.request.query_params.get("product", "")
        return alerts.filter(product_id=int(product)) if product.isdigit() else alerts

    @extend_schema(request=None, responses=OpsAlertSerializer)
    @action(detail=True, methods=["post"])
    def resolve(self, request, pk=None):
        alert = self.get_object()
        if alert.resolved_at is None:
            alert.resolved_at = timezone.now()
            alert.save(update_fields=["resolved_at"])
            record(request.user, ChangeRecord.Action.UPDATE, "ops-alerts", instance=alert, object_label=alert.title, product_id=alert.product_id, note="Resolved by hand")
        return Response(OpsAlertSerializer(alert).data)


class ChecklistSerializer(serializers.ModelSerializer):
    label = serializers.SerializerMethodField()
    checked_by_name = serializers.SerializerMethodField()

    class Meta:
        model = ChecklistItem
        fields = ["id", "product", "key", "label", "status", "evidence_url", "notes", "checked_at", "checked_by_name"]
        read_only_fields = ["checked_at"]

    def get_label(self, obj) -> str:
        return CHECKLIST.get(obj.key, obj.key)

    def get_checked_by_name(self, obj) -> str | None:
        user = obj.checked_by
        return (user.get_full_name().strip() or user.email) if user else None

    def validate_key(self, value):
        if value not in CHECKLIST:
            raise serializers.ValidationError("Unknown checklist item.")
        return value


@extend_schema(tags=["platform"], parameters=[OpenApiParameter("product", int)])
class ChecklistViewSet(AuditedViewSet):
    """The product's security checklist: every key of the catalog, answered or not checked."""

    serializer_class = ChecklistSerializer
    resource = "checklist"
    label_field = "key"
    http_method_names = ["get", "post", "head", "options"]

    def get_queryset(self):
        return self.filter_product(ChecklistItem.objects.select_related("checked_by"))

    def list(self, request, *args, **kwargs):
        product = request.query_params.get("product", "")
        if not product.isdigit():
            return Response({"detail": "Pass ?product=<id>.", "code": "product_required"}, status=status.HTTP_400_BAD_REQUEST)
        answered = {item.key: item for item in self.get_queryset()}
        rows = []
        for key, label in CHECKLIST.items():
            item = answered.get(key)
            rows.append(ChecklistSerializer(item).data if item else {"id": None, "product": int(product), "key": key, "label": label, "status": "unknown", "evidence_url": "", "notes": "", "checked_at": None, "checked_by_name": None})
        return Response(rows)

    def create(self, request, *args, **kwargs):
        """Answer one item: creates or replaces the product's answer for that key."""
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        item = ChecklistItem.objects.filter(product=data["product"], key=data["key"]).first()
        before = ChecklistSerializer(item).data if item else None
        item, _ = ChecklistItem.objects.update_or_create(
            product=data["product"],
            key=data["key"],
            defaults={"status": data.get("status", "unknown"), "evidence_url": data.get("evidence_url", ""), "notes": data.get("notes", ""), "checked_at": timezone.now(), "checked_by": request.user},
        )
        record(request.user, ChangeRecord.Action.UPDATE if before else ChangeRecord.Action.CREATE, "checklist", instance=item, object_label=item.key, before=before, after=ChecklistSerializer(item).data, product_id=item.product_id)
        return Response(ChecklistSerializer(item).data, status=status.HTTP_201_CREATED)


class IncidentEventSerializer(serializers.ModelSerializer):
    author_name = serializers.SerializerMethodField()

    class Meta:
        model = IncidentEvent
        fields = ["id", "at", "kind", "text", "author_name"]
        read_only_fields = ["at"]

    def get_author_name(self, obj) -> str | None:
        return (obj.author.get_full_name() or obj.author.username) if obj.author_id else None

    def validate_kind(self, value):
        if value == IncidentEvent.Kind.STATUS:
            raise serializers.ValidationError("Status changes are recorded when the incident changes.")
        return value


class IncidentSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    responsible_name = serializers.SerializerMethodField()

    class Meta:
        model = Incident
        fields = [
            "id", "product", "product_name", "title", "severity", "status", "summary", "responsible", "responsible_name", "impact", "root_cause",
            "follow_up", "postmortem_url", "started_at", "mitigated_at", "resolved_at",
        ]

    def get_responsible_name(self, obj) -> str | None:
        return (obj.responsible.get_full_name() or obj.responsible.username) if obj.responsible_id else None

    def validate(self, attrs):
        now = timezone.now()
        if attrs.get("status") == Incident.Status.RESOLVED and not attrs.get("resolved_at") and not getattr(self.instance, "resolved_at", None):
            attrs["resolved_at"] = now
        if attrs.get("status") in (Incident.Status.MITIGATED, Incident.Status.RESOLVED) and not attrs.get("mitigated_at") and not getattr(self.instance, "mitigated_at", None):
            attrs["mitigated_at"] = now
        return attrs


@extend_schema(tags=["platform"], parameters=[OpenApiParameter("product", int)])
class IncidentViewSet(AuditedViewSet):
    serializer_class = IncidentSerializer
    resource = "incidents"
    label_field = "title"

    def get_queryset(self):
        return self.filter_product(Incident.objects.select_related("product", "responsible"))

    def perform_create(self, serializer):
        super().perform_create(serializer)
        IncidentEvent.objects.create(incident=serializer.instance, kind=IncidentEvent.Kind.STATUS, text=f"Opened as {serializer.instance.get_severity_display()}.", author=self.request.user)

    def perform_update(self, serializer):
        previous = (serializer.instance.status, serializer.instance.severity, serializer.instance.responsible_id)
        super().perform_update(serializer)
        incident = serializer.instance
        changes = []
        if incident.status != previous[0]:
            changes.append(f"Status: {incident.get_status_display()}.")
        if incident.severity != previous[1]:
            changes.append(f"Severity: {incident.get_severity_display()}.")
        if incident.responsible_id != previous[2]:
            changes.append(f"Responsible: {IncidentSerializer(incident).data['responsible_name'] or 'nobody'}.")
        if changes:
            IncidentEvent.objects.create(incident=incident, kind=IncidentEvent.Kind.STATUS, text=" ".join(changes), author=self.request.user)

    @extend_schema(request=IncidentEventSerializer, responses=IncidentEventSerializer(many=True), methods=["GET", "POST"])
    @action(detail=True, methods=["get", "post"])
    def timeline(self, request, pk=None):
        incident = self.get_object()
        if request.method == "POST":
            serializer = IncidentEventSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            event = serializer.save(incident=incident, author=request.user)
            record(request.user, ChangeRecord.Action.CREATE, "incident_events", instance=event, object_label=incident.title[:200], after=IncidentEventSerializer(event).data, product_id=incident.product_id)
        return Response(IncidentEventSerializer(incident.events.select_related("author"), many=True).data)


class CredentialSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    owner_name = serializers.SerializerMethodField()
    rotation_due = serializers.DateField(read_only=True, allow_null=True)

    class Meta:
        model = Credential
        fields = ["id", "name", "location", "scope", "owner", "owner_name", "product", "product_name", "rotated_at", "rotate_every_days", "rotation_due"]

    def get_owner_name(self, obj) -> str | None:
        return (obj.owner.get_full_name().strip() or obj.owner.email) if obj.owner_id else None


@extend_schema(tags=["platform"], parameters=[OpenApiParameter("product", int)])
class CredentialViewSet(AuditedViewSet):
    serializer_class = CredentialSerializer
    resource = "credentials"

    def get_queryset(self):
        return self.filter_product(Credential.objects.select_related("owner", "product"))


class DesignSystemSerializer(serializers.ModelSerializer):
    consumers = serializers.SerializerMethodField()

    class Meta:
        model = DesignSystem
        fields = ["id", "name", "kind", "package", "repository", "docs_url", "latest_version", "released_at", "checked_at", "consumers"]
        read_only_fields = ["released_at", "checked_at", "consumers"]

    def get_consumers(self, obj) -> list[dict]:
        return dict((system.pk, consumers) for system, consumers in self.context.get("consumers", [])).get(obj.pk, [])


@extend_schema(tags=["platform"])
class DesignSystemViewSet(AuditedViewSet):
    serializer_class = DesignSystemSerializer
    resource = "design-systems"
    queryset = DesignSystem.objects.all()

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.action in ("list", "retrieve"):
            context["consumers"] = selectors.design_consumers()
        return context


class SubscriptionSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)

    class Meta:
        model = Subscription
        fields = ["id", "provider", "service", "product", "product_name", "category", "amount", "currency", "period", "renewal_date", "active", "notes"]

    def validate_currency(self, value):
        if len(value) != 3 or not value.isalpha():
            raise serializers.ValidationError("Three-letter ISO currency code.")
        return value.upper()


@extend_schema(tags=["platform"], parameters=[OpenApiParameter("product", int)])
class SubscriptionViewSet(AuditedViewSet):
    serializer_class = SubscriptionSerializer
    resource = "subscriptions"
    label_field = "service"

    def get_queryset(self):
        return self.filter_product(Subscription.objects.select_related("product"))


@extend_schema(tags=["platform"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([PlatformPermission])
def cost_summary(request):
    return Response(selectors.cost_summary())


@extend_schema(tags=["platform"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([PlatformPermission])
def engineering_overview(request):
    return Response(selectors.engineering_overview())


@extend_schema(tags=["platform"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([PlatformPermission])
def product_platform(request, product_id):
    """Everything the platform knows about one product, for its detail tabs."""
    product = Product.objects.filter(pk=product_id).first()
    if product is None:
        return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
    repos = Repository.objects.filter(product=product).prefetch_related("alerts")
    return Response(
        {
            "resources": ResourceSerializer(Resource.objects.filter(product=product), many=True).data,
            "alerts": OpsAlertSerializer(Alert.objects.filter(product=product, resolved_at=None), many=True).data,
            "repositories": RepositorySerializer(repos, many=True).data,
            "security_alerts": AlertSerializer(SecurityAlert.objects.filter(repository__product=product).select_related("repository"), many=True).data,
            "incidents": IncidentSerializer(Incident.objects.filter(product=product)[:20], many=True).data,
            "subscriptions": SubscriptionSerializer(Subscription.objects.filter(product=product, active=True), many=True).data,
        }
    )

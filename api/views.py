import logging
from base64 import b32encode
from datetime import date

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db import transaction
from django.db.models import Count, Prefetch, Q
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django_otp import login as otp_login
from django_otp import match_token, user_has_device
from django_otp.plugins.otp_totp.models import TOTPDevice
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, inline_serializer
from procrastinate.exceptions import AlreadyEnqueued
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from integrations.client import ProducerClient, ProducerError
from integrations.models import ProductSource, SyncKind, SyncRun
from integrations.sync import TECHNICAL_FIELDS, update_technical
from integrations.tasks import refresh_source
from integrations.scheduler import last_run
from integrations.selectors import Health, product_commercial_snapshot, source_health
from os_ui.models import (
    Client,
    CommercialRelationship,
    Contact,
    ExternalLink,
    Lead,
    Opportunity,
    ProcessGuide,
    Product,
    PublishState,
    Service,
    ToolLink,
)
from governance.access import Access, access_for
from governance.audit import record
from governance.models import ChangeRecord
from governance.roles import OSRole, Section
from os_ui.security import qr_code_svg

from api.approvals import ApprovalRequestMixin
from api.permissions import IsOwner, IsVerifiedOSUser, SectionPermission
from api.serializers import (
    ClientSerializer,
    ContactSerializer,
    CommercialRelationshipSerializer,
    ExternalLinkSerializer,
    LeadSerializer,
    LeadStageSerializer,
    LeadConversionSerializer,
    OpportunitySerializer,
    ProcessGuideSerializer,
    ProductDetailSerializer,
    ProductListSerializer,
    ServiceDetailSerializer,
    ServiceListSerializer,
    ToolLinkSerializer,
    WinOpportunitySerializer,
    serialize_user_summary,
)

logger = logging.getLogger(__name__)

STATUS_KINDS = [SyncKind.EVENTS, SyncKind.INCREMENTAL, SyncKind.FULL, SyncKind.ACTIVITY, SyncKind.METRICS, SyncKind.PROFILE, SyncKind.CATALOG]


def _serialize_health(health):
    return {
        "state": health["state"],
        "data_as_of": health["data_as_of"].isoformat() if health["data_as_of"] else None,
        "lag_seconds": int(health["lag"].total_seconds()) if health["lag"] is not None else None,
        "stale": health["stale"],
        "contract_version": health["contract_version"],
        "capabilities": health["capabilities"],
    }


def _serialize_profile(profile):
    """Producer-owned commercial profile replica (contract 1.1.0); None until synced or unsupported."""
    if profile is None:
        return None
    return {
        "display_name": profile.display_name or None,
        "summary": profile.summary or None,
        "value_proposition": profile.value_proposition or None,
        "commercial_status": profile.commercial_status or None,
        "in_production": profile.in_production,
        "launched_on": profile.launched_on.isoformat() if profile.launched_on else None,
        "environments": profile.environments,
        "clients": profile.clients,
        "links": profile.links,
        "generated_at": profile.generated_at.isoformat(),
        "synced_at": profile.synced_at.isoformat(),
    }


def _serialize_activity(day):
    return {
        "date": day.date.isoformat(),
        "registered_users": day.registered_users,
        "new_users": day.new_users,
        "active_users_1d": day.active_users_1d,
        "active_users_7d": day.active_users_7d,
        "active_users_30d": day.active_users_30d,
        "active_accounts_30d": day.active_accounts_30d,
    }


def _serialize_catalog(catalog):
    """Producer-owned catalog replica (mikairo-back ADR 0016); None until synced or not offered."""
    if catalog is None:
        return None
    return {
        "product": catalog.product or None,
        "features": catalog.features,
        "plans": catalog.plans,
        "faqs": catalog.faqs,
        "technical": catalog.technical or None,
        "updated_at": catalog.updated_at.isoformat() if catalog.updated_at else None,
        "synced_at": catalog.synced_at.isoformat(),
    }


def _serialize_snapshot(snapshot):
    if snapshot is None:
        return None
    activity = snapshot["activity"]
    activity_data = _serialize_activity(activity) if activity is not None else None
    return {
        "source": snapshot["source"],
        "health": _serialize_health(snapshot["health"]),
        "accounts": snapshot["accounts"],
        "activity": activity_data,
        "activity_trend": [_serialize_activity(day) for day in snapshot.get("activity_trend", [])],
        "profile": _serialize_profile(snapshot.get("profile")),
        "catalog": _serialize_catalog(snapshot.get("catalog")),
        "unsupported": snapshot["unsupported"],
    }


def _auth_payload(request):
    user = request.user
    if not user.is_authenticated:
        return {
            "authenticated": False,
            "mfa_verified": False,
            "mfa_enrolled": False,
            "user": None,
        }
    access = access_for(user)
    is_verified_fn = getattr(user, "is_verified", None)
    return {
        "authenticated": True,
        "mfa_verified": bool(is_verified_fn()) if callable(is_verified_fn) else False,
        "mfa_enrolled": bool(user_has_device(user, confirmed=True)),
        "user": serialize_user_summary(user, access),
    }



# Schema hints for the function views, which have no serializer for drf-spectacular to read.
_OBJECT = {200: OpenApiTypes.OBJECT}
_TOKEN = inline_serializer("TotpToken", {"token": serializers.CharField()})
_LOGIN = inline_serializer("Login", {"email": serializers.EmailField(), "password": serializers.CharField()})

@extend_schema(tags=["auth"], responses=_OBJECT)
@api_view(["GET"])
@permission_classes([AllowAny])
def auth_csrf(request):
    return Response({"csrfToken": get_token(request)})


@extend_schema(tags=["auth"], responses=_OBJECT)
@api_view(["GET"])
@permission_classes([AllowAny])
def auth_me(request):
    return Response(_auth_payload(request))


@extend_schema(tags=["auth"], request=_LOGIN, responses=_OBJECT)
@api_view(["POST"])
@permission_classes([AllowAny])
def auth_login(request):
    email = (request.data.get("email") or "").strip()
    password = request.data.get("password") or ""
    try:
        validate_email(email)
    except ValidationError:
        return Response({"detail": "A valid email and password are required."}, status=status.HTTP_400_BAD_REQUEST)
    if not password:
        return Response({"detail": "A valid email and password are required."}, status=status.HTTP_400_BAD_REQUEST)

    matches = list(get_user_model().objects.filter(email__iexact=email)[:2])
    username = matches[0].get_username() if len(matches) == 1 else email
    user = authenticate(request=request, username=username, password=password)
    if getattr(request, "axes_locked_out", False):
        # Locks are per address, known or not, so saying so does not reveal whether an account exists.
        minutes = int(settings.AXES_COOLOFF_TIME.total_seconds() // 60)
        return Response(
            {"detail": f"Too many failed sign-ins. Try again in {minutes} minutes.", "code": "locked_out"},
            status=status.HTTP_429_TOO_MANY_REQUESTS,
            headers={"Retry-After": str(minutes * 60)},
        )
    if user is None or len(matches) != 1:
        return Response({"detail": "Invalid credentials."}, status=status.HTTP_400_BAD_REQUEST)

    login(request, user)
    return Response(_auth_payload(request))


@extend_schema(tags=["auth"], request=None, responses=_OBJECT)
@api_view(["POST"])
@permission_classes([AllowAny])
def auth_logout(request):
    logout(request)
    return Response({"ok": True})


@extend_schema(tags=["auth"], request=_TOKEN, responses=_OBJECT)
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def auth_mfa_setup(request):
    if user_has_device(request.user, confirmed=True):
        return Response(
            {"detail": "MFA device already enrolled.", "code": "already_enrolled"},
            status=status.HTTP_400_BAD_REQUEST,
        )
    device = (
        TOTPDevice.objects.filter(user=request.user, confirmed=False).first()
        or TOTPDevice.objects.create(user=request.user, name="Authenticator app", confirmed=False)
    )
    if request.method == "GET":
        secret = b32encode(device.bin_key).decode()
        return Response(
            {
                "secret": secret,
                "otpauth_url": device.config_url,
                "qr_svg": qr_code_svg(device.config_url),
            }
        )

    token = (request.data.get("token") or "").strip()
    if len(token) != 6 or not token.isdigit():
        return Response({"detail": "Enter the six digits shown in your authenticator app."}, status=status.HTTP_400_BAD_REQUEST)

    if device.verify_token(token):
        device.confirmed = True
        device.save(update_fields=["confirmed"])
        otp_login(request, device)
        logger.info("mfa.enrolled user=%s", request.user.pk)
        return Response(_auth_payload(request))

    return Response(
        {"detail": "That code is not valid. Check the time on your phone and try the newest code."},
        status=status.HTTP_400_BAD_REQUEST,
    )


@extend_schema(tags=["auth"], request=_TOKEN, responses=_OBJECT)
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def auth_mfa_verify(request):
    if request.user.is_verified():
        return Response(_auth_payload(request))

    token = (request.data.get("token") or "").strip()
    if len(token) != 6 or not token.isdigit():
        return Response({"detail": "Enter the six digits shown in your authenticator app."}, status=status.HTTP_400_BAD_REQUEST)

    device = match_token(request.user, token)
    if device:
        otp_login(request, device)
        return Response(_auth_payload(request))

    logger.warning("mfa.failed user=%s", request.user.pk)
    return Response(
        {"detail": "That code is not valid. Wait for a new code and try again."},
        status=status.HTTP_400_BAD_REQUEST,
    )


def scoped_clients(access):
    """Clients tied to a product in scope or to a service; services are not product-scoped."""
    clients = Client.objects.all()
    if access.product_ids is None:
        return clients
    visible = Client.objects.filter(
        Q(commercial_relationships__product__in=access.product_ids)
        | Q(commercial_relationships__service__isnull=False)
        | Q(opportunities__product__in=access.product_ids)
    ).values("pk")
    # A subquery keeps the scope joins away from later annotations on the same relations.
    return clients.filter(pk__in=visible)


def scoped_opportunities(access):
    if not access.can_see(Section.COMMERCIAL):
        return Opportunity.objects.none()
    return access.scope(Opportunity.objects.all(), field="product", include_unassigned=True)



@extend_schema(tags=["dashboard"], responses=_OBJECT)
@api_view(["GET"])
@permission_classes([IsVerifiedOSUser])
def dashboard_overview(request):
    access = access_for(request.user)
    show_commercial = access.can_see(Section.COMMERCIAL)
    today = date.today()
    open_opportunities = scoped_opportunities(access).select_related("product", "service", "client").exclude(
        stage__in=[Opportunity.Stage.WON, Opportunity.Stage.LOST]
    )
    products = access.scope(Product.objects.all())
    active_products = products.filter(state=PublishState.ACTIVE).annotate(
        client_count=Count("commercial_relationships", distinct=True)
    )
    active_services = Service.objects.filter(state=PublishState.ACTIVE).annotate(
        client_count=Count("commercial_relationships", distinct=True)
    )
    today_followups = open_opportunities.filter(follow_up_date=today)
    overdue_followups = open_opportunities.filter(follow_up_date__lt=today)

    return Response(
        {
            "kpis": {
                "active_products": active_products.count(),
                "active_services": active_services.count(),
                "total_clients": scoped_clients(access).count() if show_commercial else 0,
                "open_opportunities": open_opportunities.count(),
                "today_followups": today_followups.count(),
                "overdue_followups": overdue_followups.count(),
                "public_products": products.filter(state=PublishState.ACTIVE, is_public=True).count(),
                "public_services": Service.objects.filter(state=PublishState.ACTIVE, is_public=True).count(),
            },
            "active_products": ProductListSerializer(active_products, many=True, context={"show_commercial": show_commercial}).data,
            "active_services": ServiceListSerializer(active_services, many=True, context={"show_commercial": show_commercial}).data,
            "today_followups": OpportunitySerializer(today_followups, many=True).data,
            "overdue_followups": OpportunitySerializer(overdue_followups, many=True).data,
        }
    )


@extend_schema(tags=["catalog"], responses=_OBJECT)
@api_view(["GET"])
@permission_classes([IsVerifiedOSUser])
def public_catalog_overview(request):
    access = access_for(request.user)
    products = access.scope(Product.objects.all())
    published_products = products.filter(state=PublishState.ACTIVE, is_public=True)
    internal_products = products.exclude(state=PublishState.ACTIVE, is_public=True)
    published_services = Service.objects.filter(state=PublishState.ACTIVE, is_public=True)
    internal_services = Service.objects.exclude(state=PublishState.ACTIVE, is_public=True)
    return Response(
        {
            "endpoints": {
                "landing": "/api/public/v1/landing/?lang=all",
                "products": "/api/public/v1/products/?lang=es",
                "services": "/api/public/v1/services/?lang=es",
            },
            "published_products": ProductListSerializer(published_products, many=True, context=_commercial_context(access)).data,
            "internal_products": ProductListSerializer(internal_products, many=True, context=_commercial_context(access)).data,
            "published_services": ServiceListSerializer(published_services, many=True, context=_commercial_context(access)).data,
            "internal_services": ServiceListSerializer(internal_services, many=True, context=_commercial_context(access)).data,
        }
    )


@extend_schema(tags=["integrations"], responses=_OBJECT)
@api_view(["GET"])
@permission_classes([IsOwner])
def integrations_overview(request):
    """Read-only operational view over the replica. Never calls a producer (IPI-SYNC-05)."""

    now = timezone.now()
    sources = []
    for source in ProductSource.objects.select_related("product").all():
        full = last_run(source, SyncKind.FULL, SyncRun.Status.SUCCEEDED)
        health = source_health(source, now)
        latest_metrics = {}
        for snap in source.metrics.order_by("metric", "-date"):
            latest_metrics.setdefault(snap.metric, snap)
        last_failure = source.runs.filter(status=SyncRun.Status.FAILED).first()
        sources.append(
            {
                "id": source.pk,
                "slug": source.slug,
                "name": source.name,
                "product_id": source.product_id,
                "enabled": source.enabled,
                "health": _serialize_health(health),
                "circuit_open": health["state"] == Health.CIRCUIT_OPEN,
                "drift": full.drift_count if full else None,
                "last_success": [
                    {
                        "kind": kind.value,
                        "label": kind.label,
                        "started_at": run.started_at.isoformat() if (run := last_run(source, kind, SyncRun.Status.SUCCEEDED)) else None,
                    }
                    for kind in STATUS_KINDS
                ],
                "last_failure": (
                    {
                        "kind": last_failure.kind,
                        "started_at": last_failure.started_at.isoformat(),
                        "error_code": getattr(last_failure, "error_code", ""),
                    }
                    if last_failure
                    else None
                ),
                "metrics": [
                    {
                        "metric": m.metric,
                        "date": m.date.isoformat(),
                        "value": str(m.value),
                        "currency": getattr(m, "currency", ""),
                    }
                    for m in latest_metrics.values()
                ],
            }
        )

    runs = [
        {
            "id": run.pk,
            "source_slug": run.source.slug,
            "kind": run.kind,
            "status": run.status,
            "started_at": run.started_at.isoformat(),
            "finished_at": run.finished_at.isoformat() if run.finished_at else None,
            "records_synced": getattr(run, "records_synced", None),
            "drift_count": run.drift_count,
        }
        for run in SyncRun.objects.select_related("source")[:25]
    ]
    return Response({"sources": sources, "runs": runs})


SCHEMA_ACCESS = Access(role=OSRole.OWNER, sections=frozenset(Section), product_ids=None)


def _commercial_context(access):
    return {"show_commercial": access.can_see(Section.COMMERCIAL)}


class GovernedViewSet(ApprovalRequestMixin, viewsets.ModelViewSet):
    """Section-gated, product-scoped model API."""

    permission_classes = [SectionPermission]
    section = Section.CATALOG

    @property
    def access(self):
        if getattr(self, "swagger_fake_view", False):
            # Schema generation has no user; describe the API as the owner sees it.
            return SCHEMA_ACCESS
        return access_for(self.request.user)

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if self.request is not None and self.request.user.is_authenticated:
            context.update(_commercial_context(self.access))
        return context


class ProductViewSet(GovernedViewSet):
    resource = "products"

    def get_queryset(self):
        return self.access.scope(Product.objects.all()).annotate(client_count=Count("commercial_relationships", distinct=True)).prefetch_related(
            "external_links", "commercial_relationships__client"
        )

    def get_serializer_class(self):
        if self.action == "retrieve":
            return ProductDetailSerializer
        return ProductListSerializer

    def retrieve(self, request, *args, **kwargs):
        product = self.get_object()
        data = self.get_serializer(product).data
        if self.access.can_see(Section.COMMERCIAL):
            data["snapshot"] = _serialize_snapshot(product_commercial_snapshot(product))
        else:
            data["snapshot"] = None
        return Response(data)

    @action(detail=True, methods=["post"], url_path="refresh", permission_classes=[IsOwner])
    def refresh(self, request, pk=None):
        """Queue a pull of the product's source; the page keeps reading the replica and never waits on a producer."""
        product = self.get_object()
        source = ProductSource.objects.filter(product=product, enabled=True).first()
        if source is None:
            return Response({"queued": False})
        try:
            refresh_source.configure(queueing_lock=f"integrations-refresh-{source.pk}").defer(source_id=source.pk)
        except AlreadyEnqueued:
            pass
        return Response({"queued": True}, status=status.HTTP_202_ACCEPTED)

    @action(detail=True, methods=["patch"], url_path="technical", permission_classes=[IsOwner])
    def technical(self, request, pk=None):
        """Write the product's technical profile through its producer (mikairo-back ADR 0017).

        The producer validates and stores it; the replica keeps the producer's answer. Lists
        given replace the stored ones. Field errors come back as the producer reported them.
        """
        product = self.get_object()
        source = ProductSource.objects.filter(product=product, enabled=True).exclude(catalog_base_url="").first()
        if source is None:
            return Response({"detail": "This product has no catalog source."}, status=status.HTTP_409_CONFLICT)
        changes = request.data if isinstance(request.data, dict) else None
        if not changes or set(changes) - set(TECHNICAL_FIELDS):
            return Response({"detail": "Unknown or empty technical fields."}, status=status.HTTP_400_BAD_REQUEST)
        before = getattr(getattr(source, "catalog", None), "technical", None) or None
        try:
            with ProducerClient(source) as client:
                technical = update_technical(source, client, dict(changes))
        except ProducerError as exc:
            if exc.status == 400:
                return Response({"detail": "The product rejected the change.", "errors": exc.errors}, status=status.HTTP_400_BAD_REQUEST)
            if exc.status == 409:
                return Response({"detail": "The profile changed meanwhile. Reload and try again."}, status=status.HTTP_409_CONFLICT)
            logger.warning("technical profile write failed source=%s code=%s status=%s request_id=%s", source.slug, exc.code, exc.status, exc.request_id)
            return Response({"detail": "The product did not accept the change. Try again later."}, status=status.HTTP_502_BAD_GATEWAY)
        record(
            request.user,
            ChangeRecord.Action.UPDATE,
            "product-technical",
            object_id=product.pk,
            object_label=product.name,
            before=before,
            after=technical,
            product_id=product.pk,
        )
        return Response(technical)

    @action(detail=True, methods=["post"], url_path="clients", permission_classes=[IsOwner])
    def add_client(self, request, pk=None):
        product = self.get_object()
        client_id = request.data.get("client")
        terra_url = (request.data.get("terra_account_url") or "").strip()
        client = get_object_or_404(Client, pk=client_id)
        relationship, created = CommercialRelationship.objects.get_or_create(
            client=client,
            product=product,
            defaults={"source": CommercialRelationship.Source.MANUAL, "terra_account_url": terra_url},
        )
        before = None if created else CommercialRelationshipSerializer(relationship).data
        if not created and terra_url:
            relationship.terra_account_url = terra_url
            relationship.save(update_fields=["terra_account_url"])
        record(
            request.user,
            ChangeRecord.Action.CREATE if created else ChangeRecord.Action.UPDATE,
            "client-relationships",
            instance=relationship,
            before=before,
            after=CommercialRelationshipSerializer(relationship).data,
            product_id=product.pk,
        )
        return Response(
            CommercialRelationshipSerializer(relationship).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class ServiceViewSet(GovernedViewSet):
    resource = "services"

    def get_queryset(self):
        return Service.objects.annotate(client_count=Count("commercial_relationships", distinct=True)).prefetch_related(
            "external_links", "commercial_relationships__client"
        )

    def get_serializer_class(self):
        if self.action == "retrieve":
            return ServiceDetailSerializer
        return ServiceListSerializer


class ExternalLinkViewSet(GovernedViewSet):
    resource = "links"
    serializer_class = ExternalLinkSerializer
    section = Section.TECHNICAL

    def get_queryset(self):
        links = ExternalLink.objects.select_related("product", "service").all()
        return self.access.scope(links, field="product", include_unassigned=True)


class ClientViewSet(GovernedViewSet):
    resource = "clients"
    serializer_class = ClientSerializer
    section = Section.COMMERCIAL

    def get_queryset(self):
        relationships = self.access.scope(
            CommercialRelationship.objects.select_related("product", "service"), field="product", include_unassigned=True
        )
        return scoped_clients(self.access).annotate(
            relationship_count=Count("commercial_relationships", distinct=True)
        ).prefetch_related(Prefetch("commercial_relationships", queryset=relationships))


class LeadViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = LeadSerializer
    permission_classes = [SectionPermission]
    section = Section.COMMERCIAL

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Lead.objects.none()
        access = access_for(self.request.user)
        return access.scope(Lead.objects.all(), field="product", include_unassigned=True).select_related("product", "service", "client", "opportunity", "outreach").prefetch_related("emails")

    @action(detail=True, methods=["post"], permission_classes=[IsOwner])
    def qualify(self, request, pk=None):
        serializer = LeadStageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        lead_id = self.get_object().pk
        with transaction.atomic():
            lead = self.get_queryset().select_for_update().get(pk=lead_id)
            if lead.opportunity_id:
                return Response({"detail": "Converted leads cannot change stage."}, status=status.HTTP_409_CONFLICT)
            previous = lead.stage
            lead.stage = serializer.validated_data["stage"]
            lead.save(update_fields=["stage", "updated_at"])
            record(request.user, ChangeRecord.Action.UPDATE, "leads", instance=lead, before={"stage": previous}, after={"stage": lead.stage}, product_id=lead.product_id)
        return Response(self.get_serializer(lead).data)

    @action(detail=True, methods=["post"], permission_classes=[IsOwner])
    def convert(self, request, pk=None):
        serializer = LeadConversionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            lead = self.get_queryset().select_for_update().get(pk=self.get_object().pk)
            if lead.opportunity_id or lead.stage != Lead.Stage.QUALIFIED:
                return Response({"detail": "The lead must be qualified and not already converted."}, status=status.HTTP_409_CONFLICT)
            client = serializer.validated_data.get("client")
            opportunity = Opportunity.objects.create(
                party_name=client.name if client else (lead.company or lead.name),
                client=client, product=lead.product, service=lead.service,
                next_action=serializer.validated_data["next_action"],
                follow_up_date=serializer.validated_data["follow_up_date"],
            )
            lead.client = client
            lead.opportunity = opportunity
            lead.stage = Lead.Stage.CONVERTED
            lead.save(update_fields=["client", "opportunity", "stage", "updated_at"])
            record(request.user, ChangeRecord.Action.UPDATE, "leads", instance=lead, before={"stage": Lead.Stage.QUALIFIED}, after={"stage": lead.stage, "opportunity_id": opportunity.pk}, product_id=lead.product_id)
        return Response(self.get_serializer(lead).data)


class OpportunityViewSet(GovernedViewSet):
    resource = "opportunities"
    serializer_class = OpportunitySerializer
    section = Section.COMMERCIAL

    def get_queryset(self):
        opportunities = scoped_opportunities(self.access).select_related("product", "service", "client", "owner")
        params = self.request.query_params
        if params.get("mine") in ("1", "true"):
            opportunities = opportunities.filter(owner=self.request.user)
        if params.get("owner", "").isdigit():
            opportunities = opportunities.filter(owner_id=int(params["owner"]))
        if params.get("stage") in Opportunity.Stage.values:
            opportunities = opportunities.filter(stage=params["stage"])
        return opportunities

    @action(detail=True, methods=["post"], url_path="win", permission_classes=[IsOwner])
    def win(self, request, pk=None):
        opportunity = self.get_object()
        serializer = WinOpportunitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        before = OpportunitySerializer(opportunity).data
        serializer.save_for(opportunity)
        opportunity.refresh_from_db()
        after = OpportunitySerializer(opportunity).data
        record(request.user, ChangeRecord.Action.UPDATE, "opportunities", instance=opportunity, before=before, after=after, product_id=opportunity.product_id, note="Marked won")
        from work.events import publish

        from api.projects import win_hook

        project = win_hook(opportunity, request.user)
        publish("opportunity.won", source="commercial", actor=request.user, instance=opportunity, object_type="opportunities", product=opportunity.product, payload={"project": project.pk if project else None})
        return Response({**after, "project": project.pk if project else None})


class ContactViewSet(GovernedViewSet):
    """People at client companies, within the clients the caller may see."""

    resource = "contacts"
    serializer_class = ContactSerializer
    section = Section.COMMERCIAL

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Contact.objects.none()
        contacts = Contact.objects.select_related("client").filter(client__in=scoped_clients(self.access))
        client = self.request.query_params.get("client", "")
        return contacts.filter(client_id=int(client)) if client.isdigit() else contacts

    def get_serializer_context(self):
        context = super().get_serializer_context()
        if not getattr(self, "swagger_fake_view", False) and getattr(self.request, "user", None) and self.request.user.is_authenticated:
            context["visible_clients"] = scoped_clients(self.access)
        return context


class ToolLinkViewSet(GovernedViewSet):
    resource = "tools"
    serializer_class = ToolLinkSerializer
    section = Section.TECHNICAL

    def get_queryset(self):
        return self.access.scope(ToolLink.objects.select_related("product").all(), field="product", include_unassigned=True)


class ProcessGuideViewSet(GovernedViewSet):
    resource = "processes"
    queryset = ProcessGuide.objects.prefetch_related("steps").all()
    serializer_class = ProcessGuideSerializer
    section = Section.TECHNICAL

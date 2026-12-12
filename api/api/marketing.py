"""Marketing and social media (stage 5.1): campaigns, the editorial calendar, social accounts, channel metrics,
attribution and SEO keywords. Salespeople and the owner write; only the owner approves and publishes."""

from datetime import date, timedelta

from django.db import transaction
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.response import Response

from marketing import services
from marketing.models import SOCIAL_CHANNELS, Campaign, Channel, ChannelMetric, ContentItem, Keyword, SocialAccount
from work.engine import TaskStateError, spawn
from work.models import Department

from api.agent_tasks import run_or_queue
from api.errors import conflict
from api.growth import CommercialPermission, GrowthViewSet, OwnerWritesPermission, require_owner, scoped, user_name


def _currency(value):
    if len(value) != 3 or not value.isalpha():
        raise serializers.ValidationError("Three-letter ISO currency code.")
    return value.upper()


class CampaignSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    owner_name = serializers.SerializerMethodField()
    content_count = serializers.IntegerField(source="content.count", read_only=True)

    class Meta:
        model = Campaign
        fields = ["id", "name", "product", "product_name", "objective", "channels", "status", "starts_on", "ends_on", "budget", "currency", "utm_campaign", "owner", "owner_name", "content_count", "created_at"]
        read_only_fields = ["created_at"]

    def get_owner_name(self, obj) -> str | None:
        return user_name(obj.owner)

    def validate_channels(self, value):
        if isinstance(value, str):
            value = [item.strip().lower() for item in value.split(",") if item.strip()]
        if not isinstance(value, list) or any(item not in Channel.values for item in value):
            raise serializers.ValidationError("A list of channel keys.")
        return sorted(set(value))

    def validate_currency(self, value):
        return _currency(value)

    def validate(self, attrs):
        starts = attrs.get("starts_on", getattr(self.instance, "starts_on", None))
        ends = attrs.get("ends_on", getattr(self.instance, "ends_on", None))
        if starts and ends and ends < starts:
            raise serializers.ValidationError({"ends_on": "The campaign ends after it starts."})
        return attrs


class PlanSerializer(serializers.Serializer):
    weeks = serializers.IntegerField(min_value=1, max_value=8, default=4)


@extend_schema(tags=["marketing"], parameters=[OpenApiParameter("product", int), OpenApiParameter("status", str)])
class CampaignViewSet(GrowthViewSet):
    serializer_class = CampaignSerializer
    resource = "campaigns"
    queryset = Campaign.objects.all()

    def get_queryset(self):
        campaigns = self.scope(Campaign.objects.select_related("product", "owner"))
        status = self.request.query_params.get("status", "")
        return campaigns.filter(status=status) if status in Campaign.Status.values else campaigns

    @extend_schema(request=PlanSerializer, responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["post"])
    def plan(self, request, pk=None):
        """The marketing agent proposes the campaign's editorial calendar as ideas. Queued on PostgreSQL; inline locally."""
        campaign = self.get_object()
        serializer = PlanSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            task = spawn(
                title=f"Calendar: {campaign.name}"[:200], department=Department.MARKETING, product=campaign.product, action="agents.content_calendar",
                params={"campaign": campaign.pk, "weeks": serializer.validated_data["weeks"]}, created_by=request.user, max_attempts=1,
            )
        self.audit(campaign, "Asked the marketing agent for a calendar")
        return run_or_queue(task, campaign=campaign.pk)


class SocialAccountSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)

    class Meta:
        model = SocialAccount
        fields = ["id", "channel", "handle", "product", "product_name", "profile_url", "publisher", "webhook_url", "active", "created_at"]
        read_only_fields = ["created_at"]

    def validate(self, attrs):
        publisher = attrs.get("publisher", getattr(self.instance, "publisher", SocialAccount.Publisher.MANUAL))
        url = attrs.get("webhook_url", getattr(self.instance, "webhook_url", ""))
        if publisher == SocialAccount.Publisher.WEBHOOK and not url.startswith("https://"):
            raise serializers.ValidationError({"webhook_url": "An HTTPS webhook is required to publish automatically."})
        return attrs


@extend_schema(tags=["marketing"], parameters=[OpenApiParameter("product", int)])
class SocialAccountViewSet(GrowthViewSet):
    permission_classes = [OwnerWritesPermission]
    serializer_class = SocialAccountSerializer
    resource = "social_accounts"
    label_field = "handle"
    queryset = SocialAccount.objects.all()

    def get_queryset(self):
        return self.scope(SocialAccount.objects.select_related("product"))


class ContentSerializer(serializers.ModelSerializer):
    campaign_name = serializers.CharField(source="campaign.name", read_only=True, default=None)
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    social_account_label = serializers.CharField(source="social_account.__str__", read_only=True, default=None)
    approved_by_name = serializers.SerializerMethodField()
    publish_task_status = serializers.CharField(source="publish_task.status", read_only=True, default=None)

    class Meta:
        model = ContentItem
        fields = [
            "id", "campaign", "campaign_name", "product", "product_name", "channel", "kind", "social_account", "social_account_label", "title", "brief", "body",
            "keyword", "language", "scheduled_for", "status", "drafted_by_agent", "approved_by_name", "approved_at", "review_note", "publish_task", "publish_task_status",
            "published_at", "published_url", "publish_error", "created_at", "updated_at",
        ]
        read_only_fields = ["status", "drafted_by_agent", "approved_at", "review_note", "publish_task", "published_at", "published_url", "publish_error", "created_at", "updated_at"]

    def get_approved_by_name(self, obj) -> str | None:
        return user_name(obj.approved_by)

    def validate(self, attrs):
        channel = attrs.get("channel", getattr(self.instance, "channel", None))
        account = attrs.get("social_account", getattr(self.instance, "social_account", None))
        if account is not None and account.channel != channel:
            raise serializers.ValidationError({"social_account": "An account of the same channel."})
        campaign = attrs.get("campaign")
        if campaign is not None and "product" not in attrs and campaign.product_id:
            attrs["product"] = campaign.product
        return attrs


class RejectSerializer(serializers.Serializer):
    note = serializers.CharField(max_length=300)


class PublishedSerializer(serializers.Serializer):
    url = serializers.URLField(max_length=400, required=False, allow_blank=True)


@extend_schema(
    tags=["marketing"],
    parameters=[OpenApiParameter(name, type_) for name, type_ in (("product", int), ("campaign", int), ("status", str), ("channel", str), ("start", OpenApiTypes.DATE), ("end", OpenApiTypes.DATE))],
)
class ContentViewSet(GrowthViewSet):
    serializer_class = ContentSerializer
    resource = "content"
    label_field = "title"
    queryset = ContentItem.objects.all()

    def get_queryset(self):
        items = self.scope(ContentItem.objects.select_related("campaign", "product", "social_account", "approved_by", "publish_task"))
        params = self.request.query_params
        if params.get("campaign", "").isdigit():
            items = items.filter(campaign_id=int(params["campaign"]))
        if params.get("status") in ContentItem.Status.values:
            items = items.filter(status=params["status"])
        if params.get("channel") in Channel.values:
            items = items.filter(channel=params["channel"])
        for name, lookup in (("start", "scheduled_for__date__gte"), ("end", "scheduled_for__date__lte")):
            try:
                items = items.filter(**{lookup: date.fromisoformat(params[name])}) if params.get(name) else items
            except ValueError:
                raise serializers.ValidationError({name: "A date as YYYY-MM-DD."}) from None
        return items

    def perform_update(self, serializer):
        if serializer.instance.status not in services.EDITABLE:
            raise serializers.ValidationError("An approved or published piece cannot change; reject it or create a new one.")
        super().perform_update(serializer)

    def _move(self, item, change, note):
        before = self.get_serializer(item).data
        try:
            change()
        except TaskStateError as exc:
            return conflict(exc, "content_state")
        item.refresh_from_db()
        self.audit(item, note, before)
        return Response(self.get_serializer(item).data)

    @extend_schema(request=None, responses=OpenApiTypes.OBJECT)
    @action(detail=True, methods=["post"])
    def draft(self, request, pk=None):
        """The marketing agent writes the piece from its brief. Queued on PostgreSQL; inline locally."""
        item = self.get_object()
        if item.status not in (ContentItem.Status.IDEA, ContentItem.Status.DRAFT, ContentItem.Status.REJECTED):
            return conflict(TaskStateError("Only an idea, a draft or a rejected piece can be drafted."), "content_state")
        with transaction.atomic():
            task = spawn(
                title=f"Content: {item.title}"[:200], department=Department.MARKETING, product=item.product, action="agents.draft_content",
                params={"content": item.pk}, created_by=request.user, max_attempts=1,
            )
        self.audit(item, "Asked the marketing agent for a draft")
        return run_or_queue(task, content=item.pk)

    @extend_schema(request=None, responses=ContentSerializer)
    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        item = self.get_object()
        return self._move(item, lambda: services.submit(item, request.user), "Submitted for approval")

    @extend_schema(request=None, responses=ContentSerializer)
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        require_owner(request)
        item = self.get_object()
        return self._move(item, lambda: services.approve(item, request.user), "Approved")

    @extend_schema(request=RejectSerializer, responses=ContentSerializer)
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        require_owner(request)
        item = self.get_object()
        serializer = RejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return self._move(item, lambda: services.reject(item, request.user, serializer.validated_data["note"]), "Rejected")

    @extend_schema(request=None, responses=ContentSerializer)
    @action(detail=True, methods=["post"], url_path="publish-now")
    def publish_now(self, request, pk=None):
        """Publish an approved piece now instead of at its scheduled time."""
        require_owner(request)
        item = self.get_object()
        if item.status not in (ContentItem.Status.APPROVED, ContentItem.Status.FAILED):
            return conflict(TaskStateError("Only an approved piece can be published."), "content_state")
        if item.status == ContentItem.Status.FAILED:
            item.status = ContentItem.Status.APPROVED
            item.save(update_fields=["status", "updated_at"])
        return self._move(item, lambda: services.publish_item(item), "Published")

    @extend_schema(request=PublishedSerializer, responses=ContentSerializer)
    @action(detail=True, methods=["post"], url_path="mark-published")
    def mark_published(self, request, pk=None):
        """Record a piece a person published by hand, with its link."""
        item = self.get_object()
        serializer = PublishedSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return self._move(item, lambda: services.mark_published(item, url=serializer.validated_data.get("url", ""), user=request.user), "Marked published")


class ChannelMetricSerializer(serializers.ModelSerializer):
    campaign_name = serializers.CharField(source="campaign.name", read_only=True, default=None)
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)

    class Meta:
        model = ChannelMetric
        fields = ["id", "date", "channel", "campaign", "campaign_name", "product", "product_name", "impressions", "clicks", "leads", "conversions", "spend", "currency", "created_at"]
        read_only_fields = ["created_at"]
        validators = []

    def validate_currency(self, value):
        return _currency(value)

    def validate(self, attrs):
        lookup = {"date": attrs.get("date", getattr(self.instance, "date", None)), "channel": attrs.get("channel", getattr(self.instance, "channel", None)), "campaign": attrs.get("campaign", getattr(self.instance, "campaign", None))}
        clash = ChannelMetric.objects.filter(**lookup)
        if self.instance is not None:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("That channel already has figures for that day and campaign; edit them instead.")
        return attrs


@extend_schema(tags=["marketing"], parameters=[OpenApiParameter("product", int), OpenApiParameter("campaign", int)])
class ChannelMetricViewSet(GrowthViewSet):
    serializer_class = ChannelMetricSerializer
    resource = "channel_metrics"
    label_field = "channel"
    queryset = ChannelMetric.objects.all()

    def get_queryset(self):
        metrics = self.scope(ChannelMetric.objects.select_related("campaign", "product"))
        campaign = self.request.query_params.get("campaign", "")
        return metrics.filter(campaign_id=int(campaign)) if campaign.isdigit() else metrics


class KeywordSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    change = serializers.SerializerMethodField()

    class Meta:
        model = Keyword
        fields = ["id", "product", "product_name", "keyword", "language", "target_url", "monthly_searches", "position", "previous_position", "change", "checked_on", "created_at"]
        read_only_fields = ["position", "previous_position", "checked_on", "created_at"]

    def get_change(self, obj) -> int | None:
        """Places gained since the previous check (negative when it dropped)."""
        if obj.position is None or obj.previous_position is None:
            return None
        return obj.previous_position - obj.position


class PositionSerializer(serializers.Serializer):
    position = serializers.IntegerField(min_value=1, max_value=100, allow_null=True)
    checked_on = serializers.DateField(required=False)


@extend_schema(tags=["marketing"], parameters=[OpenApiParameter("product", int)])
class KeywordViewSet(GrowthViewSet):
    serializer_class = KeywordSerializer
    resource = "keywords"
    label_field = "keyword"
    queryset = Keyword.objects.all()

    def get_queryset(self):
        return self.scope(Keyword.objects.select_related("product"))

    @extend_schema(request=PositionSerializer, responses=KeywordSerializer)
    @action(detail=True, methods=["post"])
    def position(self, request, pk=None):
        """Record the position seen in search results; empty when it is not in the first 100."""
        keyword = self.get_object()
        serializer = PositionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        before = self.get_serializer(keyword).data
        keyword.previous_position, keyword.position = keyword.position, serializer.validated_data["position"]
        keyword.checked_on = serializer.validated_data.get("checked_on") or timezone.localdate()
        keyword.save(update_fields=["previous_position", "position", "checked_on"])
        self.audit(keyword, "Position checked", before)
        return Response(self.get_serializer(keyword).data)


def _period(request):
    today = timezone.localdate()
    try:
        end = date.fromisoformat(request.query_params["end"]) if request.query_params.get("end") else today
        start = date.fromisoformat(request.query_params["start"]) if request.query_params.get("start") else end - timedelta(days=89)
    except ValueError:
        raise serializers.ValidationError("Dates as YYYY-MM-DD.") from None
    if start > end:
        raise serializers.ValidationError("The period starts before it ends.")
    return start, end


@extend_schema(tags=["marketing"], parameters=[OpenApiParameter("start", OpenApiTypes.DATE), OpenApiParameter("end", OpenApiTypes.DATE)], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([CommercialPermission])
def marketing_attribution(request):
    """What each campaign and channel produced in the period (90 days by default): spend, leads, sign-ups, paying accounts, won value."""
    start, end = _period(request)
    data = services.attribution(start, end)
    visible = set(scoped(request, Campaign.objects.all()).values_list("pk", flat=True))
    data["campaigns"] = [row for row in data["campaigns"] if row["id"] in visible]
    return Response(data)


@extend_schema(tags=["marketing"], responses=OpenApiTypes.OBJECT)
@api_view(["GET"])
@permission_classes([CommercialPermission])
def marketing_overview(request):
    """Pieces waiting for approval, due this week, published in 30 days, failures, active campaigns and the channel keys."""
    today = timezone.localdate()
    items = scoped(request, ContentItem.objects.all())
    return Response(
        {
            "waiting_approval": items.filter(status=ContentItem.Status.IN_REVIEW).count(),
            "due_7d": items.filter(status__in=[ContentItem.Status.APPROVED, ContentItem.Status.DRAFT, ContentItem.Status.IN_REVIEW], scheduled_for__date__gte=today, scheduled_for__date__lte=today + timedelta(days=7)).count(),
            "published_30d": items.filter(status=ContentItem.Status.PUBLISHED, published_at__date__gte=today - timedelta(days=30)).count(),
            "failed": items.filter(status=ContentItem.Status.FAILED).count(),
            "active_campaigns": scoped(request, Campaign.objects.filter(status=Campaign.Status.ACTIVE)).count(),
            "agent_publishes_alone": services.agent_publishes_alone(),
            "channels": [{"key": value, "label": label, "social": value in SOCIAL_CHANNELS} for value, label in Channel.choices],
        }
    )

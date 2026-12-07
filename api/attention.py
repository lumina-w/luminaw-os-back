"""The attention inbox (/api/v1/attention/): what waits on the signed-in person, overall, per product or per area."""

from datetime import timedelta

from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from attention import services
from attention.models import Snooze

from api.permissions import IsVerifiedOSUser


class InboxQuery(serializers.Serializer):
    product = serializers.IntegerField(required=False, min_value=1)
    area = serializers.ChoiceField(choices=services.AREAS, required=False)
    include_snoozed = serializers.BooleanField(required=False, default=False)


class SnoozeRequest(serializers.Serializer):
    key = serializers.CharField(max_length=200)
    hours = serializers.IntegerField(min_value=0, max_value=720, default=24, help_text="0 shows the item again.")


@extend_schema(
    tags=["attention"],
    parameters=[
        OpenApiParameter("product", int, description="Only this product's items."),
        OpenApiParameter("area", str, enum=list(services.AREAS)),
        OpenApiParameter("include_snoozed", bool),
    ],
    responses=OpenApiTypes.OBJECT,
)
@api_view(["GET"])
@permission_classes([IsVerifiedOSUser])
def attention_inbox(request):
    query = InboxQuery(data=request.query_params)
    query.is_valid(raise_exception=True)
    items = services.collect(
        request.user,
        product_id=query.validated_data.get("product"),
        area=query.validated_data.get("area"),
        include_snoozed=query.validated_data["include_snoozed"],
    )
    return Response({**services.summary(items), "generated_at": timezone.now(), "items": [services.as_dict(item) for item in items]})


@extend_schema(tags=["attention"], request=SnoozeRequest, responses=OpenApiTypes.OBJECT)
@api_view(["POST"])
@permission_classes([IsVerifiedOSUser])
def attention_snooze(request):
    """Hides one item from the caller's own inbox for some hours; it is personal and changes nothing else."""
    body = SnoozeRequest(data=request.data)
    body.is_valid(raise_exception=True)
    key, hours = body.validated_data["key"], body.validated_data["hours"]
    if hours == 0:
        Snooze.objects.filter(user=request.user, key=key).delete()
        return Response({"key": key, "snoozed_until": None})
    until = timezone.now() + timedelta(hours=hours)
    Snooze.objects.update_or_create(user=request.user, key=key, defaults={"until": until})
    return Response({"key": key, "snoozed_until": until})

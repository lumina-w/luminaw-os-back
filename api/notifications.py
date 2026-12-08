"""A person's notifications and the devices that receive them as Web Push.

Marking as read is safe to queue offline: it keeps the moment the person acted (`action_time`). Subscribing
sends the device's push secret, so the front never queues it.
"""

from django.conf import settings
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from api.profile import SELF_SERVICE
from governance.clock import action_time
from notifications import webpush
from notifications.models import Notification, PushSubscription

PAGE_SIZE = 20


def _iso(value):
    return value.isoformat() if value else None


def _serialize(notification):
    return {
        "id": notification.pk,
        "kind": notification.kind,
        "params": notification.params,
        "object_type": notification.object_type,
        "object_id": notification.object_id,
        "urgent": notification.urgent,
        "created_at": _iso(notification.created_at),
        "read_at": _iso(notification.read_at),
    }


@extend_schema(tags=["notifications"], responses={200: OpenApiTypes.OBJECT})
@api_view(["GET"])
@permission_classes(SELF_SERVICE)
def notification_list(request):
    """Newest first, twenty per page (`?page=`); `?unread=true` keeps the unread ones. `unread` counts them all."""
    mine = Notification.objects.filter(recipient=request.user)
    rows = mine.filter(read_at=None) if request.query_params.get("unread") in ("1", "true") else mine
    try:
        page = max(1, int(request.query_params.get("page", 1)))
    except ValueError:
        page = 1
    start = (page - 1) * PAGE_SIZE
    return Response(
        {
            "count": rows.count(),
            "unread": mine.filter(read_at=None).count(),
            "results": [_serialize(row) for row in rows[start : start + PAGE_SIZE]],
        }
    )


@extend_schema(tags=["notifications"], request=None, responses={204: None})
@api_view(["POST"])
@permission_classes(SELF_SERVICE)
def notification_read(request, pk):
    notification = get_object_or_404(Notification, pk=pk, recipient=request.user)
    if notification.read_at is None:
        notification.read_at = action_time()
        notification.save(update_fields=["read_at"])
    return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(tags=["notifications"], request=None, responses={204: None})
@api_view(["POST"])
@permission_classes(SELF_SERVICE)
def notification_read_all(request):
    """Marks read what existed when the person acted, so a late sync never hides newer notifications."""
    moment = action_time()
    Notification.objects.filter(recipient=request.user, read_at=None, created_at__lte=moment).update(read_at=moment)
    return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(tags=["notifications"], responses={200: OpenApiTypes.OBJECT})
@api_view(["GET"])
@permission_classes(SELF_SERVICE)
def push_settings(request):
    """Whether this server sends Web Push, the `applicationServerKey` to subscribe with, and this person's devices."""
    enabled = webpush.is_configured()
    return Response(
        {
            "enabled": enabled,
            "public_key": settings.WEBPUSH_VAPID_PUBLIC_KEY if enabled else "",
            "devices": PushSubscription.objects.filter(user=request.user).count(),
        }
    )


class SubscriptionKeysSerializer(serializers.Serializer):
    p256dh = serializers.CharField(max_length=255)
    auth = serializers.CharField(max_length=255)


class SubscribeSerializer(serializers.Serializer):
    """The JSON of the browser's PushSubscription."""

    endpoint = serializers.CharField(max_length=webpush.MAX_ENDPOINT_LENGTH)
    keys = SubscriptionKeysSerializer()

    def validate(self, attrs):
        try:
            endpoint, p256dh, auth = webpush.validate_subscription(attrs["endpoint"], attrs["keys"]["p256dh"], attrs["keys"]["auth"])
        except ValueError as exc:
            raise serializers.ValidationError({"endpoint": [str(exc)]}) from None
        return {"endpoint": endpoint, "p256dh": p256dh, "auth": auth}


class UnsubscribeSerializer(serializers.Serializer):
    endpoint = serializers.CharField(max_length=webpush.MAX_ENDPOINT_LENGTH)


@extend_schema(tags=["notifications"], request=SubscribeSerializer, responses={201: None, 409: OpenApiTypes.OBJECT})
@api_view(["POST"])
@permission_classes(SELF_SERVICE)
def push_subscribe(request):
    """Registers this device. A browser that changes hands moves to the person signed in now."""
    if not webpush.is_configured():
        return Response({"detail": "Push notifications are not enabled on this server.", "code": "push_disabled"}, status=status.HTTP_409_CONFLICT)
    serializer = SubscribeSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    PushSubscription.objects.update_or_create(
        endpoint=data["endpoint"],
        defaults={"user": request.user, "p256dh": data["p256dh"], "auth": data["auth"], "user_agent": request.headers.get("User-Agent", "")[:255]},
    )
    return Response(status=status.HTTP_201_CREATED)


@extend_schema(tags=["notifications"], request=UnsubscribeSerializer, responses={204: None})
@api_view(["POST"])
@permission_classes(SELF_SERVICE)
def push_unsubscribe(request):
    serializer = UnsubscribeSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    PushSubscription.objects.filter(user=request.user, endpoint=serializer.validated_data["endpoint"].strip()).delete()
    return Response(status=status.HTTP_204_NO_CONTENT)

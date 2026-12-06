"""Signed-out account recovery for people.

A person who forgot their password resets it with their email and a code from their authenticator
app: both are always required. A person who lost the email, the app or both asks an owner for help;
the request becomes a task assigned to the owner they chose. Neither endpoint tells whether an email
belongs to an account.
"""

import logging

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models import Q
from django.utils import timezone
from django_otp.plugins.otp_totp.models import TOTPDevice
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers, status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import SimpleRateThrottle

from governance import sessions
from governance.audit import record
from governance.models import ChangeRecord, PersonProfile
from governance.roles import GROUP_OF_ROLE, OSRole
from work.models import Department, Priority, Task

logger = logging.getLogger(__name__)
User = get_user_model()

INVALID_RECOVERY = {"detail": "The email or the code is not valid.", "code": "invalid_recovery"}


class RecoveryThrottle(SimpleRateThrottle):
    """Few recovery calls per address: the endpoints are open to anyone signed out."""

    scope = "recovery"

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


def _owners():
    return (
        User.objects.filter(is_active=True)
        .filter(Q(is_superuser=True) | Q(groups__name=GROUP_OF_ROLE[OSRole.OWNER]))
        .exclude(os_agent__isnull=False)
        .distinct()
        .order_by("first_name", "last_name", "username")
    )


def _name(user):
    return user.get_full_name().strip() or user.get_username()


class PasswordResetSerializer(serializers.Serializer):
    email = serializers.EmailField()
    token = serializers.RegexField(r"^[0-9]{6}$")
    new_password = serializers.CharField(trim_whitespace=False, write_only=True)


@extend_schema(tags=["auth"], request=PasswordResetSerializer, responses={200: OpenApiTypes.OBJECT})
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([RecoveryThrottle])
def password_reset(request):
    """Sets a new password from the account's email and a fresh code of its authenticator app.

    Every session of the account ends, so whoever knew the old password is signed out.
    """
    serializer = PasswordResetSerializer(data=request.data)
    if not serializer.is_valid():
        if "new_password" in serializer.errors:
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        return Response(INVALID_RECOVERY, status=status.HTTP_400_BAD_REQUEST)
    data = serializer.validated_data
    matches = list(_people().filter(email__iexact=data["email"])[:2])
    user = matches[0] if len(matches) == 1 else None
    device = TOTPDevice.objects.filter(user=user, confirmed=True).first() if user else None
    # verify_token throttles repeated failures on the device, so codes cannot be guessed here either.
    if device is None or not device.verify_token(data["token"]):
        logger.warning("recovery.password_failed")
        return Response(INVALID_RECOVERY, status=status.HTTP_400_BAD_REQUEST)
    try:
        validate_password(data["new_password"], user)
    except DjangoValidationError as error:
        return Response({"new_password": list(error.messages)}, status=status.HTTP_400_BAD_REQUEST)

    user.set_password(data["new_password"])
    user.save(update_fields=["password"])
    sessions.end_others(user, keep_key="")
    PersonProfile.objects.update_or_create(user=user, defaults={"password_changed_at": timezone.now()})
    record(user, ChangeRecord.Action.UPDATE, "profile", instance=user, note="Password reset with the authenticator code.")
    logger.info("recovery.password_reset user=%s", user.pk)
    return Response({"ok": True})


def _people():
    return User.objects.filter(is_active=True, os_agent__isnull=True)


@extend_schema(
    tags=["auth"],
    responses={200: inline_serializer("RecoveryAdmin", {"id": serializers.IntegerField(), "name": serializers.CharField()}, many=True)},
)
@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([RecoveryThrottle])
def recovery_admins(request):
    """The owners a person can ask for help, by name only."""
    return Response([{"id": user.pk, "name": _name(user)} for user in _owners()])


class ResetRequestSerializer(serializers.Serializer):
    REASONS = {
        "email": "Forgot the email of the account",
        "authenticator": "Lost the authenticator app (OTP)",
        "password": "Forgot the password",
    }

    admin = serializers.IntegerField()
    reason = serializers.ChoiceField(choices=list(REASONS))
    name = serializers.CharField(max_length=150)
    email = serializers.EmailField(required=False, allow_blank=True)
    details = serializers.CharField(max_length=2000)

    def validate_admin(self, value):
        admin = _owners().filter(pk=value).first()
        if admin is None:
            raise serializers.ValidationError("Choose one of the administrators.")
        return admin

    def validate(self, attrs):
        if attrs["reason"] != "email" and not attrs.get("email"):
            raise serializers.ValidationError({"email": ["Enter the email of your account."]})
        return attrs


@extend_schema(tags=["auth"], request=ResetRequestSerializer, responses={202: OpenApiTypes.OBJECT})
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([RecoveryThrottle])
def reset_request(request):
    """Asks an owner to restore access: becomes a high-priority task assigned to that owner."""
    serializer = ResetRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    admin = data["admin"]
    reason = ResetRequestSerializer.REASONS[data["reason"]]
    lines = [
        f"Reason: {reason}.",
        f"Name given: {data['name'].strip()}",
        f"Email given: {data.get('email') or '-'}",
        "",
        "What they need:",
        data["details"].strip(),
        "",
        "Confirm who is asking through a known channel before resetting the password or the authenticator.",
    ]
    task = Task.objects.create(
        title=f"Access reset request: {data['name'].strip()}"[:200],
        description="\n".join(lines),
        department=Department.OPERATIONS,
        priority=Priority.HIGH,
        assignee=admin,
        params={"kind": "access_reset", "reason": data["reason"]},
    )
    logger.info("recovery.reset_requested task=%s admin=%s", task.pk, admin.pk)
    return Response({"ok": True}, status=status.HTTP_202_ACCEPTED)

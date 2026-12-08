"""Signed-out account recovery for people.

A person who forgot their password resets it with their email and a one-time code, which they choose
to receive by email or read from their authenticator app. A person who lost the email, the app or
both asks an owner for help; the request becomes a task assigned to the owner they chose. No endpoint
tells whether an email belongs to an account.
"""

import logging

from django.core.mail import send_mail

from django.contrib.auth import get_user_model
from django.core import signing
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
from governance.models import ChangeRecord, PasswordResetCode, PersonProfile
from governance.roles import GROUP_OF_ROLE, OSRole
from work.models import Department, Priority, Task

logger = logging.getLogger(__name__)
User = get_user_model()

INVALID_RECOVERY = {"detail": "The email or the code is not valid.", "code": "invalid_recovery"}
INVALID_RESET = {"detail": "The verification expired. Verify the code again.", "code": "reset_expired"}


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


def _person_by_email(email):
    matches = list(_people().filter(email__iexact=email)[:2])
    return matches[0] if len(matches) == 1 else None


class ResetCodeSerializer(serializers.Serializer):
    email = serializers.EmailField()


@extend_schema(tags=["auth"], request=ResetCodeSerializer, responses={202: OpenApiTypes.OBJECT})
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([RecoveryThrottle])
def password_reset_code(request):
    """Mails a one-time code to the account's email. Answers the same whether the email has an account."""
    serializer = ResetCodeSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = _person_by_email(serializer.validated_data["email"])
    if user is not None:
        code = PasswordResetCode.issue(user)
        minutes = int(PasswordResetCode.LIFETIME.total_seconds() // 60)
        try:
            send_mail(
                "Lúmina OS password reset code",
                f"Your code to reset your Lúmina OS password is {code}. It expires in {minutes} minutes.\n\n"
                "If you did not ask for it, ignore this email: your password stays the same.",
                None,
                [user.email],
                fail_silently=False,
            )
        except Exception:
            logger.exception("recovery.code_mail_failed user=%s", user.pk)
        else:
            logger.info("recovery.code_sent user=%s", user.pk)
    return Response({"ok": True}, status=status.HTTP_202_ACCEPTED)


RESET_SALT = "api.recovery.password-reset"
RESET_MAX_AGE = 15 * 60


def _reset_token(user, method):
    # The password hash tail makes the token die once the password changes, so it works once.
    return signing.dumps({"u": user.pk, "p": user.password[-12:], "m": method}, salt=RESET_SALT)


def _user_of_reset_token(token):
    try:
        data = signing.loads(token, salt=RESET_SALT, max_age=RESET_MAX_AGE)
    except signing.BadSignature:
        return None, None
    user = _people().filter(pk=data.get("u")).first()
    if user is None or user.password[-12:] != data.get("p"):
        return None, None
    return user, data.get("m")


class ResetVerifySerializer(serializers.Serializer):
    METHODS = ("email", "authenticator")

    method = serializers.ChoiceField(choices=METHODS)
    email = serializers.EmailField()
    token = serializers.RegexField(r"^[0-9]{6}$")


@extend_schema(
    tags=["auth"],
    request=ResetVerifySerializer,
    responses={200: inline_serializer("PasswordResetVerified", {"reset_token": serializers.CharField()})},
)
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([RecoveryThrottle])
def password_reset_verify(request):
    """Checks the account's email and a fresh code: mailed (method email) or from its authenticator app.

    Answers a reset token, valid fifteen minutes and for one password change.
    """
    serializer = ResetVerifySerializer(data=request.data)
    if not serializer.is_valid():
        return Response(INVALID_RECOVERY, status=status.HTTP_400_BAD_REQUEST)
    data = serializer.validated_data
    user = _person_by_email(data["email"])
    if data["method"] == "email":
        # Five wrong guesses spend the code, so it cannot be guessed either.
        verified = user is not None and PasswordResetCode.redeem(user, data["token"])
    else:
        device = TOTPDevice.objects.filter(user=user, confirmed=True).first() if user else None
        # verify_token throttles repeated failures on the device, so codes cannot be guessed here either.
        verified = device is not None and device.verify_token(data["token"])
    if not verified:
        logger.warning("recovery.verify_failed")
        return Response(INVALID_RECOVERY, status=status.HTTP_400_BAD_REQUEST)
    logger.info("recovery.verified user=%s method=%s", user.pk, data["method"])
    return Response({"reset_token": _reset_token(user, data["method"])})


class PasswordResetSerializer(serializers.Serializer):
    reset_token = serializers.CharField()
    new_password = serializers.CharField(trim_whitespace=False, write_only=True)


@extend_schema(tags=["auth"], request=PasswordResetSerializer, responses={200: OpenApiTypes.OBJECT})
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([RecoveryThrottle])
def password_reset(request):
    """Sets a new password with the token of a verified code. Every session of the account ends."""
    serializer = PasswordResetSerializer(data=request.data)
    if not serializer.is_valid():
        if "new_password" in serializer.errors:
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        return Response(INVALID_RESET, status=status.HTTP_400_BAD_REQUEST)
    data = serializer.validated_data
    user, method = _user_of_reset_token(data["reset_token"])
    if user is None:
        return Response(INVALID_RESET, status=status.HTTP_400_BAD_REQUEST)
    try:
        validate_password(data["new_password"], user)
    except DjangoValidationError as error:
        return Response({"new_password": list(error.messages)}, status=status.HTTP_400_BAD_REQUEST)

    user.set_password(data["new_password"])
    user.save(update_fields=["password"])
    sessions.end_others(user, keep_key="")
    PersonProfile.objects.update_or_create(user=user, defaults={"password_changed_at": timezone.now()})
    record(user, ChangeRecord.Action.UPDATE, "profile", instance=user, note=f"Password reset with the {'emailed' if method == 'email' else 'authenticator'} code.")
    logger.info("recovery.password_reset user=%s", user.pk)
    return Response({"ok": True})


def _people():
    return User.objects.filter(is_active=True, os_agent__isnull=True)


@extend_schema(
    tags=["auth"],
    responses={200: inline_serializer("RecoveryOwner", {"id": serializers.IntegerField(), "name": serializers.CharField()}, many=True)},
)
@api_view(["GET"])
@permission_classes([AllowAny])
@throttle_classes([RecoveryThrottle])
def recovery_owners(request):
    """The owners a person can ask for help, by name only."""
    return Response([{"id": user.pk, "name": _name(user)} for user in _owners()])


class ResetRequestSerializer(serializers.Serializer):
    REASONS = {
        "email": "Forgot the email of the account",
        "authenticator": "Lost the authenticator app (OTP)",
        "password": "Forgot the password",
    }

    owner = serializers.IntegerField()
    reason = serializers.ChoiceField(choices=list(REASONS))
    name = serializers.CharField(max_length=150)
    email = serializers.EmailField(required=False, allow_blank=True)
    details = serializers.CharField(max_length=2000)

    def validate_owner(self, value):
        owner = _owners().filter(pk=value).first()
        if owner is None:
            raise serializers.ValidationError("Choose one of the owners.")
        return owner

    def validate(self, attrs):
        if attrs["reason"] != "email" and not attrs.get("email"):
            raise serializers.ValidationError({"email": ["Enter the email of your account."]})
        return attrs


def _tell_owner(owner, task):
    """Emails the chosen owner right away; the task also waits in their attention inbox."""
    if not owner.email:
        return
    try:
        send_mail(f"Lúmina OS: {task.title}", f"{task.description}\n\nThe request is task {task.pk} in Lúmina OS, assigned to you.", None, [owner.email], fail_silently=False)
    except Exception:
        logger.exception("recovery.owner_mail_failed task=%s", task.pk)


@extend_schema(tags=["auth"], request=ResetRequestSerializer, responses={202: OpenApiTypes.OBJECT})
@api_view(["POST"])
@permission_classes([AllowAny])
@throttle_classes([RecoveryThrottle])
def reset_request(request):
    """Asks an owner to restore access: becomes a high-priority task assigned to that owner."""
    serializer = ResetRequestSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    owner = data["owner"]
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
        assignee=owner,
        params={"kind": "access_reset", "reason": data["reason"]},
    )
    logger.info("recovery.reset_requested task=%s owner=%s", task.pk, owner.pk)
    _tell_owner(owner, task)
    return Response({"ok": True}, status=status.HTTP_202_ACCEPTED)

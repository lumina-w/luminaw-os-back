"""Self-service profile: a person edits their own name, username, email, password, authenticator and photo.

The email, the password and the authenticator app are what sign someone in, so changing any of them needs
a fresh code from the authenticator app the session was verified with. The username is always the
part of the email before "@", so it follows the email and is never edited on its own. Names, email
and job title are company data: only the owner changes them here, and every email is on the company
domain. Every identity field is required. Roles stay with the owner (People module).
"""

import re
import logging
from zoneinfo import available_timezones
from base64 import b32encode
from io import BytesIO

from django.contrib.auth import get_user_model, update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import HttpResponse
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django_otp import login as otp_login
from django_otp.plugins.otp_totp.models import TOTPDevice
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, inline_serializer
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework import serializers, status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import BasePermission
from rest_framework.response import Response

from governance import sessions
from governance.access import access_for, account_status
from governance.audit import record
from governance.identity import COMPANY_EMAIL_DOMAIN, is_person_name, split_full_name
from governance.models import AgentToken, ChangeRecord, Invitation, Membership, PersonProfile, ProfilePhoto, SignInSession
from os_ui.models import AuditEvent, Product
from work.models import Department
from os_ui.security import qr_code_svg

from api.permissions import IsVerifiedOSUser

logger = logging.getLogger(__name__)
User = get_user_model()

PHOTO_MAX_BYTES = 5 * 1024 * 1024
PHOTO_MAX_PIXELS = 40_000_000
PHOTO_SIZE = 512
PHOTO_FORMATS = {"JPEG", "PNG", "WEBP"}
NAME_FIELDS = ("first_name", "last_name", "username", "email")
PENDING_DEVICE_NAME = "Authenticator app (pending replacement)"
PROFILE_FIELDS = ("job_title", "id_document_type", "id_document", "phone", "birth_date", "language", "timezone")
# Company and personal data only the owner changes; language and time zone are everyone's.
OWNER_PROFILE_FIELDS = ("job_title", "id_document_type", "id_document", "phone", "birth_date")
ACTIVITY_PAGE_SIZE = 20


def _clean(value):
    return value.strip() if isinstance(value, str) else value


def _plain(value):
    """A value as the change record stores it (JSON)."""
    return value.isoformat() if hasattr(value, "isoformat") else value


def username_of(email):
    return email.strip().split("@", 1)[0]


def profile_of(user):
    return PersonProfile.objects.get_or_create(user=user)[0]


class IsPerson(BasePermission):
    """Agents sign in with a token and have no profile, password or authenticator app."""

    message = "Agents have no profile."

    def has_permission(self, request, view):
        return not isinstance(request.auth, AgentToken)


SELF_SERVICE = [IsVerifiedOSUser, IsPerson]


def _code_is_valid(request, token):
    """Verify against the device that verified this session; django-otp throttles repeated failures."""
    token = (token or "").strip()
    device = getattr(request.user, "otp_device", None)
    if device is None or len(token) != 6 or not token.isdigit():
        return False
    return bool(device.verify_token(token))


def _invalid_code():
    return Response(
        {"token": ["That code is not valid. Wait for a new code and try again."], "code": "invalid_token"},
        status=status.HTTP_400_BAD_REQUEST,
    )


def _payload(request):
    from api.views import _auth_payload

    return Response(_auth_payload(request))


DOCUMENT_NUMBER = re.compile(r"^[0-9]{4,15}$")
# Passports carry letters too.
PASSPORT_NUMBER = re.compile(r"^[A-Z0-9]{5,20}$")
# Digits, an optional leading "+", and spaces or hyphens between groups.
PHONE_NUMBER = re.compile(r"^\+?[0-9](?:[ -]?[0-9]){6,14}$")


class ProfileUpdateSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=301, required=False, write_only=True)
    first_name = serializers.CharField(max_length=150, required=False)
    last_name = serializers.CharField(max_length=150, required=False)
    email = serializers.EmailField(max_length=254, required=False)
    job_title = serializers.CharField(max_length=120, required=False)
    id_document_type = serializers.ChoiceField(choices=PersonProfile.DocumentType.choices, required=False)
    id_document = serializers.CharField(max_length=40, required=False)
    phone = serializers.CharField(max_length=20, required=False)
    birth_date = serializers.DateField(required=False)
    language = serializers.ChoiceField(choices=[("", "Browser"), *PersonProfile.Language.choices], required=False)
    timezone = serializers.CharField(max_length=64, required=False)
    token = serializers.CharField(required=False, allow_blank=True, write_only=True)

    def validate_first_name(self, value):
        if not is_person_name(value):
            raise serializers.ValidationError("Use letters only.")
        return value

    validate_last_name = validate_first_name

    def validate(self, attrs):
        if "full_name" in attrs:
            split = split_full_name(attrs.pop("full_name"))
            if split is None:
                raise serializers.ValidationError({"full_name": ["Enter a first name and a last name, with letters only."]})
            attrs["first_name"], attrs["last_name"] = split
        if "id_document" in attrs:
            kind = attrs.get("id_document_type") or profile_of(self.context["request"].user).id_document_type
            number = attrs["id_document"].strip().upper()
            pattern = PASSPORT_NUMBER if kind == PersonProfile.DocumentType.PASSPORT else DOCUMENT_NUMBER
            if not pattern.match(number):
                message = "Use 5 to 20 letters and digits." if pattern is PASSPORT_NUMBER else "Use digits only."
                raise serializers.ValidationError({"id_document": [message]})
            attrs["id_document"] = number
        return attrs

    def validate_phone(self, value):
        value = value.strip()
        if not PHONE_NUMBER.match(value):
            raise serializers.ValidationError("Use digits, with an optional leading +.")
        return value

    def validate_birth_date(self, value):
        if value > timezone.localdate() or value.year < 1900:
            raise serializers.ValidationError("Enter a real date of birth.")
        return value

    def validate_timezone(self, value):
        if value not in available_timezones():
            raise serializers.ValidationError("Choose a time zone from the list.")
        return value

    def validate_email(self, value):
        value = value.strip()
        if not value.lower().endswith(f"@{COMPANY_EMAIL_DOMAIN}"):
            raise serializers.ValidationError(f"Use a company email ending in @{COMPANY_EMAIL_DOMAIN}.")
        user = self.context["request"].user
        if User.objects.filter(email__iexact=value).exclude(pk=user.pk).exists():
            raise serializers.ValidationError("Another account already uses this email.")
        if User.objects.filter(username__iexact=username_of(value)).exclude(pk=user.pk).exists():
            raise serializers.ValidationError("Another account already uses the username of this email.")
        return value


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(trim_whitespace=False, write_only=True)
    new_password = serializers.CharField(trim_whitespace=False, write_only=True)
    token = serializers.CharField(write_only=True)

    def validate_new_password(self, value):
        try:
            validate_password(value, self.context["request"].user)
        except DjangoValidationError as error:
            raise serializers.ValidationError(list(error.messages)) from error
        return value

    def validate_current_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("The current password is not correct.")
        return value


@extend_schema(tags=["profile"], request=ProfileUpdateSerializer, responses={200: OpenApiTypes.OBJECT})
@api_view(["PATCH"])
@permission_classes(SELF_SERVICE)
def profile_update(request):
    user = request.user
    serializer = ProfileUpdateSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    data = dict(serializer.validated_data)
    if "email" in data:
        data["username"] = username_of(data["email"])
    profile = profile_of(user)
    changes = [field for field in NAME_FIELDS if field in data and data[field].strip() != getattr(user, field)]
    changes += [field for field in OWNER_PROFILE_FIELDS if field in data and _clean(data[field]) != getattr(profile, field)]
    access = access_for(user)
    if changes and not (access and access.is_owner):
        return Response(
            {"detail": "Only the owner changes names, email, job title, ID document and date of birth.", "code": "owner_only"},
            status=status.HTTP_403_FORBIDDEN,
        )
    before = {field: getattr(user, field) for field in NAME_FIELDS}
    email_changes = "email" in data and data["email"].lower() != user.email.lower()
    if email_changes and not _code_is_valid(request, data.get("token")):
        return _invalid_code()

    for field in NAME_FIELDS:
        if field in data:
            setattr(user, field, data[field].strip())
    after = {field: getattr(user, field) for field in NAME_FIELDS}
    if after != before:
        user.save(update_fields=list(NAME_FIELDS))
        if email_changes:
            logger.info("profile.email_changed user=%s", user.pk)
    profile_before = {field: _plain(getattr(profile, field)) for field in PROFILE_FIELDS}
    for field in PROFILE_FIELDS:
        if field in data:
            setattr(profile, field, _clean(data[field]))
    profile_after = {field: _plain(getattr(profile, field)) for field in PROFILE_FIELDS}
    if profile_after != profile_before:
        profile.save()
    if after != before or profile_after != profile_before:
        record(user, ChangeRecord.Action.UPDATE, "profile", instance=user, before={**before, **profile_before}, after={**after, **profile_after})
    return _payload(request)


@extend_schema(tags=["profile"], request=PasswordChangeSerializer, responses={200: OpenApiTypes.OBJECT})
@api_view(["POST"])
@permission_classes(SELF_SERVICE)
def profile_password(request):
    serializer = PasswordChangeSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    if not _code_is_valid(request, serializer.validated_data["token"]):
        return _invalid_code()

    user = request.user
    user.set_password(serializer.validated_data["new_password"])
    user.save(update_fields=["password"])
    old_key = request.session.session_key
    # Keeps this session signed in and verified; every other session of the account ends.
    update_session_auth_hash(request, user)
    sessions.rekey(old_key, request)
    sessions.end_others(user, request.session.session_key)
    profile = profile_of(user)
    profile.password_changed_at = timezone.now()
    profile.save(update_fields=["password_changed_at"])
    record(user, ChangeRecord.Action.UPDATE, "profile", instance=user, note="Password changed.")
    logger.info("profile.password_changed user=%s", user.pk)
    return _payload(request)


class AuthenticatorReplaceSerializer(serializers.Serializer):
    token = serializers.CharField(write_only=True)
    new_token = serializers.CharField(write_only=True)


@extend_schema(
    tags=["profile"],
    methods=["GET"],
    request=None,
    responses={200: inline_serializer("AuthenticatorSetup", {"secret": serializers.CharField(), "otpauth_url": serializers.CharField(), "qr_svg": serializers.CharField()})},
)
@extend_schema(tags=["profile"], methods=["POST"], request=AuthenticatorReplaceSerializer, responses={200: OpenApiTypes.OBJECT})
@api_view(["GET", "POST"])
@permission_classes(SELF_SERVICE)
def profile_authenticator(request):
    """Moves the account to a new authenticator app; the current one keeps working until the swap.

    GET returns the key of a pending device. POST needs a code from the current app (it is the person)
    and one from the new app (it was scanned), then the new device replaces every other one.
    """
    user = request.user
    pending = TOTPDevice.objects.filter(user=user, confirmed=False, name=PENDING_DEVICE_NAME).first()
    if request.method == "GET":
        pending = pending or TOTPDevice.objects.create(user=user, name=PENDING_DEVICE_NAME, confirmed=False)
        return Response(
            {"secret": b32encode(pending.bin_key).decode(), "otpauth_url": pending.config_url, "qr_svg": qr_code_svg(pending.config_url)}
        )

    serializer = AuthenticatorReplaceSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    if not _code_is_valid(request, serializer.validated_data["token"]):
        return _invalid_code()
    new_token = serializer.validated_data["new_token"].strip()
    if pending is None or len(new_token) != 6 or not new_token.isdigit() or not pending.verify_token(new_token):
        return Response(
            {"new_token": ["That code from the new app is not valid. Scan the code again and try the newest code."], "code": "invalid_new_token"},
            status=status.HTTP_400_BAD_REQUEST,
        )

    with transaction.atomic():
        TOTPDevice.objects.filter(user=user).exclude(pk=pending.pk).delete()
        pending.name = "Authenticator app"
        pending.confirmed = True
        pending.save(update_fields=["name", "confirmed"])
    otp_login(request, pending)
    record(user, ChangeRecord.Action.UPDATE, "profile", instance=user, note="Authenticator app replaced.")
    logger.info("profile.authenticator_replaced user=%s", user.pk)
    return _payload(request)


def _reencode(upload):
    """A square WebP of the upload, or None when it is not a usable JPEG, PNG or WebP image.

    Re-encoding drops metadata such as GPS coordinates and anything smuggled inside the file.
    """
    try:
        with Image.open(upload) as image:
            if image.format not in PHOTO_FORMATS or image.width * image.height > PHOTO_MAX_PIXELS:
                return None
            image = ImageOps.exif_transpose(image).convert("RGBA")
            image = ImageOps.fit(image, (PHOTO_SIZE, PHOTO_SIZE), Image.Resampling.LANCZOS)
            buffer = BytesIO()
            image.save(buffer, "WEBP", quality=85)
            return buffer.getvalue()
    except (UnidentifiedImageError, OSError, ValueError, Image.DecompressionBombError):
        return None


@extend_schema(
    tags=["profile"],
    request={"multipart/form-data": inline_serializer("ProfilePhotoUpload", {"photo": serializers.ImageField()})},
    responses={200: OpenApiTypes.OBJECT},
)
@api_view(["PUT", "DELETE"])
@permission_classes(SELF_SERVICE)
@parser_classes([MultiPartParser])
def profile_photo(request):
    user = request.user
    if request.method == "DELETE":
        deleted, _ = ProfilePhoto.objects.filter(user=user).delete()
        if deleted:
            record(user, ChangeRecord.Action.DELETE, "profile", instance=user, note="Photo removed.")
        return _payload(request)

    upload = request.FILES.get("photo")
    if upload is None:
        return Response({"photo": ["Choose a photo to upload."]}, status=status.HTTP_400_BAD_REQUEST)
    if upload.size > PHOTO_MAX_BYTES:
        return Response({"photo": ["The photo must be 5 MB or smaller."]}, status=status.HTTP_400_BAD_REQUEST)
    image = _reencode(upload)
    if image is None:
        return Response({"photo": ["Upload a JPEG, PNG or WebP image."]}, status=status.HTTP_400_BAD_REQUEST)

    ProfilePhoto.objects.update_or_create(user=user, defaults={"image": image, "content_type": "image/webp"})
    record(user, ChangeRecord.Action.UPDATE, "profile", instance=user, note="Photo updated.")
    return _payload(request)


@extend_schema(tags=["profile"], responses={(200, "image/webp"): OpenApiTypes.BINARY})
@api_view(["GET"])
@permission_classes([IsVerifiedOSUser])
def user_photo(request, pk):
    photo = get_object_or_404(ProfilePhoto, user_id=pk)
    response = HttpResponse(bytes(photo.image), content_type=photo.content_type)
    # The URL carries the upload time, so a new photo gets a new URL.
    response["Cache-Control"] = "private, max-age=86400"
    return response


def photo_url(user):
    updated_at = ProfilePhoto.objects.filter(user=user).values_list("updated_at", flat=True).first()
    if updated_at is None:
        return None
    return f"/api/v1/users/{user.pk}/photo/?v={int(updated_at.timestamp())}"


def _iso(value):
    return value.isoformat() if value else None


@extend_schema(tags=["profile"], responses={200: OpenApiTypes.OBJECT})
@api_view(["GET"])
@permission_classes(SELF_SERVICE)
def profile_details(request):
    """Everything the profile shows beyond the signed-in summary, read only."""
    user = request.user
    profile = profile_of(user)
    access = access_for(user)
    membership = Membership.objects.filter(user=user).first()
    invitation = Invitation.objects.filter(accepted_user=user).select_related("created_by").first()
    approval = ChangeRecord.objects.filter(action=ChangeRecord.Action.APPROVE, object_type="people", object_id=user.pk).order_by("-created_at").first()
    device = TOTPDevice.objects.filter(user=user, confirmed=True).order_by("created_at").first()
    product_ids = None if access is None else access.product_ids
    products = Product.objects.all() if product_ids is None else Product.objects.filter(pk__in=product_ids)
    departments = membership.departments if membership else []
    return Response(
        {
            "job_title": profile.job_title,
            "id_document_type": profile.id_document_type,
            "id_document": profile.id_document,
            "phone": profile.phone,
            "birth_date": _plain(profile.birth_date),
            "departments": [{"key": key, "label": Department(key).label} for key in departments if key in Department.values],
            "all_products": product_ids is None,
            "products": [{"id": product.pk, "name": product.name} for product in products.order_by("name")],
            "sections": sorted(access.sections) if access is not None else [],
            "requestable_sections": sorted(access.requestable) if access is not None else [],
            "can_request_changes": bool(membership and membership.can_request_changes),
            "account_status": account_status(user),
            "date_joined": _iso(user.date_joined),
            "last_login": _iso(user.last_login),
            "invited_by": invitation.created_by.get_full_name().strip() or invitation.created_by.get_username() if invitation else None,
            "invited_at": _iso(invitation.created_at) if invitation else None,
            "approved_at": _iso(approval.created_at) if approval else None,
            "mfa_since": _iso(device.created_at) if device else None,
            "password_changed_at": _iso(profile.password_changed_at),
            "language": profile.language,
            "timezone": profile.timezone,
        }
    )


@extend_schema(tags=["profile"], responses={200: OpenApiTypes.OBJECT})
@api_view(["GET"])
@permission_classes(SELF_SERVICE)
def profile_sessions(request):
    current = request.session.session_key
    return Response(
        [
            {"id": row.pk, "user_agent": row.user_agent, "created_at": _iso(row.created_at), "expires_at": _iso(expires), "current": row.session_key == current}
            for row, expires in sessions.live(request.user)
        ]
    )


@extend_schema(tags=["profile"], request=None, responses={204: None})
@api_view(["DELETE"])
@permission_classes(SELF_SERVICE)
def profile_session_end(request, pk):
    row = get_object_or_404(SignInSession, pk=pk, user=request.user)
    if row.session_key == request.session.session_key:
        return Response({"detail": "Sign out to end this session.", "code": "current_session"}, status=status.HTTP_409_CONFLICT)
    sessions.end(row)
    record(request.user, ChangeRecord.Action.UPDATE, "profile", instance=request.user, note="Session ended.")
    return Response(status=status.HTTP_204_NO_CONTENT)


@extend_schema(tags=["profile"], responses={200: OpenApiTypes.OBJECT})
@api_view(["GET"])
@permission_classes(SELF_SERVICE)
def profile_activity(request):
    """The person's whole history of changes and sign-ins, newest first, a page at a time (`?page=`)."""
    user = request.user
    try:
        page = max(1, int(request.query_params.get("page", 1)))
    except ValueError:
        page = 1
    changes_qs = ChangeRecord.objects.filter(actor=user).order_by("-created_at")
    sign_ins_qs = AuditEvent.objects.filter(user=user, action=AuditEvent.Action.LOGIN).order_by("-created_at")
    count = changes_qs.count() + sign_ins_qs.count()
    # The newest `end` rows of the merged history are among the newest `end` of each source.
    end = page * ACTIVITY_PAGE_SIZE
    changes = [
        {"kind": "change", "action": item.action, "object_type": item.object_type, "object_label": item.object_label, "note": item.note, "at": _iso(item.created_at)}
        for item in changes_qs[:end]
    ]
    sign_ins = [
        {"kind": "sign_in", "action": "login", "object_type": "", "object_label": "", "note": "", "at": _iso(at)}
        for at in sign_ins_qs.values_list("created_at", flat=True)[:end]
    ]
    merged = sorted(changes + sign_ins, key=lambda item: item["at"], reverse=True)
    return Response({"count": count, "page": page, "page_size": ACTIVITY_PAGE_SIZE, "results": merged[end - ACTIVITY_PAGE_SIZE : end]})

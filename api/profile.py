"""Self-service profile: a person edits their own name, email, password and photo.

The email and the password are what sign someone in, so changing either needs a fresh code from the
authenticator app the session was verified with. Roles stay with the owner (People module).
"""

import logging
from io import BytesIO

from django.contrib.auth import get_user_model, update_session_auth_hash
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema, inline_serializer
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework import serializers, status
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import BasePermission
from rest_framework.response import Response

from governance.audit import record
from governance.models import AgentToken, ChangeRecord, ProfilePhoto

from .permissions import IsVerifiedOSUser

logger = logging.getLogger(__name__)
User = get_user_model()

PHOTO_MAX_BYTES = 5 * 1024 * 1024
PHOTO_MAX_PIXELS = 40_000_000
PHOTO_SIZE = 512
PHOTO_FORMATS = {"JPEG", "PNG", "WEBP"}
NAME_FIELDS = ("first_name", "last_name", "email")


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
    from .views import _auth_payload

    return Response(_auth_payload(request))


class ProfileUpdateSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150, required=False)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    email = serializers.EmailField(max_length=254, required=False)
    token = serializers.CharField(required=False, allow_blank=True, write_only=True)

    def validate_email(self, value):
        value = value.strip()
        user = self.context["request"].user
        if User.objects.filter(email__iexact=value).exclude(pk=user.pk).exists():
            raise serializers.ValidationError("Another account already uses this email.")
        return value


class PasswordChangeSerializer(serializers.Serializer):
    new_password = serializers.CharField(trim_whitespace=False, write_only=True)
    token = serializers.CharField(write_only=True)

    def validate_new_password(self, value):
        try:
            validate_password(value, self.context["request"].user)
        except DjangoValidationError as error:
            raise serializers.ValidationError(list(error.messages)) from error
        return value


@extend_schema(tags=["profile"], request=ProfileUpdateSerializer, responses={200: OpenApiTypes.OBJECT})
@api_view(["PATCH"])
@permission_classes(SELF_SERVICE)
def profile_update(request):
    user = request.user
    serializer = ProfileUpdateSerializer(data=request.data, context={"request": request})
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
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
        record(user, ChangeRecord.Action.UPDATE, "profile", instance=user, before=before, after=after)
        if email_changes:
            logger.info("profile.email_changed user=%s", user.pk)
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
    # Keeps this session signed in and verified; every other session of the account ends.
    update_session_auth_hash(request, user)
    record(user, ChangeRecord.Action.UPDATE, "profile", instance=user, note="Password changed.")
    logger.info("profile.password_changed user=%s", user.pk)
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

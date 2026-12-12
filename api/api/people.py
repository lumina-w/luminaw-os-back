"""Invitations, enrolment and user administration (api/docs/roles-and-permissions.md, Invitations and user administration)."""

from django.conf import settings
from django.contrib.auth import get_user_model, login
from django.contrib.auth.models import Group
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from django_otp import user_has_device
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from governance.access import account_status, is_agent, role_from_groups
from governance.audit import record
from governance.identity import company_identity, is_person_name, split_full_name
from governance.models import ChangeRecord
from governance.models import Invitation, Membership, PersonProfile
from governance.roles import GROUP_OF_ROLE, ROLE_GROUPS, OSRole
from os_ui.models import Product
from work.models import Department
from os_ui.security import qr_code_svg

from api.permissions import IsOwner

User = get_user_model()


def _email_taken(email):
    return User.objects.filter(email__iexact=email).exists()


def _validate_grants(role, sections, can_request_changes):
    """Reuse the model rules so invitations and memberships accept exactly the same grants."""
    probe = Invitation(role=role, sections=sections, can_request_changes=can_request_changes)
    try:
        probe.clean()
    except DjangoValidationError as exc:
        raise serializers.ValidationError(exc.message_dict) from exc


class InvitationSerializer(serializers.ModelSerializer):
    products = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all(), many=True, required=False)
    expires_in_days = serializers.IntegerField(write_only=True, min_value=1, max_value=30, default=7)
    state = serializers.CharField(read_only=True)
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = Invitation
        fields = [
            "id",
            "email",
            "role",
            "products",
            "sections",
            "can_request_changes",
            "expires_in_days",
            "state",
            "expires_at",
            "created_at",
            "created_by_name",
            "accepted_user",
        ]
        read_only_fields = ["expires_at", "created_at", "accepted_user"]

    def get_created_by_name(self, obj) -> str:
        return obj.created_by.get_full_name().strip() or obj.created_by.get_username()

    def validate_email(self, value):
        if _email_taken(value):
            raise serializers.ValidationError("An account with this email already exists.")
        if Invitation.objects.usable().filter(email__iexact=value).exists():
            raise serializers.ValidationError("This email already has a pending invitation.")
        return value.strip().lower()

    def validate(self, attrs):
        _validate_grants(attrs["role"], attrs.get("sections", []), attrs.get("can_request_changes", False))
        return attrs


def _invite_url(request, token):
    """The link points at the front. Its origin is the caller's, which CSRF already restricts to trusted origins."""
    origin = request.headers.get("Origin", "")
    base = origin if origin in settings.CSRF_TRUSTED_ORIGINS else request.build_absolute_uri("/").rstrip("/")
    return f"{base}/invite/{token}"


@extend_schema(tags=["people"])
class InvitationViewSet(mixins.ListModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    serializer_class = InvitationSerializer
    permission_classes = [IsOwner]

    def get_queryset(self):
        return Invitation.objects.select_related("created_by").prefetch_related("products")

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        products = data.pop("products", [])
        days = data.pop("expires_in_days")
        invitation, token = Invitation.issue(days=days, created_by=request.user, **data)
        invitation.products.set(products)
        url = _invite_url(request, token)
        body = self.get_serializer(invitation).data
        record(request.user, ChangeRecord.Action.INVITE, "invitations", instance=invitation, after=body)
        # The raw link exists only in this response; the database keeps its hash.
        body.update({"invite_url": url, "qr_svg": qr_code_svg(url)})
        return Response(body, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def revoke(self, request, pk=None):
        invitation = self.get_object()
        if invitation.state != Invitation.State.PENDING:
            return Response({"detail": "Only a pending invitation can be revoked.", "code": "not_pending"}, status=status.HTTP_409_CONFLICT)
        invitation.revoked_at = timezone.now()
        invitation.save(update_fields=["revoked_at"])
        record(request.user, ChangeRecord.Action.REVOKE, "invitations", instance=invitation)
        return Response(self.get_serializer(invitation).data)


class AcceptInvitationSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150)
    last_name = serializers.CharField(max_length=150)
    password = serializers.CharField(write_only=True, max_length=128)


@extend_schema(tags=["auth"], request=AcceptInvitationSerializer, responses=OpenApiTypes.OBJECT)
@api_view(["GET", "POST"])
@permission_classes([AllowAny])
def accept_invitation(request, token):
    """Read an invitation by its token, or accept it: the account starts pending until the owner approves it."""
    invitation = Invitation.find_usable(token)
    if invitation is None:
        return Response({"detail": "This invitation is invalid, used, revoked or expired.", "code": "invalid_invitation"}, status=status.HTTP_404_NOT_FOUND)
    if request.method == "GET":
        return Response({"email": invitation.email, "role": invitation.role, "expires_at": invitation.expires_at.isoformat()})

    serializer = AcceptInvitationSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    first_name, last_name = data["first_name"].strip(), data["last_name"].strip()
    identity = company_identity(first_name, last_name)
    if identity is None:
        return Response({"last_name": ["Enter a first name and a last name with letters."]}, status=status.HTTP_400_BAD_REQUEST)
    # The invitation went to any address; the account signs in with its company email.
    username, email = identity
    candidate = User(username=username, email=email, first_name=first_name, last_name=last_name)
    try:
        validate_password(data["password"], user=candidate)
    except DjangoValidationError as exc:
        return Response({"password": exc.messages}, status=status.HTTP_400_BAD_REQUEST)
    if _email_taken(invitation.email) or User.objects.filter(username__iexact=invitation.email).exists():
        return Response({"detail": "An account with this email already exists.", "code": "email_taken"}, status=status.HTTP_409_CONFLICT)

    with transaction.atomic():
        invitation = Invitation.objects.select_for_update().get(pk=invitation.pk)
        if invitation.state != Invitation.State.PENDING:
            return Response({"detail": "This invitation was already used.", "code": "invalid_invitation"}, status=status.HTTP_404_NOT_FOUND)
        candidate.set_password(data["password"])
        candidate.save()
        candidate.groups.add(Group.objects.get_or_create(name=GROUP_OF_ROLE[OSRole(invitation.role)])[0])
        membership = Membership.objects.create(
            user=candidate,
            sections=invitation.sections,
            can_request_changes=invitation.can_request_changes,
            status=Membership.Status.PENDING,
        )
        membership.products.set(invitation.products.all())
        invitation.accepted_at = timezone.now()
        invitation.accepted_user = candidate
        invitation.save(update_fields=["accepted_at", "accepted_user"])
        record(candidate, ChangeRecord.Action.ACCEPT, "invitations", instance=invitation)

    login(request, candidate, backend="django.contrib.auth.backends.ModelBackend")
    from api.views import _auth_payload

    return Response(_auth_payload(request), status=status.HTTP_201_CREATED)


class PersonSerializer(serializers.ModelSerializer):
    """A user with an OS role, as the owner manages them."""

    full_name = serializers.CharField(max_length=301, required=False)
    first_name = serializers.CharField(max_length=150, required=False)
    last_name = serializers.CharField(max_length=150, required=False)
    role = serializers.ChoiceField(choices=Invitation._meta.get_field("role").choices, required=False)
    status = serializers.SerializerMethodField()
    products = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all(), many=True, required=False)
    sections = serializers.ListField(child=serializers.CharField(), required=False)
    can_request_changes = serializers.BooleanField(required=False)
    departments = serializers.ListField(child=serializers.ChoiceField(choices=Department.choices), required=False, max_length=len(Department.choices))
    job_title = serializers.CharField(max_length=120, required=False)
    mfa_enrolled = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "full_name", "first_name", "last_name", "role", "status", "products", "sections", "can_request_changes", "departments", "job_title", "mfa_enrolled", "last_login", "date_joined"]
        read_only_fields = ["email", "last_login", "date_joined"]

    def get_full_name(self, obj) -> str:
        return obj.get_full_name().strip() or obj.get_username()

    def validate_first_name(self, value):
        if not is_person_name(value):
            raise serializers.ValidationError("Use letters only.")
        return value

    validate_last_name = validate_first_name

    def validate_job_title(self, value):
        if not value.strip():
            raise serializers.ValidationError("This field may not be blank.")
        return value

    def get_status(self, obj) -> str | None:
        return account_status(obj)

    def get_mfa_enrolled(self, obj) -> bool:
        return user_has_device(obj, confirmed=True)

    def to_representation(self, instance):
        membership = Membership.objects.filter(user=instance).first()
        role = OSRole.OWNER if instance.is_superuser else role_from_groups(instance)
        return {
            "id": instance.pk,
            "kind": "agent" if is_agent(instance) else "human",
            "email": instance.email,
            "username": instance.get_username(),
            "first_name": instance.first_name,
            "last_name": instance.last_name,
            "full_name": self.get_full_name(instance),
            "role": role.value if role else None,
            "status": self.get_status(instance),
            "products": list(membership.products.values_list("pk", flat=True)) if membership else None,
            "sections": membership.sections if membership else None,
            "can_request_changes": membership.can_request_changes if membership else False,
            "departments": membership.departments if membership else [],
            "job_title": getattr(PersonProfile.objects.filter(user=instance).first(), "job_title", ""),
            "mfa_enrolled": self.get_mfa_enrolled(instance),
            "last_login": instance.last_login.isoformat() if instance.last_login else None,
            "date_joined": instance.date_joined.isoformat(),
        }

    def update(self, instance, validated_data):
        membership = instance.os_membership
        role = OSRole(validated_data.get("role", role_from_groups(instance)))
        sections = validated_data.get("sections", membership.sections)
        can_request = validated_data.get("can_request_changes", membership.can_request_changes)
        _validate_grants(role, sections, can_request)
        first_name = validated_data.get("first_name", instance.first_name).strip()
        last_name = validated_data.get("last_name", instance.last_name).strip()
        if "full_name" in validated_data:
            split = split_full_name(validated_data["full_name"])
            if split is None:
                raise serializers.ValidationError({"full_name": ["Enter a first name and a last name, with letters only."]})
            first_name, last_name = split
        renamed = (first_name, last_name) != (instance.first_name, instance.last_name)
        identity = company_identity(first_name, last_name, exclude_pk=instance.pk) if renamed else None
        if renamed and identity is None:
            raise serializers.ValidationError({"last_name": ["Enter a first name and a last name with letters."]})
        with transaction.atomic():
            if renamed:
                instance.first_name, instance.last_name = first_name, last_name
                instance.username, instance.email = identity
                instance.save(update_fields=["first_name", "last_name", "username", "email"])
            instance.groups.remove(*Group.objects.filter(name__in=ROLE_GROUPS))
            instance.groups.add(Group.objects.get_or_create(name=GROUP_OF_ROLE[role])[0])
            membership.sections = sections
            membership.can_request_changes = can_request
            if "departments" in validated_data:
                membership.departments = list(dict.fromkeys(validated_data["departments"]))
            membership.save(update_fields=["sections", "can_request_changes", "departments", "updated_at"])
            if "products" in validated_data:
                membership.products.set(validated_data["products"])
            if "job_title" in validated_data:
                PersonProfile.objects.update_or_create(user=instance, defaults={"job_title": validated_data["job_title"].strip()})
        return instance


@extend_schema(tags=["people"])
class PersonViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.UpdateModelMixin, viewsets.GenericViewSet):
    """Owners and collaborators. Collaborators are edited, approved, suspended and reactivated here; owners are not."""

    serializer_class = PersonSerializer
    permission_classes = [IsOwner]
    http_method_names = ["get", "patch", "post", "head", "options"]

    def get_queryset(self):
        with_role = User.objects.filter(groups__name__in=ROLE_GROUPS).values("pk")
        return User.objects.filter(Q(pk__in=with_role) | Q(is_superuser=True)).order_by("email", "pk")

    def _collaborator(self):
        person = self.get_object()
        if account_status(person) == "owner" or not Membership.objects.filter(user=person).exists():
            return person, Response({"detail": "Owners are managed in Django admin.", "code": "owner"}, status=status.HTTP_409_CONFLICT)
        return person, None

    def update(self, request, *args, **kwargs):
        person, refused = self._collaborator()
        if refused:
            return refused
        kwargs["partial"] = True
        before = self.get_serializer(person).data
        response = super().update(request, *args, **kwargs)
        after = self.get_serializer(self.get_object()).data
        record(request.user, ChangeRecord.Action.UPDATE, "people", instance=person, object_label=person.email, before=before, after=after)
        return response

    def _transition(self, allowed_from, change, action):
        person, refused = self._collaborator()
        if refused:
            return refused
        if account_status(person) not in allowed_from:
            return Response({"detail": "This change does not apply to the account in its current state.", "code": "invalid_state"}, status=status.HTTP_409_CONFLICT)
        before = self.get_serializer(person).data
        change(person)
        # Re-read: the change went through querysets and the cached membership is stale.
        after = self.get_serializer(self.get_object()).data
        record(self.request.user, action, "people", object_id=person.pk, object_label=person.email, before=before, after=after)
        return Response(after)

    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        return self._transition({"pending"}, lambda p: Membership.objects.filter(user=p).update(status=Membership.Status.ACTIVE), ChangeRecord.Action.APPROVE)

    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        def reject(person):
            Membership.objects.filter(user=person).update(status=Membership.Status.REJECTED)
            person.is_active = False
            person.save(update_fields=["is_active"])

        return self._transition({"pending"}, reject, ChangeRecord.Action.REJECT)

    @action(detail=True, methods=["post"])
    def suspend(self, request, pk=None):
        def suspend(person):
            person.is_active = False
            person.save(update_fields=["is_active"])

        return self._transition({"active", "pending"}, suspend, ChangeRecord.Action.SUSPEND)

    @action(detail=True, methods=["post"])
    def reactivate(self, request, pk=None):
        # A rejected account stays closed: the owner invites the person again instead.
        def reactivate(person):
            person.is_active = True
            person.save(update_fields=["is_active"])

        return self._transition({"suspended"}, reactivate, ChangeRecord.Action.REACTIVATE)

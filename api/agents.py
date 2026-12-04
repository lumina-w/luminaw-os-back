"""Agent principals: the owner registers them with a role and scope and issues their API tokens."""

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from governance.access import account_status
from governance.audit import record
from governance.models import Agent, AgentToken, ChangeRecord, Invitation, Membership
from governance.roles import GROUP_OF_ROLE, OSRole
from os_ui.models import Product

from .people import _validate_grants
from .permissions import IsOwner

User = get_user_model()


class AgentTokenSerializer(serializers.ModelSerializer):
    class Meta:
        model = AgentToken
        fields = ["id", "label", "prefix", "created_at", "last_used_at", "revoked_at"]
        read_only_fields = fields


class AgentSerializer(serializers.ModelSerializer):
    role = serializers.ChoiceField(choices=Invitation._meta.get_field("role").choices, write_only=True)
    products = serializers.PrimaryKeyRelatedField(queryset=Product.objects.all(), many=True, required=False, write_only=True)
    sections = serializers.ListField(child=serializers.CharField(), write_only=True)
    can_request_changes = serializers.BooleanField(default=False, write_only=True)
    user = serializers.IntegerField(source="user_id", read_only=True)
    status = serializers.SerializerMethodField()
    tokens = AgentTokenSerializer(many=True, read_only=True)

    class Meta:
        model = Agent
        fields = ["id", "user", "name", "description", "role", "products", "sections", "can_request_changes", "status", "tokens", "created_at"]
        read_only_fields = ["created_at"]

    def get_status(self, obj) -> str | None:
        return account_status(obj.user)

    def validate(self, attrs):
        _validate_grants(attrs["role"], attrs["sections"], attrs.get("can_request_changes", False))
        return attrs

    def create(self, validated_data):
        role = OSRole(validated_data.pop("role"))
        products = validated_data.pop("products", [])
        sections = validated_data.pop("sections")
        can_request = validated_data.pop("can_request_changes", False)
        base = f"agent-{slugify(validated_data['name'])[:100] or 'unnamed'}"
        username, suffix = base, 2
        while User.objects.filter(username=username).exists():
            username, suffix = f"{base}-{suffix}", suffix + 1
        with transaction.atomic():
            user = User(username=username, first_name=validated_data["name"][:150])
            user.set_unusable_password()
            user.save()
            user.groups.add(Group.objects.get_or_create(name=GROUP_OF_ROLE[role])[0])
            membership = Membership.objects.create(user=user, sections=sections, can_request_changes=can_request)
            membership.products.set(products)
            return Agent.objects.create(user=user, **validated_data)

    def to_representation(self, instance):
        data = super().to_representation(instance)
        membership = Membership.objects.filter(user=instance.user).first()
        role = instance.user.groups.filter(name__in=GROUP_OF_ROLE.values()).values_list("name", flat=True).first()
        data.update(
            {
                "role": next((r.value for r, g in GROUP_OF_ROLE.items() if g == role), None),
                "products": list(membership.products.values_list("pk", flat=True)) if membership else [],
                "sections": membership.sections if membership else [],
                "can_request_changes": membership.can_request_changes if membership else False,
            }
        )
        return data


class IssueTokenSerializer(serializers.Serializer):
    label = serializers.CharField(max_length=120)


@extend_schema(tags=["people"])
class AgentViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    """Grants, suspension and reactivation of an agent go through /api/v1/people/ like any collaborator."""

    serializer_class = AgentSerializer
    permission_classes = [IsOwner]

    def get_queryset(self):
        return Agent.objects.select_related("user").prefetch_related("tokens")

    def perform_create(self, serializer):
        agent = serializer.save(created_by=self.request.user)
        record(self.request.user, ChangeRecord.Action.CREATE, "agents", instance=agent, after=serializer.data)

    @extend_schema(request=IssueTokenSerializer, responses=AgentTokenSerializer)
    @action(detail=True, methods=["post"])
    def tokens(self, request, pk=None):
        agent = self.get_object()
        payload = IssueTokenSerializer(data=request.data)
        payload.is_valid(raise_exception=True)
        token, raw = AgentToken.issue(agent, payload.validated_data["label"], request.user)
        body = AgentTokenSerializer(token).data
        record(request.user, ChangeRecord.Action.CREATE, "agent-tokens", instance=token, after=body)
        # The raw token exists only in this response; the database keeps its hash.
        body["token"] = raw
        return Response(body, status=status.HTTP_201_CREATED)

    @extend_schema(request=None, responses=AgentTokenSerializer)
    @action(detail=True, methods=["post"], url_path=r"tokens/(?P<token_id>\d+)/revoke")
    def revoke_token(self, request, pk=None, token_id=None):
        token = AgentToken.objects.filter(agent=self.get_object(), pk=token_id).first()
        if token is None:
            return Response({"detail": "Not found."}, status=status.HTTP_404_NOT_FOUND)
        if token.revoked_at is None:
            token.revoked_at = timezone.now()
            token.save(update_fields=["revoked_at"])
            record(request.user, ChangeRecord.Action.REVOKE, "agent-tokens", instance=token)
        return Response(AgentTokenSerializer(token).data)

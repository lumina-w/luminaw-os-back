from django.db import transaction
from rest_framework import serializers

from governance.access import account_status, is_agent
from os_ui.models import (
    Client,
    CommercialRelationship,
    Contact,
    ExternalLink,
    Lead,
    Opportunity,
    ProcessGuide,
    ProcessStep,
    Product,
    Service,
    ToolLink,
)

from api.profile import photo_url


class LeadSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    outreach = serializers.SerializerMethodField()
    service_name = serializers.CharField(source="service.name", read_only=True, default=None)

    class Meta:
        model = Lead
        fields = ["id", "name", "email", "company", "phone", "region", "operation_type", "site_count", "person_count", "records_system", "plan_interest", "product", "product_name", "service", "service_name", "interest", "declared_stage", "form_type", "origin", "source", "locale", "message", "consent_at", "consent_version", "stage", "client", "opportunity", "outreach", "created_at", "updated_at"]
        read_only_fields = fields

    def get_outreach(self, lead) -> dict | None:
        """The sales agent's qualification and the emails it sent or drafted, or null before it saw the lead."""
        state = getattr(lead, "outreach", None)
        if state is None:
            return None
        return {
            "score": state.score,
            "fit": state.fit,
            "summary": state.summary,
            "recommended_plan": state.recommended_plan,
            "emails_sent": state.emails_sent,
            "next_email_at": state.next_email_at,
            "stopped_at": state.stopped_at,
            "stop_reason": state.stop_reason,
            "emails": [
                {"step": email.step, "subject": email.subject, "body": email.body, "status": email.status, "sent_at": email.sent_at}
                for email in lead.emails.all()
            ],
        }


class LeadStageSerializer(serializers.Serializer):
    stage = serializers.ChoiceField(choices=[Lead.Stage.NEW, Lead.Stage.QUALIFIED, Lead.Stage.DISQUALIFIED])


class LeadConversionSerializer(serializers.Serializer):
    client = serializers.PrimaryKeyRelatedField(queryset=Client.objects.all(), required=False, allow_null=True)
    next_action = serializers.CharField(max_length=2000, allow_blank=True)
    follow_up_date = serializers.DateField()


def serialize_user_summary(user, access):
    full_name = user.get_full_name().strip()
    parts = [p for p in full_name.split() if p]
    if len(parts) >= 2:
        initials = (parts[0][0] + parts[-1][0]).upper()
    elif parts:
        initials = parts[0][:2].upper()
    else:
        initials = (user.get_username()[:2] or "OS").upper()

    is_owner = access is not None and access.is_owner
    return {
        "id": user.pk,
        "username": user.get_username(),
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "full_name": full_name or user.get_username(),
        "initials": initials,
        "role": access.role.value if access is not None else None,
        "photo_url": photo_url(user),
        "language": getattr(getattr(user, "person_profile", None), "language", ""),
        "timezone": getattr(getattr(user, "person_profile", None), "timezone", "America/Bogota"),
        "date_joined": user.date_joined.isoformat(),
        "last_login": user.last_login.isoformat() if user.last_login else None,
        "account_status": account_status(user),
        "kind": "agent" if is_agent(user) else "human",
        "is_staff": user.is_staff,
        "is_superuser": user.is_superuser,
        "sections": sorted(access.sections) if access is not None else [],
        "product_ids": None if access is None or access.product_ids is None else sorted(access.product_ids),
        "requestable_sections": sorted(access.requestable) if access is not None else [],
        "permissions": {
            "can_view": access is not None,
            "can_edit_crm": is_owner,
            "can_edit_catalog": is_owner,
            "can_view_integrations": is_owner,
        },
    }


class ExternalLinkSerializer(serializers.ModelSerializer):
    class Meta:
        model = ExternalLink
        fields = ["id", "name", "url", "description", "product", "service"]

    def validate(self, attrs):
        product = attrs.get("product", getattr(self.instance, "product", None))
        service = attrs.get("service", getattr(self.instance, "service", None))
        if bool(product) == bool(service):
            raise serializers.ValidationError("Provide either a product or a service, not both.")
        return attrs


class CommercialRelationshipSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source="client.name", read_only=True)
    client_contact_name = serializers.CharField(source="client.contact_name", read_only=True)
    client_email = serializers.EmailField(source="client.email", read_only=True)
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    service_name = serializers.CharField(source="service.name", read_only=True, default=None)

    class Meta:
        model = CommercialRelationship
        fields = [
            "id",
            "client",
            "client_name",
            "client_contact_name",
            "client_email",
            "product",
            "product_name",
            "service",
            "service_name",
            "terra_account_url",
            "source",
            "created_at",
        ]
        read_only_fields = ["source", "created_at"]


class CommercialFieldsMixin:
    """Drop client data when the reader lacks the commercial section (context show_commercial=False)."""

    commercial_fields = ("client_count", "clients")

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if self.context.get("show_commercial") is False:
            for field in self.commercial_fields:
                data.pop(field, None)
        return data


class ProductListSerializer(CommercialFieldsMixin, serializers.ModelSerializer):
    client_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Product
        fields = [
            "id",
            "name",
            "slug",
            "product_type",
            "description",
            "state",
            "commercial_status",
            "is_public",
            "is_featured",
            "display_order",
            "public_tagline_es",
            "public_tagline_en",
            "public_description_es",
            "public_description_en",
            "public_status_label_es",
            "public_status_label_en",
            "public_features_heading_es",
            "public_features_heading_en",
            "public_features_es",
            "public_features_en",
            "public_chips_es",
            "public_chips_en",
            "public_note_es",
            "public_note_en",
            "public_image",
            "public_cta_label_es",
            "public_cta_label_en",
            "public_url",
            "docs_url",
            "client_count",
        ]


class ProductDetailSerializer(ProductListSerializer):
    external_links = ExternalLinkSerializer(many=True, read_only=True)
    clients = CommercialRelationshipSerializer(source="commercial_relationships", many=True, read_only=True)

    class Meta(ProductListSerializer.Meta):
        fields = ProductListSerializer.Meta.fields + ["external_links", "clients"]


class ServiceListSerializer(CommercialFieldsMixin, serializers.ModelSerializer):
    client_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Service
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "scope",
            "state",
            "is_public",
            "is_primary",
            "display_order",
            "public_tag_es",
            "public_tag_en",
            "public_title_es",
            "public_title_en",
            "public_description_es",
            "public_description_en",
            "public_features_es",
            "public_features_en",
            "public_cta_label_es",
            "public_cta_label_en",
            "public_cta_href",
            "public_cta_secondary_label_es",
            "public_cta_secondary_label_en",
            "public_cta_secondary_href",
            "client_count",
        ]


class ServiceDetailSerializer(ServiceListSerializer):
    external_links = ExternalLinkSerializer(many=True, read_only=True)
    clients = CommercialRelationshipSerializer(source="commercial_relationships", many=True, read_only=True)

    class Meta(ServiceListSerializer.Meta):
        fields = ServiceListSerializer.Meta.fields + ["external_links", "clients"]


class ClientSerializer(serializers.ModelSerializer):
    relationship_count = serializers.IntegerField(read_only=True, default=0)
    relationships = CommercialRelationshipSerializer(source="commercial_relationships", many=True, read_only=True)

    class Meta:
        model = Client
        fields = [
            "id",
            "name",
            "contact_name",
            "email",
            "phone",
            "notes",
            "created_at",
            "relationship_count",
            "relationships",
        ]
        read_only_fields = ["created_at"]


class OpportunitySerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source="client.name", read_only=True, default=None)
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)
    service_name = serializers.CharField(source="service.name", read_only=True, default=None)
    interest_name = serializers.SerializerMethodField()
    is_open = serializers.BooleanField(read_only=True)
    owner_name = serializers.SerializerMethodField()

    class Meta:
        model = Opportunity
        fields = [
            "id",
            "party_name",
            "client",
            "client_name",
            "product",
            "product_name",
            "service",
            "service_name",
            "interest_name",
            "stage",
            "is_open",
            "amount",
            "currency",
            "owner",
            "owner_name",
            "expected_close_date",
            "kind",
            "contract",
            "campaign",
            "next_action",
            "follow_up_date",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]

    def get_interest_name(self, obj) -> str:
        interest = obj.product or obj.service
        return interest.name if interest else ""

    def get_owner_name(self, obj) -> str | None:
        if obj.owner_id is None:
            return None
        return obj.owner.get_full_name().strip() or obj.owner.email or obj.owner.get_username()

    def validate_currency(self, value):
        if value and (len(value) != 3 or not value.isalpha()):
            raise serializers.ValidationError("Three-letter ISO currency code.")
        return value.upper()

    def validate(self, attrs):
        product = attrs.get("product", getattr(self.instance, "product", None))
        service = attrs.get("service", getattr(self.instance, "service", None))
        if bool(product) == bool(service):
            raise serializers.ValidationError("Choose either a product or a service of interest, not both.")
        amount = attrs.get("amount", getattr(self.instance, "amount", None))
        currency = attrs.get("currency", getattr(self.instance, "currency", ""))
        if amount is not None and not currency:
            raise serializers.ValidationError({"currency": "An amount needs its currency."})
        owner = attrs.get("owner")
        if owner is not None and account_status(owner) not in ("owner", "active"):
            raise serializers.ValidationError({"owner": "Not an active person."})
        return attrs


class WinOpportunitySerializer(serializers.Serializer):
    client = serializers.PrimaryKeyRelatedField(queryset=Client.objects.all(), required=False, allow_null=True)
    new_client_name = serializers.CharField(required=False, allow_blank=True, max_length=160)
    contact_name = serializers.CharField(required=False, allow_blank=True, max_length=160)
    email = serializers.EmailField(required=False, allow_blank=True)
    terra_account_url = serializers.URLField(required=False, allow_blank=True)

    def validate(self, attrs):
        client = attrs.get("client")
        new_name = (attrs.get("new_client_name") or "").strip()
        if not client and not new_name:
            raise serializers.ValidationError("Select an existing client or provide a new client name.")
        if new_name and (not (attrs.get("contact_name") or "").strip() or not (attrs.get("email") or "").strip()):
            raise serializers.ValidationError("A new client needs a contact name and email.")
        return attrs

    def save_for(self, opportunity):
        data = self.validated_data
        with transaction.atomic():
            client = data.get("client")
            if not client:
                client, _ = Client.objects.get_or_create(
                    name=data["new_client_name"].strip(),
                    defaults={
                        "contact_name": data["contact_name"].strip(),
                        "email": data["email"].strip(),
                    },
                )
            opportunity.client = client
            opportunity.party_name = client.name
            opportunity.stage = Opportunity.Stage.WON
            opportunity.save(update_fields=["client", "party_name", "stage", "updated_at"])
            CommercialRelationship.objects.get_or_create(
                client=client,
                product=opportunity.product,
                service=opportunity.service,
                defaults={
                    "source": CommercialRelationship.Source.OPPORTUNITY_WON,
                    "terra_account_url": data.get("terra_account_url", ""),
                },
            )
        return opportunity


class ToolLinkSerializer(serializers.ModelSerializer):
    product_name = serializers.CharField(source="product.name", read_only=True, default=None)

    class Meta:
        model = ToolLink
        fields = ["id", "name", "url", "purpose", "product", "product_name"]


class ProcessStepSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProcessStep
        fields = ["id", "position", "content", "requires_confirmation"]
        read_only_fields = ["id"]


class ProcessGuideSerializer(serializers.ModelSerializer):
    steps = ProcessStepSerializer(many=True, required=False)

    class Meta:
        model = ProcessGuide
        fields = ["id", "title", "when_to_use", "related_links", "steps"]

    def create(self, validated_data):
        steps_data = validated_data.pop("steps", [])
        with transaction.atomic():
            guide = ProcessGuide.objects.create(**validated_data)
            self._replace_steps(guide, steps_data)
        return guide

    def update(self, instance, validated_data):
        steps_data = validated_data.pop("steps", None)
        with transaction.atomic():
            guide = super().update(instance, validated_data)
            if steps_data is not None:
                self._replace_steps(guide, steps_data)
        return guide

    @staticmethod
    def _replace_steps(guide, steps_data):
        guide.steps.all().delete()
        for index, step in enumerate(steps_data, start=1):
            content = (step.get("content") or "").strip()
            if not content:
                continue
            ProcessStep.objects.create(
                guide=guide,
                position=step.get("position") or index,
                content=content,
                requires_confirmation=bool(step.get("requires_confirmation", False)),
            )


class ContactSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source="client.name", read_only=True)

    class Meta:
        model = Contact
        fields = ["id", "client", "client_name", "name", "role", "email", "phone", "notes", "created_at"]
        read_only_fields = ["created_at"]

    def validate_client(self, client):
        visible = self.context.get("visible_clients")
        if visible is not None and not visible.filter(pk=client.pk).exists():
            raise serializers.ValidationError("That client is outside your products.")
        return client

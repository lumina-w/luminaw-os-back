from django import forms
from django.db import transaction
from os_ui.models import Client, CommercialRelationship, ExternalLink, Opportunity, ProcessGuide, ProcessStep, Product, Service, ToolLink


class TokenForm(forms.Form):
    token = forms.RegexField(label="Six-digit code", regex=r"^\d{6}$", max_length=6, error_messages={"invalid": "Enter the six digits shown in your authenticator app."})

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["token"].widget.attrs.update({"class": "ui-input", "inputmode": "numeric", "autocomplete": "one-time-code", "autofocus": True})


class StyledModelForm(forms.ModelForm):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        for field in self.fields.values():
            if isinstance(field.widget, forms.CheckboxInput):
                field.widget.attrs["class"] = "h-4 w-4 rounded border-slate-300"
            else:
                field.widget.attrs["class"] = "ui-input"
            if field.required:
                field.widget.attrs["required"] = True


class ProductForm(StyledModelForm):
    class Meta:
        model = Product
        fields = [
            "name",
            "slug",
            "product_type",
            "description",
            "state",
            "commercial_status",
            "is_public",
            "display_order",
            "public_tagline_es",
            "public_tagline_en",
            "public_description_es",
            "public_description_en",
            "public_status_label_es",
            "public_status_label_en",
            "public_features_es",
            "public_features_en",
            "public_cta_label_es",
            "public_cta_label_en",
            "public_url",
            "docs_url",
        ]
        widgets = {
            "description": forms.Textarea(attrs={"rows": 4}),
            "public_description_es": forms.Textarea(attrs={"rows": 3}),
            "public_description_en": forms.Textarea(attrs={"rows": 3}),
            "public_features_es": forms.Textarea(attrs={"rows": 4}),
            "public_features_en": forms.Textarea(attrs={"rows": 4}),
        }


class ServiceForm(StyledModelForm):
    class Meta:
        model = Service
        fields = [
            "name",
            "slug",
            "description",
            "scope",
            "state",
            "is_public",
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
        ]
        widgets = {
            "description": forms.Textarea(attrs={"rows": 4}),
            "scope": forms.Textarea(attrs={"rows": 4}),
            "public_description_es": forms.Textarea(attrs={"rows": 3}),
            "public_description_en": forms.Textarea(attrs={"rows": 3}),
            "public_features_es": forms.Textarea(attrs={"rows": 4}),
            "public_features_en": forms.Textarea(attrs={"rows": 4}),
        }


class ClientForm(StyledModelForm):
    class Meta:
        model = Client
        fields = ["name", "contact_name", "email", "phone", "notes"]
        widgets = {"notes": forms.Textarea(attrs={"rows": 4})}


class CommercialRelationshipForm(StyledModelForm):
    class Meta:
        model = CommercialRelationship
        fields = ["client", "terra_account_url"]

    def __init__(self, *args, product=None, **kwargs):
        super().__init__(*args, **kwargs)
        self.product = product
        self.fields["client"].queryset = Client.objects.all()

    def save(self, commit=True):
        relationship = super().save(commit=False)
        relationship.product = self.product
        relationship.service = None
        relationship.source = CommercialRelationship.Source.MANUAL
        if commit:
            relationship.save()
        return relationship


class OpportunityForm(StyledModelForm):
    interest_id = forms.ChoiceField(label="Product or service of interest", choices=())

    class Meta:
        model = Opportunity
        fields = ["party_name", "client", "stage", "next_action", "follow_up_date"]
        widgets = {"next_action": forms.Textarea(attrs={"rows": 4}), "follow_up_date": forms.DateInput(attrs={"type": "date"})}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["client"].required = False
        self.fields["client"].queryset = Client.objects.all()
        options = [("product:%s" % item.pk, item.name) for item in Product.objects.all()]
        options += [("service:%s" % item.pk, item.name) for item in Service.objects.all()]
        self.fields["interest_id"].choices = options
        if self.instance.pk:
            interest = self.instance.product or self.instance.service
            kind = "product" if self.instance.product else "service"
            self.initial["interest_id"] = f"{kind}:{interest.pk}"

    def clean(self):
        data = super().clean()
        selected = data.get("interest_id", "")
        kind, _, pk = selected.partition(":")
        try:
            if kind == "product":
                data["selected_product"] = Product.objects.get(pk=pk)
                data["selected_service"] = None
            else:
                data["selected_product"] = None
                data["selected_service"] = Service.objects.get(pk=pk)
        except (Product.DoesNotExist, Service.DoesNotExist):
            self.add_error("interest_id", "Choose a valid product or service.")
        return data

    def save(self, commit=True):
        instance = super().save(commit=False)
        instance.product = self.cleaned_data["selected_product"]
        instance.service = self.cleaned_data["selected_service"]
        if commit:
            instance.save()
        return instance


class WinOpportunityForm(forms.Form):
    client = forms.ModelChoiceField(queryset=Client.objects.all(), required=False)
    new_client_name = forms.CharField(required=False, max_length=160)
    contact_name = forms.CharField(required=False, max_length=160)
    email = forms.EmailField(required=False)
    terra_account_url = forms.URLField(required=False)

    def clean(self):
        data = super().clean()
        if not data.get("client") and not data.get("new_client_name"):
            raise forms.ValidationError("Select an existing client or provide a new client name.")
        if data.get("new_client_name") and (not data.get("contact_name") or not data.get("email")):
            raise forms.ValidationError("A new client needs a contact name and email.")
        return data

    def save_for(self, opportunity):
        with transaction.atomic():
            client = self.cleaned_data["client"]
            if not client:
                client, _ = Client.objects.get_or_create(name=self.cleaned_data["new_client_name"], defaults={"contact_name": self.cleaned_data["contact_name"], "email": self.cleaned_data["email"]})
            opportunity.client = client
            opportunity.party_name = client.name
            opportunity.stage = Opportunity.Stage.WON
            opportunity.save(update_fields=["client", "party_name", "stage", "updated_at"])
            CommercialRelationship.objects.get_or_create(client=client, product=opportunity.product, service=opportunity.service, defaults={"source": CommercialRelationship.Source.OPPORTUNITY_WON, "terra_account_url": self.cleaned_data["terra_account_url"]})
        return opportunity


class ToolLinkForm(StyledModelForm):
    class Meta:
        model = ToolLink
        fields = ["name", "url", "purpose", "product"]
        widgets = {"purpose": forms.Textarea(attrs={"rows": 4})}


class ExternalLinkForm(StyledModelForm):
    class Meta:
        model = ExternalLink
        fields = ["name", "url", "description"]
        widgets = {"description": forms.Textarea(attrs={"rows": 3})}


class ProcessGuideForm(StyledModelForm):
    steps_text = forms.CharField(widget=forms.Textarea(attrs={"rows": 7}), help_text="One step per line. Prefix a step with [confirm] when it needs confirmation.")
    class Meta:
        model = ProcessGuide
        fields = ["title", "when_to_use", "related_links"]
        widgets = {"when_to_use": forms.Textarea(attrs={"rows": 3}), "related_links": forms.Textarea(attrs={"rows": 3})}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if self.instance.pk:
            self.initial["steps_text"] = "\n".join(("[confirm] " if step.requires_confirmation else "") + step.content for step in self.instance.steps.all())

    def save(self, commit=True):
        guide = super().save(commit)
        if commit:
            guide.steps.all().delete()
            for index, raw in enumerate(filter(None, (line.strip() for line in self.cleaned_data["steps_text"].splitlines())), start=1):
                requires_confirmation = raw.startswith("[confirm]")
                ProcessStep.objects.create(guide=guide, position=index, content=raw.removeprefix("[confirm]").strip(), requires_confirmation=requires_confirmation)
        return guide

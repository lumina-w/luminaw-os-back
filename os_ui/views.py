import logging
from base64 import b32encode
from datetime import date
from urllib.parse import urlencode

from django.contrib import messages
from django.contrib.auth import login
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import AuthenticationForm
from django.db.models import Count
from django.http import Http404
from django.shortcuts import get_object_or_404, redirect, render
from django.urls import reverse
from django.utils.safestring import mark_safe
from django.utils.translation import gettext as _
from django.utils.translation import gettext_lazy
from django_otp import login as otp_login
from django_otp import match_token, user_has_device
from django_otp.plugins.otp_totp.models import TOTPDevice

from integrations.selectors import product_commercial_snapshot

from os_ui.forms import ClientForm, CommercialRelationshipForm, ExternalLinkForm, OpportunityForm, ProcessGuideForm, ProductForm, ServiceForm, TokenForm, ToolLinkForm, WinOpportunityForm
from os_ui.models import Client, CommercialRelationship, ExternalLink, Opportunity, ProcessGuide, Product, PublishState, Service, ToolLink
from os_ui.roles import Role, role_of, role_required
from os_ui.security import qr_code_svg, safe_next_url

logger = logging.getLogger(__name__)

NAV_GROUPS = [
    (gettext_lazy("Overview"), [(gettext_lazy("Home"), "dashboard")]),
    (gettext_lazy("Portfolio"), [(gettext_lazy("Products"), "product-list"), (gettext_lazy("Services"), "service-list"), (gettext_lazy("Public catalog"), "public-catalog")]),
    (gettext_lazy("Commercial"), [(gettext_lazy("Clients"), "client-list"), (gettext_lazy("Sales"), "opportunity-list")]),
    (gettext_lazy("Operations"), [(gettext_lazy("Integrations"), "integration-status"), (gettext_lazy("Processes"), "guide-list"), (gettext_lazy("Tools"), "tool-list")]),
]
NAV_ITEMS = [item for _, group in NAV_GROUPS for item in group]

PRODUCT_TABS = [
    ("overview", gettext_lazy("Overview")),
    ("metrics", gettext_lazy("Live metrics")),
    ("clients", gettext_lazy("Clients")),
    ("links", gettext_lazy("Links and docs")),
    ("public", gettext_lazy("Public landing")),
]

def page_context(title): return {"page_title": title, "nav_items": NAV_ITEMS, "nav_groups": NAV_GROUPS}

def login_view(request):
    if request.user.is_authenticated: return redirect(safe_next_url(request))
    form = AuthenticationForm(request, data=request.POST or None)
    if request.method == "POST" and form.is_valid():
        login(request, form.get_user())
        return redirect(safe_next_url(request))
    return render(request, "registration/login.html", {"form": form, "page_title": _("Sign in"), "next": safe_next_url(request, fallback="")})

@login_required
def mfa_setup(request):
    if user_has_device(request.user, confirmed=True): return redirect(f"{reverse('mfa-verify')}?{urlencode({'next': safe_next_url(request)})}")
    device = TOTPDevice.objects.filter(user=request.user, confirmed=False).first() or TOTPDevice.objects.create(user=request.user, name="Authenticator app", confirmed=False)
    form = TokenForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        if device.verify_token(form.cleaned_data["token"]):
            device.confirmed = True; device.save(update_fields=["confirmed"])
            otp_login(request, device)
            logger.info("mfa.enrolled user=%s", request.user.pk)
            return redirect(safe_next_url(request))
        form.add_error("token", _("That code is not valid. Check the time on your phone and try the newest code."))
    secret = b32encode(device.bin_key).decode()
    return render(request, "registration/mfa-setup.html", {"form": form, "page_title": _("Set up two-step verification"), "qr_code": mark_safe(qr_code_svg(device.config_url)), "secret": secret, "next": safe_next_url(request, fallback="")})

@login_required
def mfa_verify(request):
    if request.user.is_verified(): return redirect(safe_next_url(request))
    form = TokenForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        device = match_token(request.user, form.cleaned_data["token"])
        if device:
            otp_login(request, device)
            return redirect(safe_next_url(request))
        logger.warning("mfa.failed user=%s", request.user.pk)
        form.add_error("token", _("That code is not valid. Wait for a new code and try again."))
    return render(request, "registration/mfa-verify.html", {"form": form, "page_title": _("Two-step verification"), "next": safe_next_url(request, fallback="")})

@role_required(Role.VIEWER)
def dashboard(request):
    today = date.today()
    open_opportunities = Opportunity.objects.exclude(stage__in=[Opportunity.Stage.WON, Opportunity.Stage.LOST])
    data = page_context(_("Home"))
    data.update({"active_products": Product.objects.filter(state=PublishState.ACTIVE).annotate(client_count=Count("commercial_relationships", distinct=True)), "active_services": Service.objects.filter(state=PublishState.ACTIVE).annotate(client_count=Count("commercial_relationships", distinct=True)), "today_followups": open_opportunities.filter(follow_up_date=today), "overdue_followups": open_opportunities.filter(follow_up_date__lt=today)})
    return render(request, "pages/dashboard.html", data)

@role_required(Role.VIEWER)
def public_catalog(request):
    data = page_context(_("Public catalog"))
    data.update({
        "published_products": Product.objects.filter(state=PublishState.ACTIVE, is_public=True),
        "internal_products": Product.objects.exclude(state=PublishState.ACTIVE, is_public=True),
        "published_services": Service.objects.filter(state=PublishState.ACTIVE, is_public=True),
        "internal_services": Service.objects.exclude(state=PublishState.ACTIVE, is_public=True),
    })
    return render(request, "pages/public-catalog.html", data)

@role_required(Role.VIEWER)
def profile(request):
    data = page_context(_("Profile")); data["role"] = role_of(request.user).name.lower()
    return render(request, "pages/profile.html", data)

def save_form(request, form_class, template, title, success_url, instance=None):
    form = form_class(request.POST or None, instance=instance)
    if request.method == "POST" and form.is_valid():
        saved = form.save()
        messages.success(request, _("%(saved)s was saved.") % {"saved": saved})
        return redirect(success_url(saved) if callable(success_url) else success_url)
    data = page_context(title)
    data.update({"form": form, "object": instance, "cancel_url": success_url(instance) if instance and callable(success_url) else success_url})
    return render(request, template, data)

@role_required(Role.VIEWER)
def product_list(request):
    data = page_context(_("Products")); data["items"] = Product.objects.annotate(client_count=Count("commercial_relationships", distinct=True))
    return render(request, "pages/product-list.html", data)
@role_required(Role.ADMIN)
def product_create(request): return save_form(request, ProductForm, "pages/model-form.html", _("Add product"), "product-list")
@role_required(Role.ADMIN)
def product_edit(request, pk):
    item = get_object_or_404(Product, pk=pk); return save_form(request, ProductForm, "pages/model-form.html", _("Edit %(name)s") % {"name": item.name}, lambda obj: f"/products/{obj.pk}/", instance=item)
@role_required(Role.VIEWER)
def product_detail(request, pk):
    product = get_object_or_404(Product, pk=pk)
    valid_tabs = {key for key, _ in PRODUCT_TABS}
    active_tab = request.GET.get("tab", "overview")
    if active_tab not in valid_tabs:
        active_tab = "overview"
    data = page_context(_("%(name)s detail") % {"name": product.name})
    data.update({
        "product": product,
        "clients": product.commercial_relationships.select_related("client"),
        "external_links": product.external_links.all(),
        "is_terracore": product.name == "TerraCore",
        "relationship_form": CommercialRelationshipForm(product=product),
        "snapshot": product_commercial_snapshot(product),
        "product_tabs": PRODUCT_TABS,
        "active_tab": active_tab,
    })
    return render(request, "pages/terracore-detail.html", data)

@role_required(Role.ANALYST)
def product_add_client(request, pk):
    product = get_object_or_404(Product, pk=pk)
    if request.method != "POST": return redirect("product-detail", pk=pk)
    form = CommercialRelationshipForm(request.POST, product=product)
    if form.is_valid():
        relationship, created = CommercialRelationship.objects.get_or_create(client=form.cleaned_data["client"], product=product, defaults={"source": CommercialRelationship.Source.MANUAL, "terra_account_url": form.cleaned_data["terra_account_url"]})
        if not created and form.cleaned_data["terra_account_url"]:
            relationship.terra_account_url = form.cleaned_data["terra_account_url"]
            relationship.save(update_fields=["terra_account_url"])
        messages.success(request, _("Client relationship saved.") if created else _("The client relationship already exists.")); return redirect("product-detail", pk=pk)
    data = page_context(_("%(name)s detail") % {"name": product.name})
    data.update({
        "product": product,
        "clients": product.commercial_relationships.select_related("client"),
        "external_links": product.external_links.all(),
        "is_terracore": product.name == "TerraCore",
        "relationship_form": form,
        "snapshot": product_commercial_snapshot(product),
        "product_tabs": PRODUCT_TABS,
        "active_tab": "clients",
    })
    return render(request, "pages/terracore-detail.html", data)

@role_required(Role.ANALYST)
def product_link_create(request, pk):
    product = get_object_or_404(Product, pk=pk)
    form = ExternalLinkForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        link = form.save(commit=False); link.product = product; link.save()
        messages.success(request, _("External link saved.")); return redirect("product-detail", pk=pk)
    data = page_context(_("Add link to %(name)s") % {"name": product.name}); data.update({"form": form, "cancel_url": f"/products/{pk}/"})
    return render(request, "pages/model-form.html", data)
@role_required(Role.VIEWER)
def terracore_detail(request):
    product = Product.objects.filter(name="TerraCore").first()
    if not product: raise Http404(_("TerraCore is not configured. Load portfolio data or create it first."))
    return redirect("product-detail", pk=product.pk)

@role_required(Role.VIEWER)
def service_list(request):
    data = page_context(_("Services")); data["items"] = Service.objects.annotate(client_count=Count("commercial_relationships", distinct=True)); return render(request, "pages/service-list.html", data)
@role_required(Role.ADMIN)
def service_create(request): return save_form(request, ServiceForm, "pages/model-form.html", _("Add service"), "service-list")
@role_required(Role.VIEWER)
def service_detail(request, pk):
    service = get_object_or_404(Service, pk=pk)
    data = page_context(service.name); data.update({"service": service, "clients": service.commercial_relationships.select_related("client"), "external_links": service.external_links.all()}); return render(request, "pages/service-detail.html", data)
@role_required(Role.ADMIN)
def service_edit(request, pk):
    item = get_object_or_404(Service, pk=pk); return save_form(request, ServiceForm, "pages/model-form.html", _("Edit %(name)s") % {"name": item.name}, "service-list", instance=item)

@role_required(Role.ANALYST)
def service_link_create(request, pk):
    service = get_object_or_404(Service, pk=pk)
    form = ExternalLinkForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        link = form.save(commit=False); link.service = service; link.save()
        messages.success(request, _("External link saved.")); return redirect("service-detail", pk=pk)
    data = page_context(_("Add link to %(name)s") % {"name": service.name}); data.update({"form": form, "cancel_url": f"/services/{pk}/"})
    return render(request, "pages/model-form.html", data)

@role_required(Role.ANALYST)
def external_link_edit(request, pk):
    link = get_object_or_404(ExternalLink, pk=pk)
    form = ExternalLinkForm(request.POST or None, instance=link)
    if request.method == "POST" and form.is_valid():
        form.save(); messages.success(request, _("External link saved."))
        return redirect("product-detail" if link.product else "service-detail", pk=(link.product_id or link.service_id))
    data = page_context(_("Edit %(name)s") % {"name": link.name}); data.update({"form": form, "object": link, "cancel_url": f"/products/{link.product_id}/" if link.product_id else f"/services/{link.service_id}/"})
    return render(request, "pages/model-form.html", data)

@role_required(Role.VIEWER)
def client_list(request):
    data = page_context(_("Clients")); data["items"] = Client.objects.annotate(relationship_count=Count("commercial_relationships", distinct=True)); return render(request, "pages/client-list.html", data)
@role_required(Role.ANALYST)
def client_create(request): return save_form(request, ClientForm, "pages/model-form.html", _("Add client"), "client-list")
@role_required(Role.ANALYST)
def client_edit(request, pk):
    item = get_object_or_404(Client, pk=pk); return save_form(request, ClientForm, "pages/model-form.html", _("Edit %(name)s") % {"name": item.name}, "client-list", instance=item)

@role_required(Role.VIEWER)
def opportunity_list(request):
    data = page_context(_("Sales")); data["items"] = Opportunity.objects.select_related("product", "service", "client"); return render(request, "pages/opportunity-list.html", data)
@role_required(Role.ANALYST)
def opportunity_create(request): return save_form(request, OpportunityForm, "pages/opportunity-form.html", _("Create opportunity"), "opportunity-list")
@role_required(Role.ANALYST)
def opportunity_edit(request, pk):
    item = get_object_or_404(Opportunity, pk=pk); return save_form(request, OpportunityForm, "pages/opportunity-form.html", _("Edit %(name)s") % {"name": item.party_name}, lambda obj: f"/opportunities/{obj.pk}/", instance=item)
@role_required(Role.VIEWER)
def opportunity_detail(request, pk):
    opportunity = get_object_or_404(Opportunity.objects.select_related("product", "service", "client"), pk=pk)
    data = page_context(_("%(name)s opportunity") % {"name": opportunity.party_name}); data.update({"opportunity": opportunity, "win_form": WinOpportunityForm()}); return render(request, "pages/opportunity-detail.html", data)
@role_required(Role.ANALYST)
def opportunity_win(request, pk):
    opportunity = get_object_or_404(Opportunity, pk=pk)
    if request.method != "POST": return redirect("opportunity-detail", pk=pk)
    form = WinOpportunityForm(request.POST)
    if form.is_valid():
        form.save_for(opportunity); messages.success(request, _("Opportunity marked as won and the client relationship was saved.")); return redirect("opportunity-detail", pk=pk)
    data = page_context(_("%(name)s opportunity") % {"name": opportunity.party_name}); data.update({"opportunity": opportunity, "win_form": form}); return render(request, "pages/opportunity-detail.html", data)

@role_required(Role.VIEWER)
def tool_list(request):
    data = page_context(_("Tools")); data["items"] = ToolLink.objects.select_related("product"); return render(request, "pages/tool-list.html", data)
@role_required(Role.ANALYST)
def tool_create(request): return save_form(request, ToolLinkForm, "pages/model-form.html", _("Add tool"), "tool-list")
@role_required(Role.ANALYST)
def tool_edit(request, pk):
    item = get_object_or_404(ToolLink, pk=pk); return save_form(request, ToolLinkForm, "pages/model-form.html", _("Edit %(name)s") % {"name": item.name}, "tool-list", instance=item)

@role_required(Role.VIEWER)
def guide_list(request):
    data = page_context(_("Processes")); data["items"] = ProcessGuide.objects.prefetch_related("steps"); return render(request, "pages/guide-list.html", data)
@role_required(Role.ANALYST)
def guide_create(request): return save_form(request, ProcessGuideForm, "pages/model-form.html", _("Add process guide"), "guide-list")
@role_required(Role.ANALYST)
def guide_edit(request, pk):
    item = get_object_or_404(ProcessGuide, pk=pk); return save_form(request, ProcessGuideForm, "pages/model-form.html", _("Edit %(name)s") % {"name": item.title}, lambda obj: f"/processes/{obj.pk}/", instance=item)
@role_required(Role.VIEWER)
def guide_detail(request, pk):
    guide = get_object_or_404(ProcessGuide.objects.prefetch_related("steps"), pk=pk)
    data = page_context(guide.title); data["guide"] = guide; return render(request, "pages/guide-detail.html", data)

from datetime import date

from django.contrib import messages
from django.contrib.auth import login
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import AuthenticationForm
from django.db.models import Count
from django.http import Http404
from django.shortcuts import get_object_or_404, redirect, render

from .forms import ClientForm, CommercialRelationshipForm, ExternalLinkForm, OpportunityForm, ProcessGuideForm, ProductForm, ServiceForm, ToolLinkForm, WinOpportunityForm
from .models import Client, CommercialRelationship, ExternalLink, Opportunity, ProcessGuide, Product, PublishState, Service, ToolLink

NAV_ITEMS = [("Home", "dashboard"), ("Products", "product-list"), ("Services", "service-list"), ("Clients", "client-list"), ("Sales", "opportunity-list"), ("Tools", "tool-list"), ("Processes", "guide-list"), ("Component catalog", "catalog")]

def page_context(title): return {"page_title": title, "nav_items": NAV_ITEMS}

def login_view(request):
    if request.user.is_authenticated: return redirect("dashboard")
    form = AuthenticationForm(request, data=request.POST or None)
    if request.method == "POST" and form.is_valid():
        login(request, form.get_user())
        return redirect(request.POST.get("next") or "dashboard")
    return render(request, "registration/login.html", {"form": form, "page_title": "Sign in"})

@login_required
def dashboard(request):
    today = date.today()
    open_opportunities = Opportunity.objects.exclude(stage__in=[Opportunity.Stage.WON, Opportunity.Stage.LOST])
    data = page_context("Home")
    data.update({"active_products": Product.objects.filter(state=PublishState.ACTIVE).annotate(client_count=Count("commercial_relationships", distinct=True)), "active_services": Service.objects.filter(state=PublishState.ACTIVE).annotate(client_count=Count("commercial_relationships", distinct=True)), "today_followups": open_opportunities.filter(follow_up_date=today), "overdue_followups": open_opportunities.filter(follow_up_date__lt=today)})
    return render(request, "pages/dashboard.html", data)

@login_required
def catalog(request): return render(request, "pages/catalog.html", page_context("Component catalog"))

@login_required
def profile(request):
    return render(request, "pages/profile.html", page_context("Profile"))

def save_form(request, form_class, template, title, success_url, instance=None):
    form = form_class(request.POST or None, instance=instance)
    if request.method == "POST" and form.is_valid():
        saved = form.save()
        messages.success(request, f"{saved} was saved.")
        return redirect(success_url(saved) if callable(success_url) else success_url)
    data = page_context(title)
    data.update({"form": form, "object": instance, "cancel_url": success_url(instance) if instance and callable(success_url) else success_url})
    return render(request, template, data)

@login_required
def product_list(request):
    data = page_context("Products"); data["items"] = Product.objects.annotate(client_count=Count("commercial_relationships", distinct=True))
    return render(request, "pages/product-list.html", data)
@login_required
def product_create(request): return save_form(request, ProductForm, "pages/model-form.html", "Add product", "product-list")
@login_required
def product_edit(request, pk):
    item = get_object_or_404(Product, pk=pk); return save_form(request, ProductForm, "pages/model-form.html", f"Edit {item.name}", lambda obj: f"/products/{obj.pk}/", instance=item)
@login_required
def product_detail(request, pk):
    product = get_object_or_404(Product, pk=pk)
    data = page_context(f"{product.name} detail"); data.update({"product": product, "clients": product.commercial_relationships.select_related("client"), "external_links": product.external_links.all(), "is_terracore": product.name == "TerraCore", "relationship_form": CommercialRelationshipForm(product=product)})
    return render(request, "pages/terracore-detail.html", data)

@login_required
def product_add_client(request, pk):
    product = get_object_or_404(Product, pk=pk)
    if request.method != "POST": return redirect("product-detail", pk=pk)
    form = CommercialRelationshipForm(request.POST, product=product)
    if form.is_valid():
        relationship, created = CommercialRelationship.objects.get_or_create(client=form.cleaned_data["client"], product=product, defaults={"source": CommercialRelationship.Source.MANUAL, "terra_account_url": form.cleaned_data["terra_account_url"]})
        if not created and form.cleaned_data["terra_account_url"]:
            relationship.terra_account_url = form.cleaned_data["terra_account_url"]
            relationship.save(update_fields=["terra_account_url"])
        messages.success(request, "Client relationship saved." if created else "The client relationship already exists."); return redirect("product-detail", pk=pk)
    data = page_context(f"{product.name} detail"); data.update({"product": product, "clients": product.commercial_relationships.select_related("client"), "external_links": product.external_links.all(), "is_terracore": product.name == "TerraCore", "relationship_form": form})
    return render(request, "pages/terracore-detail.html", data)

@login_required
def product_link_create(request, pk):
    product = get_object_or_404(Product, pk=pk)
    form = ExternalLinkForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        link = form.save(commit=False); link.product = product; link.save()
        messages.success(request, "External link saved."); return redirect("product-detail", pk=pk)
    data = page_context(f"Add link to {product.name}"); data.update({"form": form, "cancel_url": f"/products/{pk}/"})
    return render(request, "pages/model-form.html", data)
@login_required
def terracore_detail(request):
    product = Product.objects.filter(name="TerraCore").first()
    if not product: raise Http404("TerraCore is not configured. Load portfolio data or create it first.")
    return redirect("product-detail", pk=product.pk)

@login_required
def service_list(request):
    data = page_context("Services"); data["items"] = Service.objects.annotate(client_count=Count("commercial_relationships", distinct=True)); return render(request, "pages/service-list.html", data)
@login_required
def service_create(request): return save_form(request, ServiceForm, "pages/model-form.html", "Add service", "service-list")
@login_required
def service_detail(request, pk):
    service = get_object_or_404(Service, pk=pk)
    data = page_context(service.name); data.update({"service": service, "clients": service.commercial_relationships.select_related("client"), "external_links": service.external_links.all()}); return render(request, "pages/service-detail.html", data)
@login_required
def service_edit(request, pk):
    item = get_object_or_404(Service, pk=pk); return save_form(request, ServiceForm, "pages/model-form.html", f"Edit {item.name}", "service-list", instance=item)

@login_required
def service_link_create(request, pk):
    service = get_object_or_404(Service, pk=pk)
    form = ExternalLinkForm(request.POST or None)
    if request.method == "POST" and form.is_valid():
        link = form.save(commit=False); link.service = service; link.save()
        messages.success(request, "External link saved."); return redirect("service-detail", pk=pk)
    data = page_context(f"Add link to {service.name}"); data.update({"form": form, "cancel_url": f"/services/{pk}/"})
    return render(request, "pages/model-form.html", data)

@login_required
def external_link_edit(request, pk):
    link = get_object_or_404(ExternalLink, pk=pk)
    form = ExternalLinkForm(request.POST or None, instance=link)
    if request.method == "POST" and form.is_valid():
        form.save(); messages.success(request, "External link saved.")
        return redirect("product-detail" if link.product else "service-detail", pk=(link.product_id or link.service_id))
    data = page_context(f"Edit {link.name}"); data.update({"form": form, "object": link, "cancel_url": f"/products/{link.product_id}/" if link.product_id else f"/services/{link.service_id}/"})
    return render(request, "pages/model-form.html", data)

@login_required
def client_list(request):
    data = page_context("Clients"); data["items"] = Client.objects.annotate(relationship_count=Count("commercial_relationships", distinct=True)); return render(request, "pages/client-list.html", data)
@login_required
def client_create(request): return save_form(request, ClientForm, "pages/model-form.html", "Add client", "client-list")
@login_required
def client_edit(request, pk):
    item = get_object_or_404(Client, pk=pk); return save_form(request, ClientForm, "pages/model-form.html", f"Edit {item.name}", "client-list", instance=item)

@login_required
def opportunity_list(request):
    data = page_context("Sales"); data["items"] = Opportunity.objects.select_related("product", "service", "client"); return render(request, "pages/opportunity-list.html", data)
@login_required
def opportunity_create(request): return save_form(request, OpportunityForm, "pages/opportunity-form.html", "Create opportunity", "opportunity-list")
@login_required
def opportunity_edit(request, pk):
    item = get_object_or_404(Opportunity, pk=pk); return save_form(request, OpportunityForm, "pages/opportunity-form.html", f"Edit {item.party_name}", lambda obj: f"/opportunities/{obj.pk}/", instance=item)
@login_required
def opportunity_detail(request, pk):
    opportunity = get_object_or_404(Opportunity.objects.select_related("product", "service", "client"), pk=pk)
    data = page_context(f"{opportunity.party_name} opportunity"); data.update({"opportunity": opportunity, "win_form": WinOpportunityForm()}); return render(request, "pages/opportunity-detail.html", data)
@login_required
def opportunity_win(request, pk):
    opportunity = get_object_or_404(Opportunity, pk=pk)
    if request.method != "POST": return redirect("opportunity-detail", pk=pk)
    form = WinOpportunityForm(request.POST)
    if form.is_valid():
        form.save_for(opportunity); messages.success(request, "Opportunity marked as won and the client relationship was saved."); return redirect("opportunity-detail", pk=pk)
    data = page_context(f"{opportunity.party_name} opportunity"); data.update({"opportunity": opportunity, "win_form": form}); return render(request, "pages/opportunity-detail.html", data)

@login_required
def tool_list(request):
    data = page_context("Tools"); data["items"] = ToolLink.objects.select_related("product"); return render(request, "pages/tool-list.html", data)
@login_required
def tool_create(request): return save_form(request, ToolLinkForm, "pages/model-form.html", "Add tool", "tool-list")
@login_required
def tool_edit(request, pk):
    item = get_object_or_404(ToolLink, pk=pk); return save_form(request, ToolLinkForm, "pages/model-form.html", f"Edit {item.name}", "tool-list", instance=item)

@login_required
def guide_list(request):
    data = page_context("Processes"); data["items"] = ProcessGuide.objects.prefetch_related("steps"); return render(request, "pages/guide-list.html", data)
@login_required
def guide_create(request): return save_form(request, ProcessGuideForm, "pages/model-form.html", "Add process guide", "guide-list")
@login_required
def guide_edit(request, pk):
    item = get_object_or_404(ProcessGuide, pk=pk); return save_form(request, ProcessGuideForm, "pages/model-form.html", f"Edit {item.title}", lambda obj: f"/processes/{obj.pk}/", instance=item)
@login_required
def guide_detail(request, pk):
    guide = get_object_or_404(ProcessGuide.objects.prefetch_related("steps"), pk=pk)
    data = page_context(guide.title); data["guide"] = guide; return render(request, "pages/guide-detail.html", data)

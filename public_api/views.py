import hmac
from functools import wraps

from django.conf import settings
from django.db.models import Q
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods

from os_ui.models import Product, PublishState, Service

from .serializers import SUPPORTED_LANGS, serialize_product, serialize_service


def public_catalog_endpoint(view):
    """Mark a view as a read-only public catalog endpoint and enforce optional bearer token auth."""

    @require_http_methods(["GET", "HEAD"])
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        expected = getattr(settings, "PUBLIC_CATALOG_TOKEN", "")
        if expected:
            header = request.headers.get("Authorization", "")
            prefix = "Bearer "
            provided = header[len(prefix) :].strip() if header.startswith(prefix) else ""
            if not provided or not hmac.compare_digest(provided, expected):
                return JsonResponse({"detail": "Authentication required."}, status=401)
        response = view(request, *args, **kwargs)
        response["Cache-Control"] = "private, no-store" if expected else "public, max-age=300"
        return response

    wrapped.is_public_api = True
    return wrapped


def _requested_lang(request):
    lang = request.GET.get("lang", "es").strip().lower()
    return lang if lang in SUPPORTED_LANGS else "es"


def _public_products():
    return Product.objects.filter(state=PublishState.ACTIVE, is_public=True).order_by("display_order", "name")


def _public_services():
    return Service.objects.filter(state=PublishState.ACTIVE, is_public=True).order_by("display_order", "name")


@public_catalog_endpoint
def public_service_list(request):
    lang = _requested_lang(request)
    items = [serialize_service(item, lang=lang) for item in _public_services()]
    return JsonResponse({"version": "1", "lang": lang, "services": items})


@public_catalog_endpoint
def public_product_list(request):
    lang = _requested_lang(request)
    items = [serialize_product(item, lang=lang) for item in _public_products()]
    return JsonResponse({"version": "1", "lang": lang, "products": items})


@public_catalog_endpoint
def public_product_detail(request, slug):
    lang = _requested_lang(request)
    product = _public_products().filter(slug=slug).first()
    if product is None:
        return JsonResponse({"detail": "Product not found."}, status=404)
    return JsonResponse({"version": "1", "lang": lang, "product": serialize_product(product, lang=lang)})


@public_catalog_endpoint
def public_landing_payload(request):
    lang = _requested_lang(request)
    return JsonResponse(
        {
            "version": "1",
            "lang": lang,
            "services": [serialize_service(item, lang=lang) for item in _public_services()],
            "products": [serialize_product(item, lang=lang) for item in _public_products()],
        }
    )


@public_catalog_endpoint
def public_help_articles(request):
    """Published help articles of public products (and company-wide ones) for customer help centers. ?product=<slug> filters."""
    from support.models import HelpArticle

    lang = _requested_lang(request)
    articles = HelpArticle.objects.filter(published=True).filter(
        Q(product=None) | Q(product__in=_public_products())
    ).select_related("product")
    if lang != "all":
        articles = articles.filter(language=lang)
    slug = request.GET.get("product", "").strip()
    if slug:
        articles = articles.filter(product__slug=slug)
    items = [
        {"product": article.product.slug if article.product_id else None, "slug": article.slug, "language": article.language, "title": article.title, "summary": article.summary, "body": article.body, "updated_at": article.updated_at.isoformat()}
        for article in articles
    ]
    return JsonResponse({"version": "1", "lang": lang, "articles": items})

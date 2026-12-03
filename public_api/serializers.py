"""Allowlist serializers for the public catalog API (/api/public/v1/).

Only explicitly public fields are returned. Internal notes, clients, commercial
relationships, opportunities, and private integration records are never exposed.
"""

SUPPORTED_LANGS = ("es", "en", "all")


def _lines(value):
    return [line.strip() for line in (value or "").splitlines() if line.strip()]


def _pick(es_value, en_value, lang, fallback=""):
    if lang == "en":
        return en_value or es_value or fallback
    return es_value or en_value or fallback


def serialize_product(product, lang="es"):
    base = {
        "slug": product.slug,
        "name": product.name,
        "product_type": product.product_type,
        "commercial_status": product.commercial_status,
        "public_url": product.public_url,
        "docs_url": product.docs_url,
        "display_order": product.display_order,
    }
    if lang == "all":
        base["copy"] = {
            "es": {
                "status_label": product.public_status_label_es,
                "tagline": product.public_tagline_es,
                "description": product.public_description_es or product.description,
                "features": _lines(product.public_features_es),
                "cta_label": product.public_cta_label_es,
            },
            "en": {
                "status_label": product.public_status_label_en or product.public_status_label_es,
                "tagline": product.public_tagline_en or product.public_tagline_es,
                "description": product.public_description_en or product.public_description_es or product.description,
                "features": _lines(product.public_features_en) or _lines(product.public_features_es),
                "cta_label": product.public_cta_label_en or product.public_cta_label_es,
            },
        }
        return base

    base.update(
        {
            "status_label": _pick(product.public_status_label_es, product.public_status_label_en, lang),
            "tagline": _pick(product.public_tagline_es, product.public_tagline_en, lang),
            "description": _pick(product.public_description_es, product.public_description_en, lang, fallback=product.description),
            "features": _lines(product.public_features_en) or _lines(product.public_features_es)
            if lang == "en"
            else _lines(product.public_features_es) or _lines(product.public_features_en),
            "cta_label": _pick(product.public_cta_label_es, product.public_cta_label_en, lang),
        }
    )
    return base


def serialize_service(service, lang="es"):
    base = {
        "slug": service.slug,
        "name": service.name,
        "cta_href": service.public_cta_href,
        "display_order": service.display_order,
    }
    if lang == "all":
        base["copy"] = {
            "es": {
                "tag": service.public_tag_es,
                "title": service.public_title_es or service.name,
                "description": service.public_description_es or service.description,
                "scope": service.scope,
                "features": _lines(service.public_features_es),
                "cta_label": service.public_cta_label_es,
            },
            "en": {
                "tag": service.public_tag_en or service.public_tag_es,
                "title": service.public_title_en or service.public_title_es or service.name,
                "description": service.public_description_en or service.public_description_es or service.description,
                "scope": service.scope,
                "features": _lines(service.public_features_en) or _lines(service.public_features_es),
                "cta_label": service.public_cta_label_en or service.public_cta_label_es,
            },
        }
        return base

    base.update(
        {
            "tag": _pick(service.public_tag_es, service.public_tag_en, lang),
            "title": _pick(service.public_title_es, service.public_title_en, lang, fallback=service.name),
            "description": _pick(service.public_description_es, service.public_description_en, lang, fallback=service.description),
            "scope": service.scope,
            "features": _lines(service.public_features_en) or _lines(service.public_features_es)
            if lang == "en"
            else _lines(service.public_features_es) or _lines(service.public_features_en),
            "cta_label": _pick(service.public_cta_label_es, service.public_cta_label_en, lang),
        }
    )
    return base

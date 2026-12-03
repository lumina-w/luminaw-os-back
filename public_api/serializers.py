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
        "is_featured": product.is_featured,
        "public_url": product.public_url,
        "docs_url": product.docs_url,
        "image": product.public_image,
        "display_order": product.display_order,
    }
    if lang == "all":
        base["copy"] = {
            "es": {
                "status_label": product.public_status_label_es,
                "tagline": product.public_tagline_es,
                "description": product.public_description_es or product.description,
                "features_heading": product.public_features_heading_es,
                "features": _lines(product.public_features_es),
                "chips": _lines(product.public_chips_es),
                "note": product.public_note_es,
                "cta_label": product.public_cta_label_es,
            },
            "en": {
                "status_label": product.public_status_label_en or product.public_status_label_es,
                "tagline": product.public_tagline_en or product.public_tagline_es,
                "description": product.public_description_en or product.public_description_es or product.description,
                "features_heading": product.public_features_heading_en or product.public_features_heading_es,
                "features": _lines(product.public_features_en) or _lines(product.public_features_es),
                "chips": _lines(product.public_chips_en) or _lines(product.public_chips_es),
                "note": product.public_note_en or product.public_note_es,
                "cta_label": product.public_cta_label_en or product.public_cta_label_es,
            },
        }
        return base

    base.update(
        {
            "status_label": _pick(product.public_status_label_es, product.public_status_label_en, lang),
            "tagline": _pick(product.public_tagline_es, product.public_tagline_en, lang),
            "description": _pick(product.public_description_es, product.public_description_en, lang, fallback=product.description),
            "features_heading": _pick(product.public_features_heading_es, product.public_features_heading_en, lang),
            "features": _lines(product.public_features_en) or _lines(product.public_features_es)
            if lang == "en"
            else _lines(product.public_features_es) or _lines(product.public_features_en),
            "chips": _lines(product.public_chips_en) or _lines(product.public_chips_es)
            if lang == "en"
            else _lines(product.public_chips_es) or _lines(product.public_chips_en),
            "note": _pick(product.public_note_es, product.public_note_en, lang),
            "cta_label": _pick(product.public_cta_label_es, product.public_cta_label_en, lang),
        }
    )
    return base


def serialize_service(service, lang="es"):
    base = {
        "slug": service.slug,
        "name": service.name,
        "is_primary": service.is_primary,
        "cta_href": service.public_cta_href,
        "cta_secondary_href": service.public_cta_secondary_href,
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
                "cta_secondary_label": service.public_cta_secondary_label_es,
            },
            "en": {
                "tag": service.public_tag_en or service.public_tag_es,
                "title": service.public_title_en or service.public_title_es or service.name,
                "description": service.public_description_en or service.public_description_es or service.description,
                "scope": service.scope,
                "features": _lines(service.public_features_en) or _lines(service.public_features_es),
                "cta_label": service.public_cta_label_en or service.public_cta_label_es,
                "cta_secondary_label": service.public_cta_secondary_label_en or service.public_cta_secondary_label_es,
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
            "cta_secondary_label": _pick(service.public_cta_secondary_label_es, service.public_cta_secondary_label_en, lang),
        }
    )
    return base

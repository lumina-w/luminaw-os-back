"""Resources mirrored from a product's technical profile surfaces (mikairo-back ADR 0017).

The producer's technical profile is the source of truth for where each surface
lives; every sync makes the product's catalog-made resources match it, so the
uptime and certificate probes cover them without anyone typing them twice.
Monitoring flags and notes the owner set are kept. Local surfaces are skipped:
nothing outside a laptop can probe them.
"""

from django.db import transaction

from infra.models import Environment, Resource

ENVIRONMENTS = {"prod": Environment.PRODUCTION, "stg": Environment.STAGING, "dev": Environment.DEVELOPMENT}
PROVIDERS = {
    "vercel": Resource.Provider.VERCEL,
    "vps": Resource.Provider.HOSTINGER,
    "cloudflare": Resource.Provider.CLOUDFLARE,
    "github": Resource.Provider.GITHUB,
}


@transaction.atomic
def apply_catalog_surfaces(product, surfaces):
    """Create, update and remove the product's catalog-made resources; returns the kept count."""
    if product is None:
        return 0
    existing = {resource.catalog_key: resource for resource in Resource.objects.filter(product=product).exclude(catalog_key="")}
    kept = set()
    for surface in surfaces:
        environment = ENVIRONMENTS.get(surface.get("environment"))
        if environment is None:
            continue
        key = surface["code"]
        kept.add(key)
        values = {
            "environment": environment,
            "kind": Resource.Kind.SERVICE if surface.get("kind") == "api" else Resource.Kind.DEPLOYMENT,
            "provider": PROVIDERS.get(surface.get("provider"), Resource.Provider.OTHER),
            "name": surface.get("label", key)[:160],
            "url": (surface.get("health_url") or surface.get("url") or "")[:300],
            "identifier": (surface.get("service") or "")[:120],
        }
        resource = existing.get(key)
        if resource is None:
            Resource.objects.create(product=product, catalog_key=key, **values)
            continue
        changed = [name for name, value in values.items() if getattr(resource, name) != value]
        for name in changed:
            setattr(resource, name, values[name])
        if changed:
            resource.save(update_fields=changed)
    Resource.objects.filter(product=product, catalog_key__in=set(existing) - kept).delete()
    return len(kept)

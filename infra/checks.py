"""Scheduled checks: live status every few minutes, expiry and drift once a day. Each raises or resolves alerts."""

import logging
import re
from datetime import timedelta

from django.utils import timezone

from hub import github
from hub.models import Dependency

from infra import probes
from infra.alerts import raise_alert, resolve_alert
from infra.models import Alert, Credential, DesignSystem, Resource, ResourceCheck, RestoreDrill, Subscription

logger = logging.getLogger(__name__)

CERT_WARN_DAYS = 21
DOMAIN_WARN_DAYS = 30
ROTATION_WARN_DAYS = 14
RENEWAL_WARN_DAYS = 14
CHECK_RETENTION_DAYS = 90
RANK = {Resource.Status.UNKNOWN: 0, Resource.Status.UP: 1, Resource.Status.DEGRADED: 2, Resource.Status.DOWN: 3}
VERCEL = {"READY": Resource.Status.UP, "ERROR": Resource.Status.DOWN, "CANCELED": Resource.Status.DEGRADED, "NONE": Resource.Status.UNKNOWN}


def _worse(a, b):
    return a if RANK[a] >= RANK[b] else b


def check_resource(resource, client, now=None):
    now = now or timezone.now()
    status, details = Resource.Status.UNKNOWN, []
    if resource.url:
        up, code, elapsed, error = probes.uptime(client, resource.url)
        status = Resource.Status.UP if up else Resource.Status.DOWN
        resource.response_ms = elapsed
        details.append(f"HTTP {code}" if code else error)
        key = f"downtime:{resource.pk}"
        if up:
            resolve_alert(key)
        else:
            raise_alert(
                key,
                Alert.Kind.DOWNTIME,
                f"{resource.name} is down",
                severity="critical" if resource.environment == "production" else "high",
                detail=f"{resource.url} answered {code or error}.",
                product=resource.product_id,
                resource=resource,
            )
    if resource.identifier:
        try:
            if resource.provider == Resource.Provider.VERCEL:
                state = probes.vercel_deployment(client, resource.identifier)
                provider_status = VERCEL.get(state, Resource.Status.DEGRADED)
                key = f"deployment:{resource.pk}"
                if state == "ERROR":
                    raise_alert(key, Alert.Kind.DEPLOYMENT, f"{resource.name}: last production deployment failed", severity="high", product=resource.product_id, resource=resource)
                elif state == "READY":
                    resolve_alert(key)
                details.append(f"Vercel {state}")
            elif resource.provider == Resource.Provider.CLOUDFLARE:
                state = probes.cloudflare_zone(client, resource.identifier)
                provider_status = Resource.Status.UP if state == "active" else Resource.Status.DEGRADED
                details.append(f"Cloudflare zone {state}")
            elif resource.provider == Resource.Provider.HOSTINGER:
                state = probes.hostinger_vm(client, resource.identifier)
                provider_status = Resource.Status.UP if state == "running" else Resource.Status.DOWN
                details.append(f"Hostinger VM {state}")
            else:
                provider_status = Resource.Status.UNKNOWN
            status = _worse(status, provider_status)
        except (probes.ProbeError, ValueError) as exc:
            details.append(str(exc))
        except Exception as exc:  # network failures of a provider API
            details.append(type(exc).__name__)
    resource.status, resource.status_detail, resource.checked_at = status, "; ".join(details)[:300], now
    resource.save(update_fields=["status", "status_detail", "response_ms", "checked_at"])
    if status != Resource.Status.UNKNOWN:
        ResourceCheck.objects.create(resource=resource, checked_at=now, status=status, response_ms=resource.response_ms if resource.url else None)
    return resource


def run_frequent(now=None, transport=None):
    with probes.http_client(transport) as client:
        for resource in Resource.objects.filter(monitored=True).select_related("product"):
            try:
                check_resource(resource, client, now)
            except Exception:
                logger.exception("infra.check failed resource=%s", resource.pk)


def _days(when, now):
    return (when - now).days


def check_certificates(now):
    for resource in Resource.objects.filter(monitored=True, url__startswith="https://"):
        try:
            expires = probes.certificate_expiry(resource.url)
        except Exception as exc:
            logger.warning("infra.certificate unreadable resource=%s error=%s", resource.pk, type(exc).__name__)
            continue
        resource.certificate_expires_at = expires
        resource.save(update_fields=["certificate_expires_at"])
        key, days = f"certificate:{resource.pk}", _days(expires, now)
        if days <= CERT_WARN_DAYS:
            raise_alert(
                key,
                Alert.Kind.CERTIFICATE,
                f"TLS certificate of {resource.name} expires in {max(days, 0)} days",
                severity="critical" if days <= 7 else "high",
                detail=f"{resource.url} certificate notAfter {expires.date().isoformat()}.",
                product=resource.product_id,
                resource=resource,
            )
        else:
            resolve_alert(key)


def check_domains(client, now):
    for resource in Resource.objects.filter(kind=Resource.Kind.DOMAIN):
        domain = probes.registrable_domain(resource.url or resource.name)
        try:
            expires = probes.domain_expiry(client, domain)
        except Exception as exc:
            logger.warning("infra.domain unreadable domain=%s error=%s", domain, type(exc).__name__)
            continue
        if expires is None:
            continue
        resource.domain_expires_at = expires
        resource.save(update_fields=["domain_expires_at"])
        key, days = f"domain:{domain}", _days(expires, now)
        if days <= DOMAIN_WARN_DAYS:
            raise_alert(key, Alert.Kind.DOMAIN, f"Domain {domain} expires in {max(days, 0)} days", severity="critical" if days <= 7 else "high", product=resource.product_id, resource=resource)
        else:
            resolve_alert(key)


def check_credentials(today):
    for credential in Credential.objects.exclude(rotated_at=None):
        key, due = f"credential:{credential.pk}", credential.rotation_due
        if due <= today + timedelta(days=ROTATION_WARN_DAYS):
            overdue = due < today
            raise_alert(
                key,
                Alert.Kind.CREDENTIAL,
                f"Rotate {credential.name}" + (" (overdue)" if overdue else f" by {due.isoformat()}"),
                severity="high" if overdue else "medium",
                detail=f"Stored at {credential.location}. Last rotated {credential.rotated_at.isoformat()}.",
                product=credential.product_id,
            )
        else:
            resolve_alert(key)


def check_renewals(today):
    for subscription in Subscription.objects.filter(active=True).exclude(renewal_date=None):
        key = f"renewal:{subscription.pk}:{subscription.renewal_date.isoformat()}"
        if today <= subscription.renewal_date <= today + timedelta(days=RENEWAL_WARN_DAYS):
            raise_alert(
                key,
                Alert.Kind.RENEWAL,
                f"{subscription.provider} {subscription.service} renews on {subscription.renewal_date.isoformat()}",
                severity="low",
                detail=f"{subscription.amount} {subscription.currency} {subscription.period}.",
                product=subscription.product_id,
            )
        elif subscription.renewal_date < today:
            resolve_alert(key)


def version_tuple(value):
    numbers = re.findall(r"\d+", value or "")
    return tuple(int(number) for number in numbers[:3]) if numbers else None


def behind(consumed, latest):
    """True when the consumer is behind on the major or minor version."""
    have, want = version_tuple(consumed), version_tuple(latest)
    if not have or not want:
        return False
    return have[:2] < want[:2]


def record_releases(system, items):
    """Keep every published release of a design system; return the latest stable one."""
    from design.models import DesignRelease

    for item in items:
        published = github.parse_time(item.get("published_at"))
        if published is None or item.get("draft"):
            continue
        DesignRelease.objects.update_or_create(
            design_system=system, version=item.get("tag_name", "").lstrip("v")[:60],
            defaults={"url": item.get("html_url", "")[:300], "notes": (item.get("body") or "")[:5000], "released_at": published},
        )
    stable = [item for item in items if item.get("published_at") and not item.get("draft") and not item.get("prerelease")]
    if not stable:
        return None
    latest = max(stable, key=lambda item: item["published_at"])
    return DesignRelease.objects.get(design_system=system, version=latest.get("tag_name", "").lstrip("v")[:60])


def check_design_systems(now, client_factory=github.GitHubClient):
    systems = list(DesignSystem.objects.all())
    if github.configured() and any(system.repository for system in systems):
        try:
            with client_factory() as client:
                for system in systems:
                    if not system.repository:
                        continue
                    release = record_releases(system, client.releases(system.repository) or [])
                    if release:
                        system.latest_version, system.released_at = release.version, release.released_at
                    system.checked_at = now
                    system.save(update_fields=["latest_version", "released_at", "checked_at"])
        except github.GitHubError as exc:
            logger.warning("infra.design releases unreadable error=%s", exc)
    for system in systems:
        for dependency in Dependency.objects.filter(name=system.package).select_related("repository__product"):
            key = f"design:{system.pk}:{dependency.repository_id}"
            if system.latest_version and behind(dependency.version, system.latest_version):
                raise_alert(
                    key,
                    Alert.Kind.DESIGN,
                    f"{dependency.repository.full_name} uses {system.name} {dependency.version}, latest is {system.latest_version}",
                    severity="low",
                    product=dependency.repository.product_id,
                )
            else:
                resolve_alert(key)


def check_backups(now):
    """A backup that missed its interval, or whose restore drill is overdue, raises an alert."""
    for resource in Resource.objects.exclude(backup_every_hours=None, restore_drill_every_days=None):
        key = f"backup:{resource.pk}"
        if resource.backup_every_hours:
            limit = timedelta(hours=resource.backup_every_hours * 1.5)
            if resource.last_backup_at is None or now - resource.last_backup_at > limit:
                raise_alert(key, Alert.Kind.BACKUP, f"{resource.name}: no recent backup", severity="high", detail=f"Last backup: {resource.last_backup_at:%Y-%m-%d %H:%M}." if resource.last_backup_at else "No backup recorded.", product=resource.product_id, resource=resource)
            else:
                resolve_alert(key)
        drill_key = f"restore-drill:{resource.pk}"
        if resource.restore_drill_every_days:
            last = RestoreDrill.objects.filter(resource=resource, outcome=RestoreDrill.Outcome.PASSED).order_by("-performed_at").first()
            if last is None or now - last.performed_at > timedelta(days=resource.restore_drill_every_days):
                raise_alert(drill_key, Alert.Kind.BACKUP, f"{resource.name}: restore drill due", detail=f"Last passed drill: {last.performed_at:%Y-%m-%d}." if last else "No passed restore drill.", product=resource.product_id, resource=resource)
            else:
                resolve_alert(drill_key)


def run_daily(now=None, transport=None):
    now = now or timezone.now()
    ResourceCheck.objects.filter(checked_at__lt=now - timedelta(days=CHECK_RETENTION_DAYS)).delete()
    check_backups(now)
    check_certificates(now)
    with probes.http_client(transport) as client:
        check_domains(client, now)
    check_credentials(timezone.localdate())
    check_renewals(timezone.localdate())
    check_design_systems(now)

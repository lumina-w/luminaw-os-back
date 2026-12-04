"""Read-only probes: uptime, TLS certificate, domain expiry (RDAP) and provider status APIs."""

import socket
import ssl
import time
from datetime import datetime, timezone as dt_timezone
from urllib.parse import urlsplit

import httpx
from django.conf import settings

TIMEOUT = httpx.Timeout(10.0, connect=5.0)
UA = {"User-Agent": "lumina-os-monitor"}


class ProbeError(Exception):
    pass


def http_client(transport=None):
    return httpx.Client(timeout=TIMEOUT, transport=transport, headers=UA, follow_redirects=True)


def uptime(client, url):
    """(up, status_code, elapsed_ms, error); any 2xx or 3xx after redirects counts as up."""
    started = time.monotonic()
    try:
        response = client.get(url)
    except httpx.HTTPError as exc:
        return False, None, None, type(exc).__name__
    elapsed = int((time.monotonic() - started) * 1000)
    return response.status_code < 400, response.status_code, elapsed, ""


def certificate_expiry(url, timeout=10):
    """notAfter of the certificate served for the URL's host."""
    host = urlsplit(url).hostname
    if not host:
        raise ProbeError("No host in the URL.")
    context = ssl.create_default_context()
    context.minimum_version = ssl.TLSVersion.TLS_1_2
    with socket.create_connection((host, 443), timeout=timeout) as sock, context.wrap_socket(sock, server_hostname=host) as tls:
        not_after = tls.getpeercert()["notAfter"]
    return datetime.fromtimestamp(ssl.cert_time_to_seconds(not_after), tz=dt_timezone.utc)


def registrable_domain(url_or_domain):
    host = urlsplit(url_or_domain).hostname or url_or_domain
    parts = host.lower().strip(".").split(".")
    # Two-label suffixes such as .com.co keep three labels.
    if len(parts) >= 3 and len(parts[-1]) == 2 and parts[-2] in {"com", "net", "org", "co", "gov", "edu"}:
        return ".".join(parts[-3:])
    return ".".join(parts[-2:])


def domain_expiry(client, domain):
    response = client.get(f"https://rdap.org/domain/{domain}")
    if response.status_code != 200:
        raise ProbeError(f"RDAP answered {response.status_code}.")
    for event in response.json().get("events", []):
        if event.get("eventAction") == "expiration":
            return datetime.fromisoformat(event["eventDate"].replace("Z", "+00:00"))
    return None


def vercel_deployment(client, project_id):
    """State of the project's latest production deployment: READY, ERROR, BUILDING..."""
    if not settings.VERCEL_TOKEN:
        raise ProbeError("VERCEL_TOKEN is not set.")
    params = {"projectId": project_id, "limit": 1, "target": "production"}
    if settings.VERCEL_TEAM_ID:
        params["teamId"] = settings.VERCEL_TEAM_ID
    response = client.get("https://api.vercel.com/v6/deployments", params=params, headers={"Authorization": f"Bearer {settings.VERCEL_TOKEN}"})
    if response.status_code != 200:
        raise ProbeError(f"Vercel answered {response.status_code}.")
    deployments = response.json().get("deployments", [])
    return deployments[0].get("state", "UNKNOWN") if deployments else "NONE"


def cloudflare_zone(client, zone_id):
    if not settings.CLOUDFLARE_API_TOKEN:
        raise ProbeError("CLOUDFLARE_API_TOKEN is not set.")
    response = client.get(f"https://api.cloudflare.com/client/v4/zones/{zone_id}", headers={"Authorization": f"Bearer {settings.CLOUDFLARE_API_TOKEN}"})
    if response.status_code != 200:
        raise ProbeError(f"Cloudflare answered {response.status_code}.")
    return response.json().get("result", {}).get("status", "unknown")


def hostinger_vm(client, vm_id):
    if not settings.HOSTINGER_API_TOKEN:
        raise ProbeError("HOSTINGER_API_TOKEN is not set.")
    response = client.get(
        f"https://developers.hostinger.com/api/vps/v1/virtual-machines/{vm_id}",
        headers={"Authorization": f"Bearer {settings.HOSTINGER_API_TOKEN}"},
    )
    if response.status_code != 200:
        raise ProbeError(f"Hostinger answered {response.status_code}.")
    return response.json().get("state", "unknown")

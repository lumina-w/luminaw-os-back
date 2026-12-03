import re
from io import BytesIO

import qrcode
import qrcode.image.svg
from django.shortcuts import resolve_url
from django.utils.http import url_has_allowed_host_and_scheme


def safe_next_url(request, fallback="dashboard"):
    """Return the requested `next` URL only when it stays on this host, otherwise the fallback."""
    candidate = request.POST.get("next") or request.GET.get("next")
    if candidate and url_has_allowed_host_and_scheme(candidate, allowed_hosts={request.get_host()}, require_https=request.is_secure()):
        return candidate
    return resolve_url(fallback) if fallback else ""


def qr_code_svg(data):
    """Inline SVG for an HTML page: no XML declaration, and filling its container instead of fixed millimetres."""
    buffer = BytesIO()
    qrcode.make(data, image_factory=qrcode.image.svg.SvgPathImage).save(buffer)
    svg = buffer.getvalue().decode().split("?>", 1)[-1].strip()
    return re.sub(r'^<svg width="[^"]*" height="[^"]*"', '<svg width="100%" height="100%" aria-hidden="true"', svg)

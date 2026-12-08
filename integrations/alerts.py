"""Integration alerts (LW-STD-IPI IPI-OBS-04).

Every alert is logged at ERROR. When INTEGRATIONS_ALERT_EMAILS is set it is
also emailed, at most once per hour per source and kind. A mail failure is
logged and never breaks a sync. Messages hold slugs, codes and counts only:
no token, no producer payload, no personal data.
"""

import logging
from datetime import timedelta

from django.conf import settings
from django.core.mail import send_mail
from django.utils import timezone

from integrations.models import AlertNotice

logger = logging.getLogger(__name__)

REPEAT_AFTER = timedelta(hours=1)


def alert(source, kind, message, now=None):
    now = now or timezone.now()
    logger.error("integrations.alert source=%s kind=%s %s", source.slug, kind, message)
    if not settings.INTEGRATIONS_ALERT_EMAILS:
        return False
    notice = AlertNotice.objects.filter(source=source, kind=kind).first()
    if notice and now - notice.last_sent_at < REPEAT_AFTER:
        return False
    try:
        send_mail(
            f"[Lúmina OS] {source.name}: {AlertNotice.Kind(kind).label}",
            f"Source: {source.slug}\nAlert: {kind}\n{message}\n\nSee /integrations/ in Lúmina OS.",
            None,
            settings.INTEGRATIONS_ALERT_EMAILS,
        )
    except Exception as exc:  # mail must never stop a sync
        logger.error("integrations.alert_mail_failed source=%s kind=%s error=%s", source.slug, kind, type(exc).__name__)
        return False
    AlertNotice.objects.update_or_create(source=source, kind=kind, defaults={"last_sent_at": now, "message": message[:300]})
    return True

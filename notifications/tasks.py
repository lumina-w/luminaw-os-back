import logging

from procrastinate import RetryStrategy
from procrastinate.contrib.django import app

from work.tasks import WORK_QUEUE

logger = logging.getLogger(__name__)


class RetryablePushError(Exception):
    pass


@app.task(name="notifications.push", queue=WORK_QUEUE, retry=RetryStrategy(max_attempts=4, exponential_wait=10, retry_exceptions={RetryablePushError}))
def push(notification_id: int, subscription_id: int):
    """Deliver one notification to one device. An expired subscription is forgotten; a transient failure retries."""
    from notifications import services, webpush
    from notifications.models import Notification, PushSubscription

    notification = Notification.objects.select_related("recipient").filter(pk=notification_id, read_at=None).first()
    subscription = PushSubscription.objects.filter(pk=subscription_id).first()
    if notification is None or subscription is None or subscription.user_id != notification.recipient_id:
        return
    try:
        webpush.send(subscription.endpoint, subscription.p256dh, subscription.auth, services.payload(notification), urgency="high" if notification.urgent else "normal")
    except webpush.WebPushError as exc:
        if exc.gone:
            subscription.delete()
            logger.info("notifications.push_subscription_gone subscription=%s", subscription_id)
        elif exc.retryable:
            raise RetryablePushError(str(exc)) from None
        else:
            logger.warning("notifications.push_failed subscription=%s status=%s", subscription_id, exc.status_code)

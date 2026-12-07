"""Track the sessions people open so the profile can list and end them."""

from django.contrib.sessions.models import Session
from django.utils import timezone

from governance.models import SignInSession


def remember(request, user):
    key = request.session.session_key
    if not key:
        request.session.save()
        key = request.session.session_key
    SignInSession.objects.update_or_create(
        session_key=key, defaults={"user": user, "user_agent": request.META.get("HTTP_USER_AGENT", "")[:255]}
    )


def rekey(old_key, request):
    """A key rotation (for example after a password change) keeps the same tracked session."""
    SignInSession.objects.filter(session_key=old_key).update(session_key=request.session.session_key)


def live(user):
    """The user's tracked sessions that still exist, with their expiry; stale rows are dropped."""
    rows = list(SignInSession.objects.filter(user=user))
    expiries = dict(
        Session.objects.filter(session_key__in=[row.session_key for row in rows], expire_date__gt=timezone.now()).values_list(
            "session_key", "expire_date"
        )
    )
    gone = [row.pk for row in rows if row.session_key not in expiries]
    if gone:
        SignInSession.objects.filter(pk__in=gone).delete()
    return [(row, expiries[row.session_key]) for row in rows if row.session_key in expiries]


def end(row):
    Session.objects.filter(session_key=row.session_key).delete()
    row.delete()


def end_others(user, keep_key):
    for row in SignInSession.objects.filter(user=user).exclude(session_key=keep_key):
        end(row)

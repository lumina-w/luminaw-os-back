"""Company identity of a collaborator: the username and sign-in email follow from the name.

The username is the initial of the first given name plus the first surname, lowercase and without
accents ("Valentina", "Ramírez Gómez" -> "vramirez"); the email is that username on the company
domain. The owner is the exception and keeps the identity set in Django admin or the profile.
"""

import re
import unicodedata

from django.contrib.auth import get_user_model
from django.db.models import Q

COMPANY_EMAIL_DOMAIN = "luminaw.co"


def _words(value):
    plain = unicodedata.normalize("NFKD", value or "").encode("ascii", "ignore").decode()
    return re.findall(r"[a-z0-9]+", plain.lower())


def company_username(first_name, last_name):
    """The base username for a name, or None when either part has no usable letters."""
    given, surnames = _words(first_name), _words(last_name)
    if not given or not surnames:
        return None
    return given[0][0] + surnames[0]


def company_identity(first_name, last_name, exclude_pk=None):
    """(username, email) free for this person; a number is appended when the base is taken."""
    base = company_username(first_name, last_name)
    if base is None:
        return None
    User = get_user_model()
    others = User.objects.exclude(pk=exclude_pk) if exclude_pk else User.objects.all()
    candidate, suffix = base, 2
    while others.filter(Q(username__iexact=candidate) | Q(email__iexact=f"{candidate}@{COMPANY_EMAIL_DOMAIN}")).exists():
        candidate, suffix = f"{base}{suffix}", suffix + 1
    return candidate, f"{candidate}@{COMPANY_EMAIL_DOMAIN}"

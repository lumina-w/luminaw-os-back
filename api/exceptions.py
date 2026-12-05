from django.db.models import ProtectedError
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler


def exception_handler(exc, context):
    """Answer 409 when a delete is blocked by a PROTECT relation, instead of a 500."""
    if isinstance(exc, ProtectedError):
        return Response(
            {"detail": "This record is still referenced by other records.", "code": "protected"},
            status=status.HTTP_409_CONFLICT,
        )
    return drf_exception_handler(exc, context)

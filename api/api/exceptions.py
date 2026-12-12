from django.db.models import ProtectedError
from django.http import Http404
from rest_framework import status
from rest_framework.exceptions import APIException, NotFound, ParseError, PermissionDenied
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler


def exception_handler(exc, context):
    """DRF errors as `{"detail", "code"}`; field validation keeps its `{"field": [...]}` shape.

    A delete blocked by a PROTECT relation answers 409 instead of a 500. Parser and lookup errors get
    fixed sentences, so the parser's internals and model names never reach the client. Anything DRF
    does not handle propagates and `api.middleware.ApiErrorMiddleware` answers it as JSON.
    """
    if isinstance(exc, ProtectedError):
        return Response(
            {"detail": "This record is still referenced by other records.", "code": "protected"},
            status=status.HTTP_409_CONFLICT,
        )
    response = drf_exception_handler(exc, context)
    if response is None:
        return None
    if isinstance(exc, ParseError):
        response.data = {"detail": "The request body is not valid JSON.", "code": "parse_error"}
    elif isinstance(exc, (Http404, NotFound)):
        response.data = {"detail": "Not found.", "code": "not_found"}
    elif isinstance(exc, PermissionDenied) and str(exc.detail).startswith("CSRF Failed"):
        # The front matches the "CSRF Failed:" prefix to refresh its token and retry once.
        response.data["code"] = "csrf_failed"
    elif isinstance(response.data, dict) and isinstance(response.data.get("detail"), str) and "code" not in response.data:
        codes = exc.get_codes() if isinstance(exc, APIException) else None
        if isinstance(codes, str):
            response.data["code"] = codes
    return response

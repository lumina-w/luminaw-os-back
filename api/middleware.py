"""Every answer under /api/ is JSON, errors included.

DRF turns the errors it knows into JSON, but anything outside a DRF view does not reach its handler:
an unknown path, an exception raised by a middleware (a missing table, a lost database connection),
a request body over `DATA_UPLOAD_MAX_MEMORY_SIZE`, a disallowed host. Django answers those with an
HTML page, and with `DEBUG` the technical page, which the front cannot read and which shows internals.

This middleware sits outermost, so it sees the final response of every layer. Any error that is not
JSON becomes `{"detail": <sentence for people>, "code": <machine code>}`; a JSON error with a string
`detail` and no `code` gets the code of its status. Field validation errors (`{"field": [...]}`) are
left as they are. A 5xx never carries the exception text; with `DEBUG` on, a `debug` key names it so a
developer sees the cause without opening the console.
"""

import json
import sys

from django.conf import settings
from django.core.signals import got_request_exception
from django.http import JsonResponse

API_PREFIX = "/api/"
SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
# Headers an error answer must keep: they tell the client when to retry, how to authenticate or
# which methods exist.
KEPT_HEADERS = ("Retry-After", "WWW-Authenticate", "Allow", "Vary")

STATUS_ERRORS = {
    400: ("The request could not be processed.", "bad_request"),
    401: ("Sign in to continue.", "not_authenticated"),
    403: ("You do not have permission to do this.", "permission_denied"),
    404: ("Not found.", "not_found"),
    405: ("This method is not allowed here.", "method_not_allowed"),
    408: ("The request took too long. Try again.", "timeout"),
    409: ("This conflicts with the current state of the record.", "conflict"),
    413: ("The request is too large.", "too_large"),
    415: ("This content type is not supported.", "unsupported_media_type"),
    422: ("The request could not be applied.", "unprocessable"),
    429: ("Too many requests. Wait a moment and try again.", "throttled"),
    500: ("Something went wrong on the server. Try again; if it keeps happening, tell the owner.", "server_error"),
    502: ("The service is not available right now. Try again in a moment.", "unavailable"),
    503: ("The service is not available right now. Try again in a moment.", "unavailable"),
    504: ("The service took too long to answer. Try again in a moment.", "unavailable"),
}


def status_error(status: int) -> tuple[str, str]:
    if status in STATUS_ERRORS:
        return STATUS_ERRORS[status]
    return STATUS_ERRORS[500] if status >= 500 else STATUS_ERRORS[400]


def error_response(status: int, detail: str | None = None, code: str | None = None, **extra) -> JsonResponse:
    default_detail, default_code = status_error(status)
    return JsonResponse({"detail": detail or default_detail, "code": code or default_code, **extra}, status=status)


def _remember_exception(sender, request=None, **kwargs):
    if request is not None:
        request._api_exception = sys.exc_info()[1]


got_request_exception.connect(_remember_exception, dispatch_uid="api-error-middleware")


def _json_body(response):
    if "json" not in response.get("Content-Type", ""):
        return None
    try:
        return json.loads(response.content or b"null")
    except ValueError:
        return None


def _content_length(request) -> int:
    try:
        return int(request.META.get("CONTENT_LENGTH") or 0)
    except ValueError:
        return 0


class ApiErrorMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        path = request.path_info
        if not path.startswith(API_PREFIX):
            return self.get_response(request)
        # Django would redirect to the path with a slash, which drops the body of a write (and raises
        # with DEBUG on); a client sending it has a wrong path, so say so.
        if request.method not in SAFE_METHODS and not path.endswith("/"):
            return error_response(404, "Not found. API paths end with a slash.")
        response = self.get_response(request)
        if response.status_code < 400 or getattr(response, "streaming", False):
            return response
        return self._as_json(request, response)

    def _as_json(self, request, response):
        body = _json_body(response)
        if body is not None:
            if isinstance(body, dict) and isinstance(body.get("detail"), str) and "code" not in body:
                body["code"] = status_error(response.status_code)[1]
                response.content = json.dumps(body)
                response["Content-Length"] = str(len(response.content))
            return response

        status = response.status_code
        # Django answers a body over DATA_UPLOAD_MAX_MEMORY_SIZE with a plain 400.
        if status == 400 and _content_length(request) > settings.DATA_UPLOAD_MAX_MEMORY_SIZE:
            status = 413
        extra = {}
        exception = getattr(request, "_api_exception", None)
        if settings.DEBUG and status >= 500 and exception is not None:
            extra["debug"] = f"{type(exception).__name__}: {exception}"
        answer = error_response(status, **extra)
        for header in KEPT_HEADERS:
            if header in response:
                answer[header] = response[header]
        answer.cookies = response.cookies
        return answer

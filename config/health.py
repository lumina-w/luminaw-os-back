from django.http import JsonResponse
from django.views.decorators.http import require_GET


@require_GET
def health(request):
    """Liveness probe for the image HEALTHCHECK and the deploy: answers without a session or the database."""
    return JsonResponse({"status": "ok"})

from django.test import SimpleTestCase
from rest_framework.mixins import UpdateModelMixin

from api.offline import StaleVersionMixin
from api.urls import router

# Editable resources that predate the offline rules: an edit made offline against an old copy
# overwrites a newer change. The list may only shrink (issue: offline version checks).
VERSION_GAPS = {
    "products",
    "services",
    "hub/repositories",
    "links",
    "clients",
    "contacts",
    "opportunities",
    "tools",
    "processes",
    "people",
    "agents",
    "hub/integrations",
    "platform/resources",
    "platform/checklist",
    "platform/incidents",
    "platform/credentials",
    "platform/design-systems",
    "platform/subscriptions",
    "platform/restore-drills",
    "platform/observability",
    "platform/deploy-workflows",
    "security/vulnerabilities",
    "security/dependency-rules",
    "security/access-review-items",
    "security/personal-data",
    "security/legal-notices",
    "commercial/templates",
    "commercial/contracts",
    "commercial/demos",
    "project-members",
    "finance/rates",
    "finance/invoices",
    "finance/expenses",
    "engineering/debt",
    "engineering/standards-rules",
    "engineering/proposals",
    "design/token-changes",
    "design/reviews",
    "design/assets",
    "executive/kpis",
    "executive/decisions",
    "knowledge/entries",
    "autonomy/model-routes",
    "marketing/campaigns",
    "marketing/content",
    "marketing/accounts",
    "marketing/metrics",
    "marketing/keywords",
    "support/satisfaction",
    "support/help-articles",
    "support/cancellations",
    "roadmap",
    "handbook/sections",
    "handbook/articles",
}


def model_of(viewset):
    queryset = getattr(viewset, "queryset", None)
    if queryset is not None:
        return queryset.model
    serializer = getattr(viewset, "serializer_class", None)
    if serializer is None:
        # Viewsets that pick the serializer per action: ask for the one an edit uses.
        view = viewset(action="partial_update", format_kwarg=None)
        try:
            serializer = view.get_serializer_class()
        except Exception:
            return None
    return getattr(getattr(serializer, "Meta", None), "model", None)


def keeps_versions(viewset):
    model = model_of(viewset)
    return (
        issubclass(viewset, StaleVersionMixin)
        and model is not None
        and any(field.name == "updated_at" for field in model._meta.get_fields())
    )


class OfflineRulesTests(SimpleTestCase):
    """Writes made offline sync later, so every editable resource must detect a stale copy."""

    def editable(self):
        return {prefix: viewset for prefix, viewset, _ in router.registry if issubclass(viewset, UpdateModelMixin)}

    def test_new_editable_resources_refuse_edits_made_against_an_old_copy(self):
        missing = sorted(prefix for prefix, viewset in self.editable().items() if prefix not in VERSION_GAPS and not keeps_versions(viewset))
        self.assertEqual(
            missing,
            [],
            "Give the model an `updated_at` (auto_now) field and the viewset `StaleVersionMixin` "
            "(api/offline.py), so an edit synced from an offline device cannot overwrite a newer one.",
        )

    def test_the_list_of_old_gaps_only_shrinks(self):
        editable = self.editable()
        fixed = sorted(prefix for prefix in VERSION_GAPS if prefix in editable and keeps_versions(editable[prefix]))
        gone = sorted(VERSION_GAPS - editable.keys())
        self.assertEqual(fixed + gone, [], "Remove these from VERSION_GAPS in api/tests_offline_rules.py.")

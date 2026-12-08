import hashlib
from datetime import timedelta
from pathlib import Path
from unittest import mock

import yaml
from django.conf import settings
from django.test import TestCase, override_settings
from django.urls import reverse

from integrations.models import SyncKind, SyncRun
from integrations.scheduler import run_due
from integrations.sync import source_today
from os_ui.tests import make_user, sign_in_verified

from integrations.tests.fakes import ProducerTestCase, account, stamp

CONTRACT_DIR = Path(settings.BASE_DIR) / "contract" / "internal-commercial" / "v1"


def load_contract():
    return yaml.safe_load((CONTRACT_DIR / "openapi.yaml").read_text(encoding="utf-8"))


def resolve(doc, node):
    while "$ref" in node:
        node = doc["components"]["schemas"][node["$ref"].rsplit("/", 1)[-1]]
    return node


def mismatches(doc, node, value, where):
    """Every place where a value breaks the contract: an extra key, a missing required key or an enum miss."""
    node = resolve(doc, node)
    if "oneOf" in node:
        options = [resolve(doc, option) for option in node["oneOf"]]
        if value is None:
            return [] if any(o.get("type") == "null" for o in options) else [f"{where}: null"]
        return mismatches(doc, next(o for o in options if o.get("type") != "null"), value, where)
    kind = node.get("type")
    if value is None:
        return [] if isinstance(kind, list) and "null" in kind else [f"{where}: null"]
    problems = []
    if isinstance(value, dict) and "properties" in node:
        props = node["properties"]
        problems += [f"{where}: extra {key}" for key in set(value) - set(props)]
        problems += [f"{where}: missing {key}" for key in set(node.get("required", [])) - set(value)]
        for key, item in value.items():
            if key in props:
                problems += mismatches(doc, props[key], item, f"{where}.{key}")
    elif isinstance(value, list) and "items" in node:
        for index, item in enumerate(value):
            problems += mismatches(doc, node["items"], item, f"{where}[{index}]")
    if "enum" in node and value not in node["enum"]:
        problems.append(f"{where}: {value!r} not in enum")
    return problems


class ContractTests(ProducerTestCase):
    def test_vendored_contract_matches_its_checksum(self):
        expected = (CONTRACT_DIR / "SHA256SUMS").read_text().split()[0]
        self.assertEqual(hashlib.sha256((CONTRACT_DIR / "openapi.yaml").read_bytes()).hexdigest(), expected)

    def test_the_fake_producer_answers_in_contract_shapes(self):
        """The sync tests only prove something if what they consume is what a producer may send."""
        doc = load_contract()
        self.producer.save_account(account("a1", stamp(1)))
        self.producer.save_account(account("a2", stamp(2)))
        self.producer.erase("a2", stamp(3))
        day = source_today(self.source) - timedelta(days=1)
        self.producer.activity[day.isoformat()] = {"date": day.isoformat(), "registered_users": 1, "new_users": 0, "active_users_1d": 1, "active_users_7d": 1, "active_users_30d": 1, "active_accounts_30d": 1, "features": [{"key": "habits", "active_accounts_30d": 1, "events_1d": 2}]}
        run_due(client_factory=lambda source: self.make_client(source))
        with self.make_client() as client:
            client.get("/accounts/a2", "commercial.accounts:read")
        paths = {path for path, _ in self.producer.responses}
        self.assertEqual(paths, {"/meta", "/events", "/accounts", "/accounts/{account_id}", "/activity/daily"})
        for path, body in self.producer.responses:
            schema = doc["paths"][path]["get"]["responses"]["200"]["content"]["application/json"]["schema"]
            self.assertEqual(mismatches(doc, schema, body, path), [])

    def test_the_client_asks_only_for_scopes_the_contract_defines(self):
        doc = load_contract()
        defined = {operation["get"]["x-required-scope"] for operation in doc["paths"].values()}
        run_due(client_factory=lambda source: self.make_client(source))
        self.assertLessEqual({request["scope"] for request in self.producer.requests}, defined)


class StatusViewTests(ProducerTestCase):
    def test_admin_sees_each_source_and_its_runs(self):
        SyncRun.objects.create(source=self.source, kind=SyncKind.EVENTS, status=SyncRun.Status.FAILED, error_code="unavailable")
        sign_in_verified(self.client, make_user("ops", "os-owner"))
        with mock.patch("integrations.client.ProducerClient.get", side_effect=AssertionError("the page called a producer")):
            response = self.client.get(reverse("integration-status"))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'data-source="mikairo"')
        self.assertContains(response, "unavailable")

    def test_collaborators_are_refused(self):
        for group in ("os-development", "os-commercial", "os-read-only"):
            with self.subTest(group=group):
                sign_in_verified(self.client, make_user(group, group))
                self.assertEqual(self.client.get(reverse("integration-status")).status_code, 403)


class SourceValidationTests(TestCase):
    def test_producer_urls_must_use_https(self):
        from django.core.exceptions import ValidationError

        from integrations.models import ProductSource

        source = ProductSource(slug="okroot", name="OKRoot", base_url="http://okroot.test/internal/commercial/v1")
        with self.assertRaises(ValidationError):
            source.full_clean()

    @override_settings(INTEGRATIONS_ALLOWED_HOSTS=["mikairo-production-nginx"])
    def test_a_source_on_the_private_network_alias_passes_full_clean(self):
        from integrations.models import ProductSource

        ProductSource(slug="mikairo", name="Mikairo", base_url="http://mikairo-production-nginx:8081/internal/commercial/v1").full_clean()

    @override_settings(INTEGRATIONS_ALLOWED_HOSTS=["app.mikairo.co", "mikairo-production-nginx"])
    def test_plain_http_only_to_a_private_network_alias(self):
        from django.core.exceptions import ValidationError

        from integrations.models import validate_https

        validate_https("https://app.mikairo.co/internal/commercial/v1")
        validate_https("http://mikairo-production-nginx:8081/internal/commercial/v1")
        for url in ("http://localhost/internal/commercial/v1", "http://10.0.0.5/internal/commercial/v1", "ftp://mikairo-production-nginx/x"):
            with self.subTest(url=url), self.assertRaises(ValidationError):
                validate_https(url)

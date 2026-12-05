"""Signed JWT client assertions for producers (LW-STD-IPI 1.2.0, IPI-SEC-01 to 03).

One assertion per HTTP request, never reused: `jti` is single use at the
producer, so a retry signs a new one. The private key comes only from the
environment and is never logged; neither is any token.
"""

import time
import uuid
from dataclasses import dataclass

import jwt
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

LIFETIME_SECONDS = 60


@dataclass(frozen=True)
class AssertionSigner:
    key_id: str
    private_key: Ed25519PrivateKey
    environment: str

    @classmethod
    def from_settings(cls):
        pem = settings.INTEGRATIONS_SIGNING_KEY
        key_id = settings.INTEGRATIONS_SIGNING_KEY_ID
        if not pem or not key_id:
            raise ImproperlyConfigured("INTEGRATIONS_SIGNING_KEY and INTEGRATIONS_SIGNING_KEY_ID are required to pull products.")
        try:
            key = serialization.load_pem_private_key(pem.encode(), password=None)
        except ValueError as exc:
            raise ImproperlyConfigured("INTEGRATIONS_SIGNING_KEY is not a PEM private key.") from exc
        if not isinstance(key, Ed25519PrivateKey):
            raise ImproperlyConfigured("INTEGRATIONS_SIGNING_KEY must be an Ed25519 key.")
        return cls(key_id=key_id, private_key=key, environment=settings.INTEGRATIONS_ENVIRONMENT)

    @property
    def issuer(self):
        return f"lumina-os:{self.environment}"

    def audience(self, product_slug):
        return f"{product_slug}:{self.environment}"

    def sign(self, product_slug, scope, now=None):
        issued = int(now if now is not None else time.time())
        claims = {
            "iss": self.issuer,
            "aud": self.audience(product_slug),
            "scope": scope,
            "iat": issued,
            "exp": issued + LIFETIME_SECONDS,
            "jti": str(uuid.uuid4()),
        }
        return jwt.encode(claims, self.private_key, algorithm="EdDSA", headers={"kid": self.key_id})

    def public_key_pem(self):
        return self.private_key.public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo).decode()

    def __repr__(self):
        return f"AssertionSigner(key_id={self.key_id!r}, environment={self.environment!r})"


def generate_private_key_pem():
    key = Ed25519PrivateKey.generate()
    return key.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()).decode()

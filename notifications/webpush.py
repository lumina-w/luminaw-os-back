"""Web Push client: RFC 8030 delivery, RFC 8291 `aes128gcm` payload encryption and RFC 8292 VAPID (`ES256`).

Built on `cryptography`, `PyJWT` and `httpx`, which the project already uses. Endpoints are only accepted on the
push services in `WEBPUSH_ALLOWED_HOSTS`, so a subscription can never point the server at an arbitrary host.
Private keys and full endpoints are never logged.
"""

import base64
import json
import os
import struct
import time
from urllib.parse import urlparse

import httpx
import jwt
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from django.conf import settings

TIMEOUT_SECONDS = 5
DEFAULT_TTL = 24 * 3600
RECORD_SIZE = 4096
MAX_ENDPOINT_LENGTH = 1024


class WebPushError(Exception):
    """A push that failed. `retryable`: network, 429 or 5xx. `gone`: the subscription no longer exists."""

    def __init__(self, message, *, retryable=False, gone=False, status_code=None):
        super().__init__(message)
        self.retryable = retryable
        self.gone = gone
        self.status_code = status_code


def b64url_encode(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def b64url_decode(text):
    cleaned = (text or "").strip()
    return base64.urlsafe_b64decode(cleaned + "=" * (-len(cleaned) % 4))


def is_configured():
    return bool(settings.WEBPUSH_ENABLED and settings.WEBPUSH_VAPID_PUBLIC_KEY and settings.WEBPUSH_VAPID_PRIVATE_KEY and settings.WEBPUSH_VAPID_SUBJECT)


def _host_allowed(host):
    for entry in settings.WEBPUSH_ALLOWED_HOSTS:
        pattern = entry.strip().lower()
        if pattern.startswith("*."):
            if host.endswith(pattern[1:]) and host != pattern[2:]:
                return True
        elif host == pattern:
            return True
    return False


def validate_endpoint(endpoint):
    """The endpoint, if it is an HTTPS URL on an allowed push service; ValueError otherwise."""
    message = "The subscription endpoint is not valid."
    value = (endpoint or "").strip()
    try:
        parsed = urlparse(value)
        host = (parsed.hostname or "").lower()
        port = parsed.port
    except ValueError:
        raise ValueError(message) from None
    if (
        len(value) > MAX_ENDPOINT_LENGTH
        or parsed.scheme != "https"
        or not host
        or parsed.username is not None
        or parsed.password is not None
        or port not in (None, 443)
        or parsed.fragment
        or any(char.isspace() or ord(char) < 32 for char in value)
        or not _host_allowed(host)
    ):
        raise ValueError(message)
    return value


def validate_subscription(endpoint, p256dh, auth):
    """Normalized (endpoint, p256dh, auth) of a browser's PushSubscription; ValueError when any is invalid."""
    endpoint = validate_endpoint(endpoint)
    try:
        public_bytes = b64url_decode(p256dh)
        ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), public_bytes)
    except Exception:
        raise ValueError("The subscription p256dh key is not valid.") from None
    try:
        auth_bytes = b64url_decode(auth)
    except Exception:
        raise ValueError("The subscription auth secret is not valid.") from None
    if len(auth_bytes) < 16:
        raise ValueError("The subscription auth secret is not valid.")
    return endpoint, b64url_encode(public_bytes), b64url_encode(auth_bytes)


def generate_vapid_keypair():
    """(public, private) P-256 keys in base64url: the public one is the browser's `applicationServerKey`."""
    private_key = ec.generate_private_key(ec.SECP256R1())
    public_bytes = private_key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    private_bytes = private_key.private_numbers().private_value.to_bytes(32, "big")
    return b64url_encode(public_bytes), b64url_encode(private_bytes)


def _vapid_private_key():
    raw = b64url_decode(settings.WEBPUSH_VAPID_PRIVATE_KEY)
    if len(raw) != 32:
        raise WebPushError("The VAPID private key must be a 32-byte P-256 scalar in base64url.")
    return ec.derive_private_key(int.from_bytes(raw, "big"), ec.SECP256R1())


def encrypt(plaintext, p256dh, auth, salt=None):
    """`plaintext` encrypted for the subscription as one `aes128gcm` record (RFC 8291)."""
    receiver_bytes = b64url_decode(p256dh)
    receiver_key = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), receiver_bytes)
    salt = salt if salt is not None else os.urandom(16)
    sender_key = ec.generate_private_key(ec.SECP256R1())
    sender_bytes = sender_key.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    shared_secret = sender_key.exchange(ec.ECDH(), receiver_key)

    ikm = HKDF(algorithm=hashes.SHA256(), length=32, salt=b64url_decode(auth), info=b"WebPush: info\x00" + receiver_bytes + sender_bytes).derive(shared_secret)
    content_key = HKDF(algorithm=hashes.SHA256(), length=16, salt=salt, info=b"Content-Encoding: aes128gcm\x00").derive(ikm)
    nonce = HKDF(algorithm=hashes.SHA256(), length=12, salt=salt, info=b"Content-Encoding: nonce\x00").derive(ikm)

    ciphertext = AESGCM(content_key).encrypt(nonce, plaintext + b"\x02", None)
    return salt + struct.pack(">I", RECORD_SIZE) + bytes([len(sender_bytes)]) + sender_bytes + ciphertext


def vapid_authorization(endpoint):
    """The `Authorization: vapid t=..., k=...` header for the push service of `endpoint` (RFC 8292)."""
    parsed = urlparse(endpoint)
    claims = {"aud": f"{parsed.scheme}://{parsed.netloc}", "exp": int(time.time()) + 12 * 3600, "sub": settings.WEBPUSH_VAPID_SUBJECT}
    token = jwt.encode(claims, _vapid_private_key(), algorithm="ES256")
    return f"vapid t={token}, k={settings.WEBPUSH_VAPID_PUBLIC_KEY}"


def send(endpoint, p256dh, auth, payload, ttl=DEFAULT_TTL, urgency="normal"):
    """Deliver `payload` (a dict, sent as JSON) to one subscription. Raises WebPushError when it fails."""
    if not is_configured():
        raise WebPushError("Web Push is not configured.")
    try:
        endpoint = validate_endpoint(endpoint)
    except ValueError:
        raise WebPushError("The subscription endpoint is not valid.", gone=True) from None
    body = encrypt(json.dumps(payload, ensure_ascii=False).encode("utf-8"), p256dh, auth)
    headers = {
        "Authorization": vapid_authorization(endpoint),
        "Content-Encoding": "aes128gcm",
        "Content-Type": "application/octet-stream",
        "TTL": str(ttl),
        "Urgency": urgency,
    }
    try:
        with httpx.Client(timeout=TIMEOUT_SECONDS, follow_redirects=False, trust_env=False) as client:
            response = client.post(endpoint, content=body, headers=headers)
    except httpx.HTTPError as exc:
        raise WebPushError(f"Network error sending Web Push ({type(exc).__name__}).", retryable=True) from None
    if response.status_code in (404, 410):
        raise WebPushError(f"The subscription expired ({response.status_code}).", gone=True, status_code=response.status_code)
    if response.status_code >= 300:
        retryable = response.status_code == 429 or response.status_code >= 500
        raise WebPushError(f"The push service answered {response.status_code}.", retryable=retryable, status_code=response.status_code)
    return response.status_code

"""
Verifies ECDSA P-256 / SHA-256 signatures produced by the browser's Web
Crypto API (`crypto.subtle.sign({name: "ECDSA", hash: "SHA-256"}, ...)`).

Web Crypto emits the signature as a raw, fixed-length r||s concatenation
(IEEE P1363), while Python's `cryptography` library expects a DER-encoded
ASN.1 SEQUENCE of two INTEGERs for `verify()`. `_raw_to_der` bridges that.
"""
import base64

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import encode_dss_signature

P256_COORD_LEN = 32  # bytes - P-256 field element width


def _raw_to_der(raw_signature: bytes) -> bytes:
    if len(raw_signature) != 2 * P256_COORD_LEN:
        raise ValueError("Unexpected raw ECDSA signature length for P-256")
    r = int.from_bytes(raw_signature[:P256_COORD_LEN], "big")
    s = int.from_bytes(raw_signature[P256_COORD_LEN:], "big")
    return encode_dss_signature(r, s)


class SignatureVerificationError(Exception):
    pass


def verify_signature(public_key_b64: str, message: str, signature_b64: str) -> bool:
    try:
        spki_der = base64.b64decode(public_key_b64)
        public_key = serialization.load_der_public_key(spki_der)
        if not isinstance(public_key, ec.EllipticCurvePublicKey):
            return False
        raw_signature = base64.b64decode(signature_b64)
        der_signature = _raw_to_der(raw_signature)
        public_key.verify(der_signature, message.encode(), ec.ECDSA(hashes.SHA256()))
        return True
    except Exception:
        return False


def canonical_stock_message(
    device_id: str, node_id: str, item: str, status: str, note: str | None, custom_label: str | None = None
) -> str:
    return f"{device_id}|{node_id}|{item}|{status}|{note or ''}|{custom_label or ''}"

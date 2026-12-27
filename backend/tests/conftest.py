import base64
import uuid

import pytest
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.limiter import limiter
from app.db import Base, get_db
from app.main import app
from app.services.signing import canonical_stock_message


@pytest.fixture()
def db_session():
    engine = create_engine(
        "sqlite:///:memory:",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    Base.metadata.create_all(bind=engine)
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    limiter.reset()
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def register_and_login(client, email="user@example.com", password="password123"):
    client.post("/auth/register", json={"email": email, "password": password})
    resp = client.post(
        "/auth/login",
        data={"username": email, "password": password},
    )
    return resp.json()


def auth_headers(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


class SignedDevice:
    """Mimics the browser's Web Crypto ECDSA P-256 identity a real phone
    generates in lib/cryptoChain.ts, for exercising the signature-verification
    path in tests the same way a real device would."""

    def __init__(self, client, headers: dict):
        self.device_id = str(uuid.uuid4())
        self._private_key = ec.generate_private_key(ec.SECP256R1())
        public_key_der = self._private_key.public_key().public_bytes(
            encoding=serialization.Encoding.DER,
            format=serialization.PublicFormat.SubjectPublicKeyInfo,
        )
        self.public_key_b64 = base64.b64encode(public_key_der).decode()
        resp = client.post(
            "/devices/register-key",
            json={"device_id": self.device_id, "public_key": self.public_key_b64},
            headers=headers,
        )
        assert resp.status_code == 200, resp.text

    def sign_stock_report(
        self, node_id: str, item: str, status: str, note: str | None = None, custom_label: str | None = None
    ) -> dict:
        message = canonical_stock_message(self.device_id, node_id, item, status, note, custom_label)
        der_signature = self._private_key.sign(message.encode(), ec.ECDSA(hashes.SHA256()))
        r, s = decode_dss_signature(der_signature)
        raw_signature = r.to_bytes(32, "big") + s.to_bytes(32, "big")
        return {
            "status": status,
            "note": note,
            "custom_label": custom_label,
            "device_id": self.device_id,
            "signature": base64.b64encode(raw_signature).decode(),
        }

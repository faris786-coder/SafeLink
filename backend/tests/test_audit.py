from tests.conftest import SignedDevice
from tests.test_alerts import make_responder
from tests.test_stock import make_node


def test_verify_chain_intact_after_reports(client):
    clinic_headers, admin_headers = make_responder(client)
    node_id = make_node(client, admin_headers)
    device = SignedDevice(client, clinic_headers)

    client.put(
        f"/nodes/{node_id}/stock/O-",
        json=device.sign_stock_report(node_id, "O-", "AVAILABLE"),
        headers=clinic_headers,
    )
    client.put(
        f"/nodes/{node_id}/stock/OXYGEN",
        json=device.sign_stock_report(node_id, "OXYGEN", "LOW"),
        headers=clinic_headers,
    )

    resp = client.get("/audit/verify", headers=admin_headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["intact"] is True
    assert body["record_count"] == 2
    assert body["broken_at_seq"] is None

    log = client.get("/audit", headers=admin_headers)
    assert log.status_code == 200
    assert len(log.json()) == 2


def test_verify_chain_detects_tamper(client, db_session):
    clinic_headers, admin_headers = make_responder(client)
    node_id = make_node(client, admin_headers)
    device = SignedDevice(client, clinic_headers)
    client.put(
        f"/nodes/{node_id}/stock/O-",
        json=device.sign_stock_report(node_id, "O-", "AVAILABLE"),
        headers=clinic_headers,
    )

    # Directly corrupt stored content, simulating someone editing the DB by hand.
    from app.models.audit import AuditLogEntry

    entry = db_session.query(AuditLogEntry).first()
    entry.status = "DEPLETED"  # tamper with content without recomputing the hash
    db_session.commit()

    resp = client.get("/audit/verify", headers=admin_headers)
    body = resp.json()
    assert body["intact"] is False
    assert body["broken_at_seq"] == entry.seq


def test_non_admin_cannot_view_audit(client):
    clinic_headers, _ = make_responder(client)
    resp = client.get("/audit", headers=clinic_headers)
    assert resp.status_code == 403

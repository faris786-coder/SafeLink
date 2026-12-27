from app.core.config import get_settings
from app.core.sms_codec import encode_mesh_sms
from app.models.stock import StockItemType, StockStatus
from tests.test_alerts import make_responder
from tests.test_stock import make_node


def test_inbound_sms_updates_stock(client):
    _, admin_headers = make_responder(client)
    node_id = make_node(client, admin_headers, lat=31.5, lng=74.3)
    # make_node doesn't set contact_phone by default -> register one with a known number
    resp = client.post(
        "/nodes",
        json={"name": "SMS Node", "lat": 31.5, "lng": 74.3, "contact_phone": "+923001234567"},
        headers=admin_headers,
    )
    node_id = resp.json()["id"]

    sms_resp = client.post(
        "/sms/inbound",
        data={"From": "+923001234567", "Body": "SL|O-|DEPLETED"},
    )
    assert sms_resp.status_code == 200
    body = sms_resp.json()
    assert len(body) == 1
    assert body[0]["node_id"] == node_id
    assert body[0]["status"] == "DEPLETED"

    audit = client.get("/audit", headers=admin_headers).json()
    assert any(e["node_id"] == node_id and e["item"] == "O-" for e in audit)


def test_inbound_sms_v2_multi_item(client):
    _, admin_headers = make_responder(client)
    resp = client.post(
        "/nodes",
        json={"name": "SMS Node v2", "lat": 31.5, "lng": 74.3, "contact_phone": "+923005551111"},
        headers=admin_headers,
    )
    node_id = resp.json()["id"]

    payload = encode_mesh_sms(
        node_id, [(StockItemType.O_NEG, StockStatus.DEPLETED), (StockItemType.OXYGEN, StockStatus.LOW)]
    )
    assert len(payload) <= 140

    sms_resp = client.post("/sms/inbound", data={"From": "+923005551111", "Body": payload})
    assert sms_resp.status_code == 200
    body = sms_resp.json()
    assert len(body) == 2
    statuses = {row["item"]: row["status"] for row in body}
    assert statuses["O-"] == "DEPLETED"
    assert statuses["OXYGEN"] == "LOW"


def test_inbound_sms_v2_bad_checksum_rejected(client):
    _, admin_headers = make_responder(client)
    resp = client.post(
        "/nodes",
        json={"name": "SMS Node v2b", "lat": 31.5, "lng": 74.3, "contact_phone": "+923005552222"},
        headers=admin_headers,
    )
    node_id = resp.json()["id"]
    payload = encode_mesh_sms(node_id, [(StockItemType.O_NEG, StockStatus.DEPLETED)])
    tampered = payload.replace(":D", ":A", 1)  # flip status, checksum no longer matches

    sms_resp = client.post("/sms/inbound", data={"From": "+923005552222", "Body": tampered})
    assert sms_resp.status_code == 400


def test_inbound_sms_unknown_number_rejected(client):
    make_responder(client)
    resp = client.post("/sms/inbound", data={"From": "+10000000000", "Body": "SL|O-|DEPLETED"})
    assert resp.status_code == 404


def test_inbound_sms_bad_payload_rejected(client):
    _, admin_headers = make_responder(client)
    client.post(
        "/nodes",
        json={"name": "SMS Node 2", "lat": 31.5, "lng": 74.3, "contact_phone": "+923009999999"},
        headers=admin_headers,
    )
    resp = client.post("/sms/inbound", data={"From": "+923009999999", "Body": "not a real payload"})
    assert resp.status_code == 400


def test_inbound_sms_rejects_missing_or_wrong_webhook_secret(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "SMS_WEBHOOK_SECRET", "gateway-secret")
    _, admin_headers = make_responder(client)
    client.post(
        "/nodes",
        json={"name": "SMS Node Secret", "lat": 31.5, "lng": 74.3, "contact_phone": "+923008888888"},
        headers=admin_headers,
    )

    no_secret = client.post("/sms/inbound", data={"From": "+923008888888", "Body": "SL|O-|DEPLETED"})
    assert no_secret.status_code == 401

    wrong_secret = client.post(
        "/sms/inbound?secret=nope", data={"From": "+923008888888", "Body": "SL|O-|DEPLETED"}
    )
    assert wrong_secret.status_code == 401

    right_secret = client.post(
        "/sms/inbound?secret=gateway-secret", data={"From": "+923008888888", "Body": "SL|O-|DEPLETED"}
    )
    assert right_secret.status_code == 200

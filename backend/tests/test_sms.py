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
    assert body["node_id"] == node_id
    assert body["status"] == "DEPLETED"

    audit = client.get("/audit", headers=admin_headers).json()
    assert any(e["node_id"] == node_id and e["item"] == "O-" for e in audit)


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

from tests.conftest import SignedDevice, auth_headers, register_and_login
from tests.test_alerts import make_responder


def make_node(client, admin_headers, name="Shifa Hospital", lat=31.55, lng=74.35):
    resp = client.post(
        "/nodes",
        json={"name": name, "lat": lat, "lng": lng, "contact_phone": "+92-300-0000000"},
        headers=admin_headers,
    )
    assert resp.status_code == 201
    return resp.json()["id"]


def test_clinic_can_report_stock(client):
    clinic_headers, admin_headers = make_responder(client)
    node_id = make_node(client, admin_headers)
    device = SignedDevice(client, clinic_headers)

    resp = client.put(
        f"/nodes/{node_id}/stock/O-",
        json=device.sign_stock_report(node_id, "O-", "DEPLETED", note="Ran out this morning"),
        headers=clinic_headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "DEPLETED"
    assert body["node_id"] == node_id


def test_unsigned_report_is_rejected(client):
    clinic_headers, admin_headers = make_responder(client)
    node_id = make_node(client, admin_headers)
    device = SignedDevice(client, clinic_headers)

    signed = device.sign_stock_report(node_id, "O-", "DEPLETED")
    tampered = {**signed, "status": "HIGH"}  # flip status after signing, keep the old signature
    resp = client.put(f"/nodes/{node_id}/stock/O-", json=tampered, headers=clinic_headers)
    assert resp.status_code == 400


def test_unknown_device_is_rejected(client):
    clinic_headers, admin_headers = make_responder(client)
    node_id = make_node(client, admin_headers)

    resp = client.put(
        f"/nodes/{node_id}/stock/O-",
        json={"status": "HIGH", "device_id": "never-registered", "signature": "bogus"},
        headers=clinic_headers,
    )
    assert resp.status_code == 400


def test_viewer_cannot_report_stock(client):
    register_and_login(client, email="admin@example.com")
    viewer_tokens = register_and_login(client, email="viewer@example.com")
    admin_headers = auth_headers(
        client.post("/auth/login", data={"username": "admin@example.com", "password": "password123"}).json()[
            "access_token"
        ]
    )
    node_id = make_node(client, admin_headers)
    viewer_headers = auth_headers(viewer_tokens["access_token"])
    device = SignedDevice(client, viewer_headers)

    resp = client.put(
        f"/nodes/{node_id}/stock/O-",
        json=device.sign_stock_report(node_id, "O-", "HIGH"),
        headers=viewer_headers,
    )
    assert resp.status_code == 403


def test_match_sorts_by_distance_and_flags_stale(client):
    clinic_headers, admin_headers = make_responder(client)
    near_id = make_node(client, admin_headers, name="Near Hospital", lat=31.55, lng=74.35)
    far_id = make_node(client, admin_headers, name="Far Hospital", lat=24.86, lng=67.00)
    device = SignedDevice(client, clinic_headers)

    client.put(
        f"/nodes/{near_id}/stock/O-",
        json=device.sign_stock_report(near_id, "O-", "HIGH"),
        headers=clinic_headers,
    )
    client.put(
        f"/nodes/{far_id}/stock/O-",
        json=device.sign_stock_report(far_id, "O-", "LOW"),
        headers=clinic_headers,
    )

    resp = client.get("/stock/match", params={"item": "O-", "lat": 31.55, "lng": 74.35})
    assert resp.status_code == 200
    results = resp.json()
    assert len(results) == 2
    assert results[0]["node_id"] == near_id
    assert results[0]["distance_km"] < results[1]["distance_km"]
    assert all(r["is_stale"] is False for r in results)


def test_clinic_can_report_two_distinct_custom_items(client):
    clinic_headers, admin_headers = make_responder(client)
    node_id = make_node(client, admin_headers)
    device = SignedDevice(client, clinic_headers)

    resp = client.put(
        f"/nodes/{node_id}/stock/CUSTOM",
        json=device.sign_stock_report(node_id, "CUSTOM", "LOW", custom_label="Ventilators"),
        headers=clinic_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["custom_label"] == "Ventilators"

    resp = client.put(
        f"/nodes/{node_id}/stock/CUSTOM",
        json=device.sign_stock_report(node_id, "CUSTOM", "DEPLETED", custom_label="N95 Masks"),
        headers=clinic_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["custom_label"] == "N95 Masks"

    items = client.get(f"/nodes/{node_id}/stock").json()
    custom_items = {i["custom_label"]: i["status"] for i in items if i["item"] == "CUSTOM"}
    assert custom_items == {"Ventilators": "LOW", "N95 Masks": "DEPLETED"}


def test_custom_item_requires_a_label(client):
    clinic_headers, admin_headers = make_responder(client)
    node_id = make_node(client, admin_headers)
    device = SignedDevice(client, clinic_headers)

    resp = client.put(
        f"/nodes/{node_id}/stock/CUSTOM",
        json=device.sign_stock_report(node_id, "CUSTOM", "LOW"),
        headers=clinic_headers,
    )
    assert resp.status_code == 400

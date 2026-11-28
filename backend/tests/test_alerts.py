from tests.conftest import auth_headers, register_and_login


def make_responder(client):
    tokens = register_and_login(client, email="admin@example.com")  # first user -> admin
    admin_headers = auth_headers(tokens["access_token"])

    resp_tokens = register_and_login(client, email="responder@example.com")
    resp_user_id = client.get("/auth/me", headers=auth_headers(resp_tokens["access_token"])).json()["id"]
    client.patch(f"/users/{resp_user_id}/role", json={"role": "responder"}, headers=admin_headers)

    fresh = client.post(
        "/auth/login", data={"username": "responder@example.com", "password": "password123"}
    ).json()
    return auth_headers(fresh["access_token"]), admin_headers


def test_viewer_cannot_create_alert(client):
    tokens = register_and_login(client, email="admin@example.com")
    viewer_tokens = register_and_login(client, email="viewer@example.com")
    resp = client.post(
        "/alerts",
        json={"location": "Shifa Hospital", "resource": "Insulin", "status": "AVAILABLE"},
        headers=auth_headers(viewer_tokens["access_token"]),
    )
    assert resp.status_code == 403


def test_responder_can_create_and_search_alert(client):
    responder_headers, _ = make_responder(client)

    resp = client.post(
        "/alerts",
        json={"location": "Shifa Hospital, Kasur", "resource": "Insulin", "status": "DEPLETED"},
        headers=responder_headers,
    )
    assert resp.status_code == 201
    alert = resp.json()
    assert alert["status"] == "DEPLETED"

    search_resp = client.get("/alerts", params={"search": "Insulin"})
    assert search_resp.status_code == 200
    assert any(a["id"] == alert["id"] for a in search_resp.json())

    miss_resp = client.get("/alerts", params={"search": "Bandages"})
    assert all(a["id"] != alert["id"] for a in miss_resp.json())


def test_only_admin_can_delete_alert(client):
    responder_headers, admin_headers = make_responder(client)
    created = client.post(
        "/alerts",
        json={"location": "Model Town Clinic", "resource": "Clean Water", "status": "AVAILABLE"},
        headers=responder_headers,
    ).json()

    forbidden = client.delete(f"/alerts/{created['id']}", headers=responder_headers)
    assert forbidden.status_code == 403

    allowed = client.delete(f"/alerts/{created['id']}", headers=admin_headers)
    assert allowed.status_code == 204

    listing = client.get("/alerts").json()
    assert all(a["id"] != created["id"] for a in listing)

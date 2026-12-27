from tests.conftest import auth_headers, register_and_login


def test_register_first_user_becomes_admin(client):
    tokens = register_and_login(client)
    me = client.get("/auth/me", headers=auth_headers(tokens["access_token"]))
    assert me.status_code == 200
    assert me.json()["role"] == "admin"


def test_second_user_is_viewer_by_default(client):
    register_and_login(client, email="admin@example.com")
    tokens = register_and_login(client, email="second@example.com")
    me = client.get("/auth/me", headers=auth_headers(tokens["access_token"]))
    assert me.json()["role"] == "viewer"


def test_duplicate_email_rejected(client):
    client.post("/auth/register", json={"email": "dupe@example.com", "password": "password123"})
    resp = client.post("/auth/register", json={"email": "dupe@example.com", "password": "password123"})
    assert resp.status_code == 409


def test_login_wrong_password_rejected(client):
    client.post("/auth/register", json={"email": "a@example.com", "password": "password123"})
    resp = client.post("/auth/login", data={"username": "a@example.com", "password": "wrong"})
    assert resp.status_code == 401


def test_refresh_token_issues_new_access_token(client):
    tokens = register_and_login(client)
    resp = client.post("/auth/refresh", json={"refresh_token": tokens["refresh_token"]})
    assert resp.status_code == 200
    assert "access_token" in resp.json()


def test_verify_courier_promotes_viewer_with_correct_passphrase(client):
    register_and_login(client, email="admin@example.com")  # first user -> admin
    tokens = register_and_login(client, email="viewer@example.com")
    headers = auth_headers(tokens["access_token"])

    resp = client.post("/auth/verify-courier", json={"passphrase": "arjix"}, headers=headers)
    assert resp.status_code == 200
    assert resp.json()["role"] == "courier"


def test_verify_courier_rejects_wrong_passphrase(client):
    register_and_login(client, email="admin@example.com")
    tokens = register_and_login(client, email="viewer2@example.com")
    headers = auth_headers(tokens["access_token"])

    resp = client.post("/auth/verify-courier", json={"passphrase": "wrong"}, headers=headers)
    assert resp.status_code == 400
    me = client.get("/auth/me", headers=headers)
    assert me.json()["role"] == "viewer"


def test_update_profile(client):
    tokens = register_and_login(client)
    headers = auth_headers(tokens["access_token"])

    resp = client.patch(
        "/auth/me",
        json={"full_name": "Dr. Arjix", "organization": "Shifa Hospital", "badge_id": "B-42"},
        headers=headers,
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["full_name"] == "Dr. Arjix"
    assert body["organization"] == "Shifa Hospital"
    assert body["badge_id"] == "B-42"


def test_change_password_requires_correct_current_password(client):
    client.post("/auth/register", json={"email": "pw@example.com", "password": "password123"})
    tokens = client.post("/auth/login", data={"username": "pw@example.com", "password": "password123"}).json()
    headers = auth_headers(tokens["access_token"])

    resp = client.post(
        "/auth/change-password",
        json={"current_password": "wrong", "new_password": "newpassword456"},
        headers=headers,
    )
    assert resp.status_code == 400


def test_change_password_then_login_with_new_password(client):
    client.post("/auth/register", json={"email": "pw2@example.com", "password": "password123"})
    tokens = client.post("/auth/login", data={"username": "pw2@example.com", "password": "password123"}).json()
    headers = auth_headers(tokens["access_token"])

    resp = client.post(
        "/auth/change-password",
        json={"current_password": "password123", "new_password": "newpassword456"},
        headers=headers,
    )
    assert resp.status_code == 204

    old_login = client.post("/auth/login", data={"username": "pw2@example.com", "password": "password123"})
    assert old_login.status_code == 401

    new_login = client.post("/auth/login", data={"username": "pw2@example.com", "password": "newpassword456"})
    assert new_login.status_code == 200


def test_verify_admin_promotes_any_role_to_admin(client):
    register_and_login(client, email="admin@example.com")  # first user -> admin
    tokens = register_and_login(client, email="second@example.com")
    headers = auth_headers(tokens["access_token"])

    # Promote through courier first, to prove admin isn't viewer-restricted.
    client.post("/auth/verify-courier", json={"passphrase": "arjix"}, headers=headers)
    resp = client.post("/auth/verify-admin", json={"passphrase": "ARJIX"}, headers=headers)
    assert resp.status_code == 200
    assert resp.json()["role"] == "admin"


def test_verify_admin_rejects_wrong_passphrase(client):
    register_and_login(client, email="admin@example.com")  # first user -> admin
    tokens = register_and_login(client, email="viewer2@example.com")
    headers = auth_headers(tokens["access_token"])
    resp = client.post("/auth/verify-admin", json={"passphrase": "wrong"}, headers=headers)
    assert resp.status_code == 400
    me = client.get("/auth/me", headers=headers)
    assert me.json()["role"] == "viewer"


def test_verify_clinic_passphrase_does_not_also_grant_courier(client):
    register_and_login(client, email="admin@example.com")
    tokens = register_and_login(client, email="viewer3@example.com")
    headers = auth_headers(tokens["access_token"])

    # The courier passphrase must not work against the clinic endpoint.
    resp = client.post("/auth/verify-clinic", json={"passphrase": "arjix"}, headers=headers)
    assert resp.status_code == 400

    resp = client.post("/auth/verify-clinic", json={"passphrase": "arjix-clinic"}, headers=headers)
    assert resp.status_code == 200
    assert resp.json()["role"] == "clinic"

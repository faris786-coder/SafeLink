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

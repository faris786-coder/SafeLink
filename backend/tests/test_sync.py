"""
The core regression test for the bug being fixed: the legacy app's "sync" endpoint
overwrote the whole database file, so two devices syncing in different orders could
silently lose data. These tests simulate two independent devices each making their
own offline edits, then merging through /sync/import, and assert no data is lost and
the newer edit always wins per-alert.
"""
import uuid
from datetime import datetime, timedelta, timezone

from tests.conftest import auth_headers, register_and_login


def iso(dt):
    return dt.isoformat()


def alert_payload(alert_id, updated_at, **overrides):
    base = {
        "id": alert_id,
        "location": "Shifa Hospital, Kasur",
        "resource": "Insulin",
        "status": "AVAILABLE",
        "description": None,
        "lat": None,
        "lng": None,
        "created_by": None,
        "origin_device_id": "device-a",
        "is_deleted": False,
        "created_at": iso(updated_at),
        "updated_at": iso(updated_at),
    }
    base.update(overrides)
    return base


def test_two_devices_merge_without_losing_either_alert(client):
    headers = auth_headers(register_and_login(client)["access_token"])
    now = datetime.now(timezone.utc)
    alert_a = alert_payload(str(uuid.uuid4()), now, origin_device_id="device-a")
    alert_b = alert_payload(str(uuid.uuid4()), now, origin_device_id="device-b", location="Model Town Clinic")

    resp_a = client.post("/sync/import", json={"device_id": "device-a", "alerts": [alert_a]}, headers=headers)
    assert resp_a.status_code == 200
    assert resp_a.json()["created"] == 1

    resp_b = client.post("/sync/import", json={"device_id": "device-b", "alerts": [alert_b]}, headers=headers)
    assert resp_b.status_code == 200
    assert resp_b.json()["created"] == 1

    export = client.get("/sync/export", headers=headers).json()
    ids = {a["id"] for a in export["alerts"]}
    assert alert_a["id"] in ids and alert_b["id"] in ids


def test_newer_update_wins_and_stale_update_is_ignored(client):
    headers = auth_headers(register_and_login(client)["access_token"])
    alert_id = str(uuid.uuid4())
    t0 = datetime.now(timezone.utc)
    original = alert_payload(alert_id, t0, status="AVAILABLE")
    client.post("/sync/import", json={"device_id": "device-a", "alerts": [original]}, headers=headers)

    stale_update = alert_payload(alert_id, t0 - timedelta(minutes=5), status="DEPLETED")
    resp_stale = client.post("/sync/import", json={"device_id": "device-b", "alerts": [stale_update]}, headers=headers)
    assert resp_stale.json()["ignored_stale"] == 1

    export_after_stale = client.get("/sync/export", headers=headers).json()
    current = next(a for a in export_after_stale["alerts"] if a["id"] == alert_id)
    assert current["status"] == "AVAILABLE"  # stale write did NOT clobber newer data

    newer_update = alert_payload(alert_id, t0 + timedelta(minutes=5), status="DEPLETED")
    resp_newer = client.post("/sync/import", json={"device_id": "device-b", "alerts": [newer_update]}, headers=headers)
    assert resp_newer.json()["updated"] == 1

    export_after_newer = client.get("/sync/export", headers=headers).json()
    current = next(a for a in export_after_newer["alerts"] if a["id"] == alert_id)
    assert current["status"] == "DEPLETED"


def test_offline_delete_propagates_as_tombstone_on_merge(client):
    headers = auth_headers(register_and_login(client)["access_token"])
    alert_id = str(uuid.uuid4())
    t0 = datetime.now(timezone.utc)
    client.post(
        "/sync/import", json={"device_id": "device-a", "alerts": [alert_payload(alert_id, t0)]}, headers=headers
    )

    delete_update = alert_payload(alert_id, t0 + timedelta(minutes=1), is_deleted=True)
    resp = client.post("/sync/import", json={"device_id": "device-b", "alerts": [delete_update]}, headers=headers)
    assert resp.json()["updated"] == 1

    listing = client.get("/alerts").json()
    assert all(a["id"] != alert_id for a in listing)  # deleted alerts don't show in the live feed

    export = client.get("/sync/export", headers=headers).json()
    exported_ids = {a["id"]: a for a in export["alerts"]}
    assert exported_ids[alert_id]["is_deleted"] is True  # but the tombstone itself still syncs


def test_sync_import_requires_authentication(client):
    resp = client.post("/sync/import", json={"device_id": "device-a", "alerts": []})
    assert resp.status_code == 401


def test_sync_export_requires_authentication(client):
    resp = client.get("/sync/export")
    assert resp.status_code == 401

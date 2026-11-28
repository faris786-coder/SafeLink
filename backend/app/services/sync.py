"""
Merge-based sync replacing the legacy app's "upload a whole .db file and overwrite"
behaviour. Each alert carries a client-generatable UUID + updated_at, so two devices
that both went offline and made changes can reconcile without either side losing data:
the newer updated_at always wins per-alert, and deletes are tombstones (is_deleted=True)
rather than row removal, so a delete made offline also propagates correctly on merge.
"""

from sqlalchemy.orm import Session

from app.models.alert import Alert
from app.schemas.alert import AlertRead


def merge_alerts(db: Session, incoming: list[AlertRead]) -> tuple[int, int, int, list[Alert]]:
    created = 0
    updated = 0
    ignored_stale = 0
    touched: list[Alert] = []

    for item in incoming:
        existing = db.get(Alert, item.id)

        if existing is None:
            new_alert = Alert(
                id=item.id,
                location=item.location,
                resource=item.resource,
                status=item.status,
                description=item.description,
                lat=item.lat,
                lng=item.lng,
                created_by=item.created_by,
                origin_device_id=item.origin_device_id,
                is_deleted=item.is_deleted,
                created_at=item.created_at,
                updated_at=item.updated_at,
            )
            db.add(new_alert)
            created += 1
            touched.append(new_alert)
            continue

        if item.updated_at > existing.updated_at:
            existing.location = item.location
            existing.resource = item.resource
            existing.status = item.status
            existing.description = item.description
            existing.lat = item.lat
            existing.lng = item.lng
            existing.is_deleted = item.is_deleted
            existing.origin_device_id = item.origin_device_id
            existing.updated_at = item.updated_at
            updated += 1
            touched.append(existing)
        else:
            ignored_stale += 1

    db.commit()
    for alert in touched:
        db.refresh(alert)

    return created, updated, ignored_stale, touched

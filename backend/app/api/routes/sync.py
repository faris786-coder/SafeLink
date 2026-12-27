from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_courier
from app.core.ws_manager import manager
from app.db import get_db
from app.models.alert import Alert
from app.models.user import User
from app.schemas.alert import AlertRead
from app.schemas.sync import SyncExportResponse, SyncImportRequest, SyncImportResponse
from app.services.sync import merge_alerts

router = APIRouter(prefix="/sync", tags=["sync"])


@router.get("/export", response_model=SyncExportResponse)
def export_changeset(
    since: datetime | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_courier),
):
    stmt = select(Alert)
    if since:
        stmt = stmt.where(Alert.updated_at > since)
    stmt = stmt.order_by(Alert.updated_at.asc())
    alerts = db.scalars(stmt).all()
    return SyncExportResponse(server_time=datetime.now(timezone.utc), alerts=alerts)


@router.post("/import", response_model=SyncImportResponse)
async def import_changeset(
    payload: SyncImportRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_courier),
):
    created, updated, ignored_stale, touched = merge_alerts(db, payload.alerts)

    for alert in touched:
        await manager.broadcast(
            {
                "type": "alert.deleted" if alert.is_deleted else "alert.synced",
                "alert": AlertRead.model_validate(alert).model_dump(mode="json"),
            }
        )

    return SyncImportResponse(
        created=created,
        updated=updated,
        ignored_stale=ignored_stale,
        merged_alerts=touched,
    )

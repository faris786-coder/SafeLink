from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_admin, require_clinic
from app.core.ws_manager import manager
from app.db import get_db
from app.models.alert import Alert, AlertStatus
from app.models.user import User, UserRole
from app.schemas.alert import AlertCreate, AlertRead, AlertUpdate

router = APIRouter(prefix="/alerts", tags=["alerts"])


@router.get("", response_model=list[AlertRead])
def list_alerts(
    search: str | None = Query(default=None),
    status_filter: AlertStatus | None = Query(default=None, alias="status"),
    limit: int = Query(default=200, le=500, gt=0),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    stmt = select(Alert).where(Alert.is_deleted.is_(False))
    if search:
        like = f"%{search}%"
        stmt = stmt.where(or_(Alert.location.ilike(like), Alert.resource.ilike(like)))
    if status_filter:
        stmt = stmt.where(Alert.status == status_filter)
    stmt = stmt.order_by(Alert.created_at.desc()).limit(limit).offset(offset)
    return db.scalars(stmt).all()


@router.post("", response_model=AlertRead, status_code=status.HTTP_201_CREATED)
async def create_alert(
    payload: AlertCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_clinic),
):
    alert = Alert(
        **({"id": payload.id} if payload.id else {}),
        location=payload.location,
        resource=payload.resource,
        status=payload.status,
        description=payload.description,
        lat=payload.lat,
        lng=payload.lng,
        created_by=current_user.id,
        origin_device_id=payload.origin_device_id,
    )
    db.add(alert)
    db.commit()
    db.refresh(alert)

    await manager.broadcast({"type": "alert.created", "alert": AlertRead.model_validate(alert).model_dump(mode="json")})
    return alert


@router.get("/{alert_id}", response_model=AlertRead)
def get_alert(alert_id: str, db: Session = Depends(get_db)):
    alert = db.get(Alert, alert_id)
    if alert is None or alert.is_deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")
    return alert


@router.patch("/{alert_id}", response_model=AlertRead)
async def update_alert(
    alert_id: str,
    payload: AlertUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_clinic),
):
    alert = db.get(Alert, alert_id)
    if alert is None or alert.is_deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")

    if current_user.role != UserRole.ADMIN and alert.created_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="You can only edit your own alerts"
        )

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(alert, field, value)

    db.commit()
    db.refresh(alert)
    await manager.broadcast({"type": "alert.updated", "alert": AlertRead.model_validate(alert).model_dump(mode="json")})
    return alert


@router.delete("/{alert_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_alert(
    alert_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    alert = db.get(Alert, alert_id)
    if alert is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Alert not found")

    # Tombstone, not a hard delete — so the deletion itself propagates through sync merges.
    alert.is_deleted = True
    db.commit()
    await manager.broadcast({"type": "alert.deleted", "alert_id": alert_id})

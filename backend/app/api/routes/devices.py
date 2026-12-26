from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.db import get_db
from app.models.device_key import DeviceKey
from app.models.user import User
from app.schemas.device import DeviceKeyRead, DeviceKeyRegister

router = APIRouter(tags=["devices"])


@router.post("/devices/register-key", response_model=DeviceKeyRead)
def register_device_key(
    payload: DeviceKeyRegister,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    existing = db.scalar(select(DeviceKey).where(DeviceKey.device_id == payload.device_id))
    if existing is not None:
        if existing.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This device is already registered to a different account",
            )
        existing.public_key = payload.public_key
        db.commit()
        db.refresh(existing)
        return existing

    row = DeviceKey(device_id=payload.device_id, user_id=current_user.id, public_key=payload.public_key)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row

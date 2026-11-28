from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.alert import AlertStatus


class AlertBase(BaseModel):
    location: str = Field(min_length=1, max_length=255)
    resource: str = Field(min_length=1, max_length=255)
    status: AlertStatus = AlertStatus.AVAILABLE
    description: str | None = Field(default=None, max_length=2000)
    lat: float | None = None
    lng: float | None = None


class AlertCreate(AlertBase):
    id: str | None = None  # allow client-generated UUID so offline-created alerts merge cleanly
    origin_device_id: str = "web"


class AlertUpdate(BaseModel):
    location: str | None = Field(default=None, min_length=1, max_length=255)
    resource: str | None = Field(default=None, min_length=1, max_length=255)
    status: AlertStatus | None = None
    description: str | None = Field(default=None, max_length=2000)
    lat: float | None = None
    lng: float | None = None


class AlertRead(AlertBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    created_by: str | None
    origin_device_id: str
    is_deleted: bool
    created_at: datetime
    updated_at: datetime

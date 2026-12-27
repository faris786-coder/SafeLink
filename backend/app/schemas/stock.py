from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.stock import StockItemType, StockStatus


class StockUpdate(BaseModel):
    status: StockStatus
    note: str | None = Field(default=None, max_length=500)
    custom_label: str | None = Field(default=None, max_length=100)
    device_id: str = Field(max_length=64)
    # base64 ECDSA P-256 signature over the canonical stock message - a real
    # one is always 88 chars; capped generously above that to reject
    # obviously-bogus oversized input before it reaches signature.verify().
    signature: str = Field(max_length=256)


class StockItemRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    node_id: str
    item: StockItemType
    custom_label: str | None
    status: StockStatus
    note: str | None
    reported_by: str | None
    updated_at: datetime


class MatchResult(BaseModel):
    node_id: str
    node_name: str
    item: StockItemType
    custom_label: str | None = None
    status: StockStatus
    updated_at: datetime
    is_stale: bool
    distance_km: float | None
    contact_phone: str | None

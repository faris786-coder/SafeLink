from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.models.stock import StockItemType, StockStatus


class StockUpdate(BaseModel):
    status: StockStatus
    note: str | None = Field(default=None, max_length=500)
    custom_label: str | None = Field(default=None, max_length=100)
    device_id: str
    signature: str  # base64 ECDSA signature over the canonical stock message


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

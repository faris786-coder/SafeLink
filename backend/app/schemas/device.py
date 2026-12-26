from datetime import datetime

from pydantic import BaseModel, ConfigDict


class DeviceKeyRegister(BaseModel):
    device_id: str
    public_key: str  # base64 SPKI DER


class DeviceKeyRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    device_id: str
    created_at: datetime

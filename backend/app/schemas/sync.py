from datetime import datetime

from pydantic import BaseModel

from app.schemas.alert import AlertRead


class SyncExportResponse(BaseModel):
    server_time: datetime
    alerts: list[AlertRead]


class SyncImportRequest(BaseModel):
    device_id: str
    alerts: list[AlertRead]


class SyncImportResponse(BaseModel):
    created: int
    updated: int
    ignored_stale: int
    merged_alerts: list[AlertRead]

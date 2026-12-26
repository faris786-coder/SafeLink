from datetime import datetime

from pydantic import BaseModel, ConfigDict


class AuditEntryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    seq: int
    id: str
    node_id: str
    item: str
    status: str
    actor_id: str | None
    device_id: str | None
    timestamp: datetime
    prev_hash: str
    hash: str


class VerifyChainResponse(BaseModel):
    intact: bool
    record_count: int
    broken_at_seq: int | None

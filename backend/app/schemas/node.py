from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class NodeBase(BaseModel):
    name: str = Field(min_length=1, max_length=255)
    lat: float
    lng: float
    contact_phone: str | None = Field(default=None, max_length=32)


class NodeCreate(NodeBase):
    id: str | None = None  # allow a node to register with its own self-generated id


class NodeRead(NodeBase):
    model_config = ConfigDict(from_attributes=True)

    id: str
    public_key: str | None
    created_at: datetime

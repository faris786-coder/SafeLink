import uuid
from datetime import datetime, timezone

from sqlalchemy import ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.types import UTCDateTime
from app.db import Base


class DeviceKey(Base):
    """
    Binds a phone's locally-generated ECDSA P-256 public key (Web Crypto,
    never leaves the device as a private key) to the user account that
    registered it. Every stock report from that device must carry a
    signature verifiable against this key, or the backend rejects it as
    unsigned/tampered - this is what stands in for per-node signing in an
    architecture where every phone talks to one shared backend rather than
    each hospital running its own node server.
    """

    __tablename__ = "device_keys"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    device_id: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    user_id: Mapped[str] = mapped_column(String(36), ForeignKey("users.id"), nullable=False)
    public_key: Mapped[str] = mapped_column(Text, nullable=False)  # base64 SPKI DER

    created_at: Mapped[datetime] = mapped_column(
        UTCDateTime, default=lambda: datetime.now(timezone.utc)
    )

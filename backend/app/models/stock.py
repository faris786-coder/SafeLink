import enum
import uuid
from datetime import datetime, timezone

from sqlalchemy import Enum, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.types import UTCDateTime
from app.db import Base


class StockItemType(str, enum.Enum):
    O_NEG = "O-"
    O_POS = "O+"
    A_NEG = "A-"
    A_POS = "A+"
    B_NEG = "B-"
    B_POS = "B+"
    AB_NEG = "AB-"
    AB_POS = "AB+"
    OXYGEN = "OXYGEN"
    BEDS = "BEDS"
    # A node-defined supply not in the fixed list above (e.g. "Ventilators",
    # "N95 Masks") - the actual name lives in StockItem.custom_label, since
    # this enum member is shared by every custom item a node reports.
    CUSTOM = "CUSTOM"


class StockStatus(str, enum.Enum):
    HIGH = "HIGH"
    MEDIUM = "MEDIUM"
    LOW = "LOW"
    DEPLETED = "DEPLETED"


class StockItem(Base):
    """
    Latest-known status of one trackable item (a blood type, oxygen, or bed
    capacity) at one node - one row per (node_id, item), upserted on report.
    This is deliberately separate from the free-text Alert model: the
    blood/oxygen matcher needs a fixed, queryable set of items, not prose.
    """

    __tablename__ = "stock_items"
    __table_args__ = (
        UniqueConstraint("node_id", "item", "custom_label", name="uq_stock_node_item_label"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    node_id: Mapped[str] = mapped_column(String(36), ForeignKey("nodes.id"), nullable=False)
    item: Mapped[StockItemType] = mapped_column(
        Enum(StockItemType, native_enum=False, length=10), nullable=False
    )
    # Only set (and only meaningful) when item == CUSTOM; null for the 10
    # fixed types. Part of the unique constraint so one node can report many
    # distinctly-named custom items instead of just one.
    custom_label: Mapped[str | None] = mapped_column(String(100), nullable=True)
    status: Mapped[StockStatus] = mapped_column(
        Enum(StockStatus, native_enum=False, length=20), default=StockStatus.HIGH, nullable=False
    )
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    reported_by: Mapped[str | None] = mapped_column(String(36), ForeignKey("users.id"), nullable=True)

    updated_at: Mapped[datetime] = mapped_column(
        UTCDateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

import hashlib
import hmac
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.audit import AuditLogEntry

GENESIS_HASH = "0" * 64


def _compute_hash(prev_hash: str, node_id: str, item: str, status: str, timestamp: datetime) -> str:
    payload = f"{prev_hash}|{node_id}|{item}|{status}|{timestamp.isoformat()}"
    return hashlib.sha256(payload.encode()).hexdigest()


def _sign(digest: str) -> str:
    secret = get_settings().SECRET_KEY.encode()
    return hmac.new(secret, digest.encode(), hashlib.sha256).hexdigest()


def append_entry(
    db: Session, node_id: str, item: str, status: str, actor_id: str | None, device_id: str | None = None
) -> AuditLogEntry:
    last = db.scalar(select(AuditLogEntry).order_by(AuditLogEntry.seq.desc()).limit(1))
    prev_hash = last.hash if last else GENESIS_HASH
    timestamp = datetime.now(timezone.utc)
    digest = _compute_hash(prev_hash, node_id, item, status, timestamp)

    entry = AuditLogEntry(
        node_id=node_id,
        item=item,
        status=status,
        actor_id=actor_id,
        device_id=device_id,
        timestamp=timestamp,
        prev_hash=prev_hash,
        hash=digest,
        signature=_sign(digest),
    )
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def verify_chain(db: Session) -> tuple[bool, int, int | None]:
    """Returns (intact, record_count, seq_of_first_break)."""
    entries = db.scalars(select(AuditLogEntry).order_by(AuditLogEntry.seq.asc())).all()
    expected_prev = GENESIS_HASH
    for entry in entries:
        recomputed = _compute_hash(expected_prev, entry.node_id, entry.item, entry.status, entry.timestamp)
        if entry.prev_hash != expected_prev or entry.hash != recomputed or entry.signature != _sign(entry.hash):
            return False, len(entries), entry.seq
        expected_prev = entry.hash
    return True, len(entries), None

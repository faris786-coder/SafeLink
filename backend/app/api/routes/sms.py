import secrets

from fastapi import APIRouter, Depends, Form, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.core.config import get_settings
from app.core.limiter import limiter
from app.core.sms_codec import SmsDecodeError, decode_mesh_sms, decode_report
from app.core.ws_manager import manager
from app.db import get_db
from app.models.node import Node
from app.models.stock import StockItem, StockItemType
from app.schemas.stock import StockItemRead
from app.services.audit import append_entry

router = APIRouter(prefix="/sms", tags=["sms"])


def _apply_sms_reports(db: Session, node: Node, items: list) -> list[StockItemRead]:
    """Synchronous DB work, run via run_in_threadpool - see same rationale in
    routes/stock.py's _write_stock_report."""
    updated = []
    for item, report_status in items:
        if item == StockItemType.CUSTOM:
            # SMS's 140-char format has no room to carry a custom item's
            # name - custom items can only be reported from the app itself.
            continue

        def _upsert() -> StockItem:
            row = db.scalar(
                select(StockItem).where(
                    StockItem.node_id == node.id, StockItem.item == item, StockItem.custom_label.is_(None)
                )
            )
            if row is None:
                row = StockItem(node_id=node.id, item=item)
                db.add(row)
            row.status = report_status
            row.reported_by = None
            db.commit()
            db.refresh(row)
            return row

        try:
            row = _upsert()
        except IntegrityError:
            db.rollback()
            row = _upsert()

        append_entry(db, node_id=node.id, item=item.value, status=report_status.value, actor_id=None)
        updated.append(StockItemRead.model_validate(row))
    return updated


@router.post("/inbound", response_model=list[StockItemRead])
@limiter.limit("20/minute")
async def inbound_sms(
    request: Request,
    From: str = Form(...),
    Body: str = Form(...),
    secret: str | None = Query(default=None),
    db: Session = Depends(get_db),
):
    """
    Generic SMS-gateway webhook (Twilio's inbound-message shape: From/Body
    form fields - most providers can be mapped to this with their own
    forwarding config). The sending number must match a registered node's
    contact_phone - but a phone number alone is public/guessable, so when
    SMS_WEBHOOK_SECRET is configured, the gateway's forwarding URL must also
    include it (e.g. ".../sms/inbound?secret=..."), same pattern most SMS
    providers already support for custom forwarding. Empty by default so this
    doesn't lock out a deployment that hasn't configured a real gateway yet.
    Accepts the current MESH| v2 format (multiple items, timestamp, integrity
    checksum) and falls back to the legacy single-item SL| format for older
    senders.
    """
    settings = get_settings()
    if settings.SMS_WEBHOOK_SECRET and not (secret and secrets.compare_digest(secret, settings.SMS_WEBHOOK_SECRET)):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing or incorrect webhook secret")

    node = db.scalar(select(Node).where(Node.contact_phone == From))
    if node is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="No node registered with this phone number"
        )

    try:
        items, _timestamp, integrity_ok = decode_mesh_sms(Body, node.id)
        if not integrity_ok:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="SMS payload failed its integrity checksum - likely corrupted or edited in transit",
            )
    except SmsDecodeError:
        try:
            item, report_status = decode_report(Body)
            items = [(item, report_status)]
        except SmsDecodeError as e:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    updated_rows = await run_in_threadpool(_apply_sms_reports, db, node, items)
    for stock_read in updated_rows:
        await manager.broadcast({"type": "stock.updated", "stock": stock_read.model_dump(mode="json")})
    return updated_rows

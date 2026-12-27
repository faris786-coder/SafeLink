from fastapi import APIRouter, Depends, Form, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.sms_codec import SmsDecodeError, decode_mesh_sms, decode_report
from app.core.ws_manager import manager
from app.db import get_db
from app.models.node import Node
from app.models.stock import StockItem, StockItemType
from app.schemas.stock import StockItemRead
from app.services.audit import append_entry

router = APIRouter(prefix="/sms", tags=["sms"])


@router.post("/inbound", response_model=list[StockItemRead])
async def inbound_sms(
    From: str = Form(...),
    Body: str = Form(...),
    db: Session = Depends(get_db),
):
    """
    Generic SMS-gateway webhook (Twilio's inbound-message shape: From/Body
    form fields - most providers can be mapped to this with their own
    forwarding config). The sending number must match a registered node's
    contact_phone; that's the report's authorization, since there's no app
    login over plain SMS. Accepts the current MESH| v2 format (multiple
    items, timestamp, integrity checksum) and falls back to the legacy
    single-item SL| format for older senders.
    """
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

    updated_rows = []
    for item, report_status in items:
        if item == StockItemType.CUSTOM:
            # SMS's 140-char format has no room to carry a custom item's
            # name - custom items can only be reported from the app itself.
            continue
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
        updated_rows.append(row)

        append_entry(db, node_id=node.id, item=item.value, status=report_status.value, actor_id=None)
        await manager.broadcast(
            {"type": "stock.updated", "stock": StockItemRead.model_validate(row).model_dump(mode="json")}
        )

    return updated_rows

from fastapi import APIRouter, Depends, Form, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.sms_codec import SmsDecodeError, decode_report
from app.core.ws_manager import manager
from app.db import get_db
from app.models.node import Node
from app.models.stock import StockItem
from app.schemas.stock import StockItemRead
from app.services.audit import append_entry

router = APIRouter(prefix="/sms", tags=["sms"])


@router.post("/inbound", response_model=StockItemRead)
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
    login over plain SMS.
    """
    node = db.scalar(select(Node).where(Node.contact_phone == From))
    if node is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="No node registered with this phone number"
        )

    try:
        item, report_status = decode_report(Body)
    except SmsDecodeError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))

    row = db.scalar(select(StockItem).where(StockItem.node_id == node.id, StockItem.item == item))
    if row is None:
        row = StockItem(node_id=node.id, item=item)
        db.add(row)
    row.status = report_status
    row.reported_by = None
    db.commit()
    db.refresh(row)

    append_entry(db, node_id=node.id, item=item.value, status=report_status.value, actor_id=None)

    await manager.broadcast(
        {"type": "stock.updated", "stock": StockItemRead.model_validate(row).model_dump(mode="json")}
    )
    return row

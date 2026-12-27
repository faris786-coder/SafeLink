from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.api.deps import require_clinic
from app.core.geo import haversine_km
from app.core.ws_manager import manager
from app.db import get_db
from app.models.device_key import DeviceKey
from app.models.node import Node
from app.models.stock import StockItem, StockItemType
from app.models.user import User
from app.schemas.stock import MatchResult, StockItemRead, StockUpdate
from app.services.audit import append_entry
from app.services.signing import canonical_stock_message, verify_signature

router = APIRouter(tags=["stock"])

STALE_AFTER = timedelta(hours=2)


def _write_stock_report(
    db: Session, node_id: str, item: StockItemType, payload: StockUpdate, current_user: User
) -> StockItemRead:
    """Every DB call here is synchronous SQLAlchemy - run via run_in_threadpool
    from the async route so a slow commit doesn't stall the event loop (and
    with it every open websocket connection and every other in-flight
    request)."""
    node = db.get(Node, node_id)
    if node is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Node not found")

    custom_label = payload.custom_label.strip() if item == StockItemType.CUSTOM and payload.custom_label else None
    if item == StockItemType.CUSTOM and not custom_label:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="custom_label is required for a CUSTOM item")

    device_key = db.scalar(select(DeviceKey).where(DeviceKey.device_id == payload.device_id))
    if device_key is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unknown device - register its key via /devices/register-key before reporting stock",
        )
    message = canonical_stock_message(
        payload.device_id, node_id, item.value, payload.status.value, payload.note, custom_label
    )
    if not verify_signature(device_key.public_key, message, payload.signature):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Signature verification failed - payload rejected as unsigned or tampered",
        )

    def _upsert() -> StockItem:
        row = db.scalar(
            select(StockItem).where(
                StockItem.node_id == node_id, StockItem.item == item, StockItem.custom_label == custom_label
            )
        )
        if row is None:
            row = StockItem(node_id=node_id, item=item, custom_label=custom_label)
            db.add(row)
        row.status = payload.status
        row.note = payload.note
        row.reported_by = current_user.id
        db.commit()
        db.refresh(row)
        return row

    try:
        row = _upsert()
    except IntegrityError:
        # Two concurrent first-ever reports for the same (node_id, item,
        # custom_label) can both see no existing row and both try to insert -
        # the loser hits the unique constraint. Retry as an update instead of
        # 500ing: the row now exists because the other request just created it.
        db.rollback()
        row = _upsert()

    append_entry(
        db,
        node_id=node_id,
        item=item.value,
        status=payload.status.value,
        actor_id=current_user.id,
        device_id=payload.device_id,
    )
    return StockItemRead.model_validate(row)


@router.put("/nodes/{node_id}/stock/{item}", response_model=StockItemRead)
async def report_stock(
    node_id: str,
    item: StockItemType,
    payload: StockUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_clinic),
):
    stock_read = await run_in_threadpool(_write_stock_report, db, node_id, item, payload, current_user)
    await manager.broadcast({"type": "stock.updated", "stock": stock_read.model_dump(mode="json")})
    return stock_read


@router.get("/nodes/{node_id}/stock", response_model=list[StockItemRead])
def list_node_stock(node_id: str, db: Session = Depends(get_db)):
    return db.scalars(select(StockItem).where(StockItem.node_id == node_id)).all()


@router.get("/stock/match", response_model=list[MatchResult])
def match_stock(
    item: StockItemType = Query(...),
    lat: float | None = Query(default=None),
    lng: float | None = Query(default=None),
    db: Session = Depends(get_db),
):
    rows = db.scalars(select(StockItem).where(StockItem.item == item)).all()
    now = datetime.now(timezone.utc)
    results = []
    for row in rows:
        node = db.get(Node, row.node_id)
        if node is None:
            continue
        distance_km = (
            round(haversine_km(lat, lng, node.lat, node.lng), 1) if lat is not None and lng is not None else None
        )
        results.append(
            MatchResult(
                node_id=node.id,
                node_name=node.name,
                item=row.item,
                custom_label=row.custom_label,
                status=row.status,
                updated_at=row.updated_at,
                is_stale=(now - row.updated_at) > STALE_AFTER,
                distance_km=distance_km,
                contact_phone=node.contact_phone,
            )
        )
    results.sort(key=lambda r: (r.distance_km if r.distance_km is not None else float("inf")))
    return results

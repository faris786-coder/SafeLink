from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.db import get_db
from app.models.node import Node
from app.models.user import User
from app.schemas.node import NodeCreate, NodeRead

router = APIRouter(prefix="/nodes", tags=["nodes"])


@router.get("", response_model=list[NodeRead])
def list_nodes(db: Session = Depends(get_db)):
    return db.scalars(select(Node).order_by(Node.name.asc())).all()


@router.post("", response_model=NodeRead, status_code=status.HTTP_201_CREATED)
def create_node(
    payload: NodeCreate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    node = Node(
        **({"id": payload.id} if payload.id else {}),
        name=payload.name,
        lat=payload.lat,
        lng=payload.lng,
        contact_phone=payload.contact_phone,
    )
    db.add(node)
    db.commit()
    db.refresh(node)
    return node


@router.get("/{node_id}", response_model=NodeRead)
def get_node(node_id: str, db: Session = Depends(get_db)):
    node = db.get(Node, node_id)
    if node is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Node not found")
    return node

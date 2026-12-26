from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import require_admin
from app.db import get_db
from app.models.audit import AuditLogEntry
from app.models.user import User
from app.schemas.audit import AuditEntryRead, VerifyChainResponse
from app.services.audit import verify_chain

router = APIRouter(prefix="/audit", tags=["audit"])


@router.get("", response_model=list[AuditEntryRead])
def list_audit_log(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    return db.scalars(select(AuditLogEntry).order_by(AuditLogEntry.seq.desc()).limit(500)).all()


@router.get("/verify", response_model=VerifyChainResponse)
def verify_audit_chain(
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    intact, count, broken_at = verify_chain(db)
    return VerifyChainResponse(intact=intact, record_count=count, broken_at_seq=broken_at)

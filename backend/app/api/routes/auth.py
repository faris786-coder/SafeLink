import secrets

import jwt
from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.limiter import limiter
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.db import get_db
from app.models.user import User, UserRole
from app.schemas.user import (
    ChangePasswordRequest,
    ProfileUpdate,
    RefreshRequest,
    Token,
    UserCreate,
    UserRead,
    VerifyRequest,
)

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/register", response_model=UserRead, status_code=status.HTTP_201_CREATED)
@limiter.limit("10/minute")
def register(request: Request, payload: UserCreate, db: Session = Depends(get_db)):
    existing = db.scalar(select(User).where(User.email == payload.email))
    if existing:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email already registered")

    # Bootstrap: the very first account on a fresh instance becomes admin so
    # there's always at least one admin able to manage roles afterwards.
    is_first_user = db.scalar(select(User).limit(1)) is None
    user = User(
        email=payload.email,
        password_hash=hash_password(payload.password),
        role=UserRole.ADMIN if is_first_user else UserRole.VIEWER,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/login", response_model=Token)
@limiter.limit("10/minute")
def login(
    request: Request,
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    user = db.scalar(select(User).where(User.email == form_data.username))
    if not user or not verify_password(form_data.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password"
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is disabled")

    return Token(
        access_token=create_access_token(user.id, user.role.value),
        refresh_token=create_refresh_token(user.id, user.role.value),
    )


@router.post("/refresh", response_model=Token)
def refresh(payload: RefreshRequest, db: Session = Depends(get_db)):
    try:
        data = decode_token(payload.refresh_token)
    except jwt.PyJWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid refresh token")

    if data.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token type")

    user = db.get(User, data.get("sub"))
    if not user or not user.is_active:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")

    return Token(
        access_token=create_access_token(user.id, user.role.value),
        refresh_token=create_refresh_token(user.id, user.role.value),
    )


@router.get("/me", response_model=UserRead)
def me(current_user: User = Depends(get_current_user)):
    return current_user


@router.patch("/me", response_model=UserRead)
def update_profile(
    payload: ProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(current_user, field, value)
    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/change-password", status_code=status.HTTP_204_NO_CONTENT)
def change_password(
    payload: ChangePasswordRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
    current_user.password_hash = hash_password(payload.new_password)
    db.commit()


def _promote(
    request: Request,
    payload: VerifyRequest,
    expected_passphrase: str,
    target_role: UserRole,
    db: Session,
    current_user: User,
) -> User:
    if not secrets.compare_digest(payload.passphrase, expected_passphrase):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Incorrect passphrase")
    if current_user.role == UserRole.VIEWER:
        current_user.role = target_role
        db.commit()
        db.refresh(current_user)
    return current_user


@router.post("/verify-courier", response_model=UserRead)
@limiter.limit("10/minute")
def verify_courier(
    request: Request,
    payload: VerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Promotes a viewer to courier: can carry/sync payloads, cannot edit stock."""
    settings = get_settings()
    return _promote(
        request, payload, settings.VERIFICATION_PASSPHRASE_COURIER, UserRole.COURIER, db, current_user
    )


@router.post("/verify-clinic", response_model=UserRead)
@limiter.limit("10/minute")
def verify_clinic(
    request: Request,
    payload: VerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Promotes a viewer to clinic: can report/edit stock at their own node."""
    settings = get_settings()
    return _promote(
        request, payload, settings.VERIFICATION_PASSPHRASE_CLINIC, UserRole.CLINIC, db, current_user
    )


@router.post("/verify-admin", response_model=UserRead)
@limiter.limit("10/minute")
def verify_admin(
    request: Request,
    payload: VerifyRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    """Promotes the current account straight to admin, from any current
    role - unlike courier/clinic this isn't viewer-only, since it exists so
    the app's owner can always regain admin on their own account rather
    than being permanently locked out of it."""
    settings = get_settings()
    if not secrets.compare_digest(payload.passphrase, settings.VERIFICATION_PASSPHRASE_ADMIN):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Incorrect passphrase")
    current_user.role = UserRole.ADMIN
    db.commit()
    db.refresh(current_user)
    return current_user

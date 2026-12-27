import sys
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.api.routes import alerts, audit, auth, devices, health, nodes, sms, stock, sync, users, ws
from app.core.config import Settings, get_settings
from app.core.limiter import limiter
from app.db import Base, engine

settings = get_settings()

# Every secret below ships with a working, publicly-known default so the app
# runs out of the box - but that same default is now sitting in this file's
# public git history, so any deployment that never overrides it is wide open
# (forgeable JWTs/audit entries for SECRET_KEY, free admin for the passphrase).
# This can't safely hard-fail startup (ENV isn't reliably set to "production"
# by every deployment target, and crashing a live service on an unverified
# assumption is worse than a loud warning) - but every default still in use
# gets logged clearly, every boot, until it's rotated.
_DEFAULTS = Settings.model_fields


def _warn_if_still_default(settings: Settings) -> None:
    insecure = [
        name
        for name in ("SECRET_KEY", "VERIFICATION_PASSPHRASE_COURIER", "VERIFICATION_PASSPHRASE_CLINIC", "VERIFICATION_PASSPHRASE_ADMIN")
        if getattr(settings, name) == _DEFAULTS[name].default
    ]
    if insecure:
        print(
            "SECURITY WARNING: still running with the built-in default value for: "
            + ", ".join(insecure)
            + ". These defaults are public (checked into the open-source repo) - "
            "override them in this server's .env before relying on this deployment.",
            file=sys.stderr,
        )


@asynccontextmanager
async def lifespan(_: FastAPI):
    _warn_if_still_default(settings)
    # Convenience for local/SQLite dev. In production, run Alembic migrations instead.
    if settings.ENV == "development":
        Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="SafeLink",
    description="Offline-first emergency resource coordination network.",
    version="2.0.0",
    lifespan=lifespan,
)

app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(health.router)
app.include_router(auth.router)
app.include_router(users.router)
app.include_router(alerts.router)
app.include_router(nodes.router)
app.include_router(devices.router)
app.include_router(stock.router)
app.include_router(audit.router)
app.include_router(sms.router)
app.include_router(sync.router)
app.include_router(ws.router)

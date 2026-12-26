from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.api.routes import alerts, audit, auth, devices, health, nodes, sms, stock, sync, users, ws
from app.core.config import get_settings
from app.core.limiter import limiter
from app.db import Base, engine

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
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

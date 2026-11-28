# SafeLink

Offline-first emergency resource coordination network — built so communities can track medical supplies, shelter capacity, and hospital resources during network blackouts and disasters.

> Originally built for Kasur, Pakistan. Rewritten as a full-stack, multi-user, internationally-usable platform: real accounts and roles, merge-based offline sync (no more lost data on sync), real-time updates, a Progressive Web App that works with zero connectivity, and English/Urdu localization.

## Architecture

```
SafeLink/
├── legacy/        # the original single-file Flask prototype — kept for history, still runs standalone
├── backend/       # FastAPI + SQLAlchemy + Alembic + JWT auth
├── frontend/      # React + TypeScript + Vite + Tailwind, PWA + i18n
├── docker-compose.yml
└── .github/workflows/ci.yml
```

### What changed from the legacy prototype

| | Legacy (`legacy/app.py`) | SafeLink v2 |
|---|---|---|
| Auth | Hardcoded `"1234"` admin PIN | Real accounts, JWT, roles (admin / responder / viewer) |
| Sync | Upload a whole `.db` file — **overwrites and can silently lose data** | `/sync/export` + `/sync/import` — per-alert merge, newest edit wins, deletes propagate as tombstones |
| Offline | None — must be on the same LAN as the server | Installable PWA, queues alerts in IndexedDB while offline, auto-flushes on reconnect |
| Realtime | None (manual refresh) | WebSocket push to all connected clients |
| Language | English only | English + Urdu (`react-i18next`), RTL-aware |
| Data | Single SQLite file, no migrations | SQLAlchemy models + Alembic migrations, SQLite for dev / Postgres for production |

## Running locally

**Backend**
```bash
cd backend
python -m venv .venv && .venv/Scripts/activate   # or source .venv/bin/activate on macOS/Linux
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload
```
API docs: http://localhost:8000/docs

**Frontend**
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
App: http://localhost:5173

**Everything via Docker**
```bash
docker compose up --build
```

## Testing

```bash
cd backend && pytest -q
cd frontend && npm run build
```

The backend test suite specifically covers the merge-sync logic (`tests/test_sync.py`) — simulating two devices making offline edits and asserting neither side loses data when they sync, which was the core bug in the legacy prototype.

## Deployment

- `render.yaml` — one-click backend + Postgres deploy on Render.
- `frontend/vercel.json` — static frontend deploy on Vercel (point `VITE_API_BASE_URL` at your deployed backend).
- `docker-compose.yml` — self-hosted, e.g. on a laptop acting as the local "sync station" in a disaster-response deployment, exactly like the original use case.

## License

MIT — see [LICENSE](LICENSE).

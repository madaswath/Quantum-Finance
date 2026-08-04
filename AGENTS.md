# AGENTS.md

## Cursor Cloud specific instructions

### Product overview

Quantum Wealth Manager is a monorepo with three parts:

| Path | Stack | Role |
|------|-------|------|
| `frontend/` | Angular 21 SSR, npm | Web UI (port 3000 dev, 4000 SSR/Docker) |
| `backend/` | FastAPI, Python 3.10+, pip | REST API (port 8000) |
| `mobile/` | Capacitor 8 | Optional native wrapper (not required for web E2E) |

PostgreSQL with pgvector is required. See `docker-compose.yml`.

### Dependency install (already handled by VM update script)

- Frontend: `cd frontend && npm ci`
- Backend: `cd backend && python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt`

Docker is installed on the VM but requires `sudo` for `docker` / `docker compose` commands (socket permissions).

### Starting services (manual — not in update script)

**1. PostgreSQL**

```bash
cd /workspace
sudo docker compose up -d fintech-db
# Wait until ready:
sudo docker exec workspace-fintech-db-1 pg_isready -U postgres
```

**2. Backend** (start only after Postgres is ready)

```bash
cd /workspace/backend
source .venv/bin/activate
export ENVIRONMENT=development
export FRONTEND_URL=http://localhost:4000
export DATABASE_URL=postgresql+asyncpg://postgres:app_production_pass@localhost:5432/quantum_wealth
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

If the backend starts before Postgres is up, `create_all` on startup can fail silently and API calls return 500 (`relation "users" does not exist`). Fix by ensuring Postgres is ready, then either restart the backend or run:

```bash
cd /workspace/backend && source .venv/bin/activate
python3 -c "import asyncio; from app.database import engine; from app.models import Base; asyncio.run((lambda: engine.begin().__aenter__())())"  # or restart uvicorn
```

Simpler fix: restart `uvicorn` after Postgres is healthy.

**3. Frontend (SSR with API proxy — recommended for E2E)**

```bash
cd /workspace/frontend
npm run build
export PORT=4000 BACKEND_URL=http://localhost:8000
npm run serve:ssr:app
```

Dev mode (`npm run dev` on port 3000) uses relative `/api` paths; SSR mode proxies via `frontend/src/server.ts`.

### Lint / test / build

See `.github/workflows/ci.yml`:

| Service | Command | Working directory |
|---------|---------|-----------------|
| Frontend lint | `npm run lint` | `frontend/` |
| Frontend test | `npm run test -- --watch=false` | `frontend/` |
| Frontend build | `npm run build` | `frontend/` |
| Backend | `pip install -r requirements.txt` (no pytest yet) | `backend/` |

Pre-existing lint/test failures may exist in the repo (accessibility lint rules, theme type mismatches in `app.spec.ts`).

### Auth / OTP during development

Registration requires OTP verification. Without SMTP configured, the OTP is printed to the **backend stdout** (look for a boxed log line). Retrieve from a tmux backend session:

```bash
tmux -f /exec-daemon/tmux.portal.conf capture-pane -pt backend-api:0.0 -S -20 | grep -oP '=> \[ \K[0-9]+' | tail -1
```

### Optional: full Docker stack

```bash
sudo docker compose up -d --build
# Frontend http://localhost:4000, API http://localhost:8000/docs
```

Set `GEMINI_API_KEY` in the environment or `.env` for AI advisor features.

### Default DB credentials

From `docker-compose.yml`: user `postgres`, password `app_production_pass`, database `quantum_wealth`, port `5432`.

# AGENTS.md

## Cursor Cloud specific instructions

### Default branch

Use **`feature/local-dev`** as the active development branch (not `main`). It contains the refactored UI (route-based components), dev API proxy, admin console, PWA assets, and backend startup migrations.

### Product overview

Quantum Wealth Manager is a monorepo:

| Path | Stack | Role |
|------|-------|------|
| `frontend/` | Angular 21, npm | Web UI |
| `backend/` | FastAPI, Python 3.10+, pip | REST API (port 8000) |
| `mobile/` | Capacitor 8 | Optional native wrapper |

PostgreSQL with pgvector is required (`docker-compose.yml` → `fintech-db`).

### Dependency install (VM update script)

```bash
cd frontend && npm ci --legacy-peer-deps
cd ../backend && python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt
```

`--legacy-peer-deps` is required on this branch (`@angular/service-worker@19` vs Angular 21 build tooling). Matches `frontend/Dockerfile`.

Docker is installed on the VM; use **`sudo docker`** / **`sudo docker compose`** (socket permissions).

### Environment file

Copy `.env.example` to `.env` at the repo root. For local Postgres via Docker Compose, set at minimum:

```env
DATABASE_URL=postgresql+asyncpg://postgres:app_production_pass@localhost:5432/quantum_wealth
GEMINI_API_KEY=your-key-here
```

`docker-compose.yml` reads `DATABASE_URL` from `.env` for `backend-api`.

### Starting services (manual — not in update script)

**1. PostgreSQL**

```bash
cd /workspace
sudo docker compose up -d fintech-db
sudo docker exec workspace-fintech-db-1 pg_isready -U postgres
```

**2. Backend** (only after Postgres is ready)

```bash
cd /workspace/backend
source .venv/bin/activate
export ENVIRONMENT=development
export FRONTEND_URL=http://localhost:3000
export DATABASE_URL=postgresql+asyncpg://postgres:app_production_pass@localhost:5432/quantum_wealth
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

If the backend starts before Postgres is healthy, tables may be missing (`relation "users" does not exist`). Restart `uvicorn`, or run `python reset_db.py` from `backend/` (wipes and recreates schema + optional seed user).

**3. Frontend — preferred local dev mode**

`feature/local-dev` wires `proxy.conf.json` into `ng serve`, so `/api` proxies to `http://localhost:8000`:

```bash
cd /workspace/frontend
npm run dev
# → http://localhost:3000
```

**Alternative: SSR (production-like)**

```bash
cd /workspace/frontend
npm run build
export PORT=4000 BACKEND_URL=http://localhost:8000
npm run serve:ssr:app
# → http://localhost:4000
```

### Lint / test / build

See `.github/workflows/ci.yml`:

| Service | Command | Directory |
|---------|---------|-----------|
| Frontend lint | `npm run lint` | `frontend/` |
| Frontend test | `npm run test -- --watch=false` | `frontend/` |
| Frontend build | `npm run build` | `frontend/` |
| Backend | `pip install -r requirements.txt` | `backend/` |

### Auth / OTP during development

Without SMTP, registration OTP is printed to **backend stdout** (boxed log line). From a tmux backend session:

```bash
tmux -f /exec-daemon/tmux.portal.conf capture-pane -pt backend-api:0.0 -S -20 | grep -oP '=> \[ \K[0-9]+' | tail -1
```

### Full Docker stack

```bash
# Ensure .env has DATABASE_URL and secrets
sudo docker compose up -d --build
# Frontend http://localhost:4000, API http://localhost:8000/docs
```

### Default DB credentials

User `postgres`, password `app_production_pass`, database `quantum_wealth`, port `5432`.

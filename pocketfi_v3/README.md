# PocketFi v2

AI-native financial operating system — React frontend, FastAPI backend, PostgreSQL.

All application code lives in this directory. Run commands from here unless noted otherwise.

## Structure

```text
pocketfi_v2/
├── backend/     FastAPI API
├── frontend/    React + Vite SPA (see `frontend/docs/` for UI contract & theme refactor specs)
├── db/          Schema + reset script
├── scripts/     Deployment helpers
├── docker-compose.yml
└── .env         Local secrets (copy from .env.example)
```

## Quick start

```bash
cd pocketfi_v2
cp .env.example .env   # fill DATABASE_URL, Clerk keys, etc.

# Option A — Docker
docker compose up -d --build

# Option B — native
cd backend && pip install -r requirements.txt && uvicorn main:app --reload --port 8000
cd frontend && npm install && npm run dev
```

- Frontend: http://localhost:3000
- API: http://localhost:8000/api/v1

See `walkthrough.md` for auth, DB reset, and verification checklists.  
See `DEPLOY.md` for GCP VM deployment.

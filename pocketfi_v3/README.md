# PocketFi v3

Autonomous wealth intelligence, budgeting, and probabilistic FIRE platform — React 18 frontend, FastAPI backend, PostgreSQL 16.

All application code lives in this directory. Run commands from here unless noted otherwise.

## Structure

```text
pocketfi_v3/
├── backend/
│   ├── app/
│   │   ├── api/v1/          REST routes (auth, billing, engagement, learning, ledger, …)
│   │   ├── core/            Config, security, entitlements, database
│   │   ├── data/            Static datasets (e.g. trivia questions)
│   │   ├── models/          SQLAlchemy models
│   │   ├── schemas/         Pydantic request/response types
│   │   ├── services/        Business logic (billing, engagement, dashboard, …)
│   │   └── workers/         Background job handlers
│   ├── alembic/             Database migrations
│   ├── tests/               Backend test suite + conftest
│   ├── main.py              FastAPI entrypoint
│   └── worker.py            Durable worker entrypoint
├── frontend/
│   └── src/
│       ├── app/             Authenticated PocketFi shell (`PocketFiApp.tsx`)
│       ├── website/         Public marketing site (`pocketfi.in/`, `/pricing`, …)
│       ├── routing/         Path constants, route areas, navigation helpers
│       ├── components/      UI (dashboard, engagement, billing, arthur, mobile, …)
│       ├── core/billing/    Plan entitlements + paywall stores
│       ├── hooks/           Shared React hooks
│       ├── pages/           Route-level screens
│       ├── services/        API clients (api.ts, engagementApi.ts, …)
│       └── utils/           Formatting, charts, taxonomy helpers
├── db/                      Schema SQL + validation scripts
├── deploy/                  Caddy / Nginx edge configurations
├── scripts/                 Deployment & SSL helpers
├── run_tests.sh             Backend test runner
├── docker-compose.yml
└── .env                     Local secrets (copy from .env.example)
```

Key docs under `docs/`: architecture (`docs/architecture/DOMAIN_ARCHITECTURE.md`), product/UX (`docs/product/`), deployment (`docs/deployment/gcp-vm-deploy.md`), security (`docs/security/CLERK_SSO.md`), operations (`docs/operations/`).

## Quick start

```bash
cd pocketfi_v3
cp .env.example .env   # configure DATABASE_URL, SECRET_KEY, Clerk, Razorpay, etc.

# Option A — Docker Compose
docker compose up -d --build

# Option B — Local Native Dev
# 1. Database Migrations
cd backend && pip install -r requirements.txt && alembic upgrade head
# 2. Run Backend API
uvicorn main:app --reload --port 8000
# 3. Run Frontend
cd ../frontend && npm install && npm run dev
```

- Frontend: http://localhost:3000
- API Docs: http://localhost:8000/docs
- API Root: http://localhost:8000/api/v1

See `docs/architecture/DOMAIN_ARCHITECTURE.md` for the pocketfi.in public site vs `/app` application split (PWA scope, Clerk, Razorpay).
See `docs/product/BUSINESS_PROPOSAL_AND_TECHNICAL_ARCHITECTURE.md` for full system architecture and roadmap.
See `docs/AI_CONTEXT.md` for concise Agent development context.
See `docs/product/THEME_V3.md`, `docs/architecture/FRONTEND_LAYOUT_ARCHITECTURE.md`, and `docs/architecture/FRONTEND_UX_2_0_IMPLEMENTATION_PLAN.md` for frontend UX 2.0 contract and sprint plan.
See `docs/deployment/gcp-vm-deploy.md` for cloud VM deployment and SSL instructions.

# PocketFi v3 — Deployment & Container Infrastructure Specification (12)

## 1. Production Container Topology (`docker-compose.yml`)

PocketFi v3 operates across 4 core container services orchestrated via Docker Compose:

```mermaid
graph TD
    Internet((Internet Traffic)) -->|Ports 80 / 443| CaddyService[caddy:2-alpine<br/>Reverse Proxy + Auto TLS 1.3]
    
    CaddyService -->|Port 3000 / Static| FrontendService[pocketfi-frontend<br/>Vite Production Server / Nginx]
    CaddyService -->|Port 8000 / API| BackendService[pocketfi-backend<br/>FastAPI + Uvicorn]
    
    BackendService -->|Port 5432 / ACID| PostgresService[(postgres:16-alpine<br/>Managed / Local Volume)]
    BackendService -->|Port 6379 / FIFO| RedisService[(redis:7-alpine<br/>Persistence: appendonly yes)]
    
    WorkerService[pocketfi-worker<br/>worker.py Daemon] -->|Claim & Retry| RedisService
    WorkerService -->|Update Status| PostgresService
```

---

## 2. Docker Compose Configuration Specification

```yaml
version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    restart: always
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-pocketfi_admin}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set strong production password}
      POSTGRES_DB: ${POSTGRES_DB:-pocketfi_v3}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-pocketfi_admin}"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    restart: always
    command: redis-server --appendonly yes --requirepass ${REDIS_PASSWORD:-""}
    volumes:
      - redis_data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    restart: always
    environment:
      - DATABASE_URL=postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
      - REDIS_URL=redis://redis:6379/0
      - SECRET_KEY=${SECRET_KEY:?Set strong production JWT secret}
      - ENVIRONMENT=production
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy

  worker:
    build:
      context: ./backend
      dockerfile: Dockerfile
    restart: always
    command: python worker.py
    environment:
      - DATABASE_URL=postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
      - REDIS_URL=redis://redis:6379/0
      - ENVIRONMENT=production
    depends_on:
      backend:
        condition: service_started

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile
    restart: always
    ports:
      - "3000:3000"

volumes:
  postgres_data:
  redis_data:
```

---

## 3. Caddy Edge Configuration (`deploy/Caddyfile`)

```caddyfile
{
    email support@pocketfi.in
    admin off
}

app.pocketfi.in {
    encode gzip zstd

    # Security Headers
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        Referrer-Policy "strict-origin-when-cross-origin"
        Permissions-Policy "camera=(), microphone=(), geolocation=()"
    }

    # 10MB Maximum Request Body Limit
    request_body {
        max_size 10MB
    }

    # Route API requests to FastAPI
    handle /api/* {
        reverse_proxy backend:8000 {
            header_up X-Real-IP {remote_host}
            header_up X-Forwarded-For {remote_host}
            header_up X-Forwarded-Proto {scheme}
        }
    }

    # Route static assets and SPA to Frontend
    handle {
        reverse_proxy frontend:3000
    }
}
```

---

---

## 4. Environment Promotion Pipeline & Cloud Deployment

```text
Local Machine (Docker Compose / Fast Unit Tests)
       ↓
Development (Shared dev.pocketfi.in, Test DB, Mock Razorpay)
       ↓
Staging (staging.pocketfi.in, Production-Like PostgreSQL 16, Razorpay Test Mode)
       ↓  (Gated by 42 Automated Tests + Frontend Production Build)
Production (pocketfi.in, GCP VM / Cloud Run, Isolated Secrets, Continuous PITR Backups)
```

### Google Cloud Platform (GCP) Deployment Commands:
```bash
# 1. SSH into GCP VM / Cloud Shell
gcloud compute ssh pocketfi-prod-vm --zone=asia-south1-a

# 2. Navigate and pull latest production branch
cd ~/Quantum-Finance/pocketfi_v3
git fetch origin pocketfi_v3
git checkout pocketfi_v3
git pull origin pocketfi_v3

# 3. Apply database migrations
docker compose exec -T backend alembic upgrade head

# 4. Rebuild & restart production containers
docker compose up -d --build --remove-orphans

# 5. Verify health check
curl -f http://localhost:8000/health
```

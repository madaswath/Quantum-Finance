# Production resilience (Phase B)

## Health endpoints

| Endpoint | Role | Auth (production) |
|----------|------|-------------------|
| `GET /health/live` | Liveness — process up | Public |
| `GET /health/ready` | Readiness — Postgres (+ Redis status) | Public |
| `GET /health` | Alias liveness | Public |
| `GET /health/ops` | Queue depths, dead-letter hints | `METRICS_SECRET_TOKEN` (Bearer or `X-Metrics-Token`) |
| `GET /metrics` | Prometheus exposition | Same as `/health/ops` |
| `GET /health` (frontend nginx) | Static `ok` for container probe | Public |

Caddy should route internal monitors to backend `:8000` for API readiness; use frontend `/health` only for the static/nginx container.

## Docker Compose healthchecks

[`docker-compose.yml`](../../docker-compose.yml) defines:

- **db** — `pg_isready`
- **backend** — `GET /health/ready`
- **worker** — heartbeat file (`WORKER_HEARTBEAT_PATH`, default `/tmp/pocketfi_worker_heartbeat`, max age 45s)
- **frontend** — `GET /health`

Startup order: `db` → `backend` → `worker` / `frontend`.

## Metrics & alerting

Scrape `https://<host>/metrics` with `Authorization: Bearer $METRICS_SECRET_TOKEN` (set in `.env.production`).

Gauges refreshed on each scrape:

- `pocketfi_background_jobs{status="queued|running|failed|dead_letter"}`
- `pocketfi_domain_outbox_events{status="pending|processing|failed|dead"}`
- `pocketfi_email_outbox{status="queued|in_progress|failed|dead"}`

Example Prometheus alert rules:

```yaml
groups:
  - name: pocketfi_v3
    rules:
      - alert: PocketFiBackendNotReady
        expr: up{job="pocketfi-backend"} == 0
        for: 2m
        labels:
          severity: critical
      - alert: PocketFiDomainOutboxDead
        expr: pocketfi_domain_outbox_events{status="dead"} > 0
        for: 5m
        labels:
          severity: warning
      - alert: PocketFiEmailOutboxDead
        expr: pocketfi_email_outbox{status="dead"} > 0
        for: 5m
        labels:
          severity: warning
      - alert: PocketFiJobQueueDepth
        expr: pocketfi_background_jobs{status="queued"} > 500
        for: 15m
        labels:
          severity: warning
```

Quick JSON check (on VM or via SSH tunnel):

```bash
curl -s -H "Authorization: Bearer $METRICS_SECRET_TOKEN" https://pocketfi.in/health/ops | jq .
```

## Logging & error tracking

- Production sets `LOG_FORMAT=json` (see `.env.production.example`). Ship container stdout to your aggregator (Cloud Logging, Loki, etc.).
- Optional: set `SENTRY_DSN=` in host `.env.production` and install/configure `sentry-sdk` when you enable it (not required for compose health).

## Backup / restore drill

Record RPO/RTO evidence:

```bash
cd pocketfi_v3
export DB_HOST=localhost DB_USER=postgres DB_PASSWORD=...
python scripts/db/run_restore_drill.py
```

Artifact: `backups/drill/restore-drill-evidence.md` (gitignored drill DBs; commit the evidence markdown after review if policy allows).

## Incident runbook (short)

1. **Site down** — `docker compose ps`; check backend `curl -s localhost:8000/health/ready`.
2. **502 from Caddy** — frontend/backend health; `docker compose logs backend --tail 100`.
3. **Emails not sending** — `curl /health/ops` → `email_outbox_*`; worker logs; SMTP env on worker + backend.
4. **Stuck imports/jobs** — `background_jobs_queued` / `dead_letter`; inspect `background_jobs` table; replay via admin/job tools.
5. **Outbox dead** — inspect `domain_outbox_events` / `email_outbox` `last_error`; fix root cause; requeue or manual `process_outbox_event` in maintenance window.

Escalation: rotate compromised credentials per [release-engineering.md](./release-engineering.md); restore from latest backup if data corruption suspected.

## Related phases

- [Security assurance](./security-assurance.md) (Phase C)
- [Scaling architecture](./scaling-architecture.md) (Phase D)
- [Data retention & privacy](../governance/data-retention-and-privacy.md) (Phase E)

# Scaling architecture (Phase D)

PocketFi v3 stays a **modular monolith** + **durable worker**. Target 9+ readiness is operational scale, not microservices.

## Current topology

- **API** — FastAPI (`backend` container)
- **Worker** — same image, `python worker.py` (outbox, email, background jobs)
- **Postgres** — single instance in Compose; production may use managed HA Postgres
- **Frontend** — static nginx

## Horizontal worker replicas

Workers use `FOR UPDATE SKIP LOCKED` for jobs and email outbox leases — safe to run **multiple worker containers** against one database.

On the VM (Compose v2):

```bash
cd pocketfi_v3
docker compose up -d --scale worker=2
```

Ensure only one instance runs **daily reminder batch** logic per tick per process (batch idempotency via DB constraints handles overlap; monitor `daily_reminder_batch_runs`).

## Managed PostgreSQL (recommended at scale)

- Enable automated backups and PITR from your provider
- Use transaction pooler port **6543** only with `NullPool` (see `app/core/database.py`)
- Run migrations from CI or a one-off job before rolling API/worker

## Rate limits & caps

Configured via env (`RATE_LIMIT_*`, Arthur tiers in `config.py`). SMTP and AI calls should be capped at the provider and app layer; monitor `http_requests_total` and Arthur token metrics.

## Object storage (future)

Large import files should move to S3/GCS with presigned URLs; today imports are API-bound — plan bucket + virus scan before raising `MAX_REQUEST_BODY_BYTES`.

## Load testing

See [`scripts/load/README.md`](../../scripts/load/README.md). Record results (RPS, p95 latency, error rate) for authenticated ledger and dashboard paths before broad launch.

## Capacity checklist

- [ ] Postgres CPU/connections under load test
- [ ] Worker queue depth stable with 2+ replicas
- [ ] Email outbox `dead` count zero under normal load
- [ ] Caddy/backend p95 within budget

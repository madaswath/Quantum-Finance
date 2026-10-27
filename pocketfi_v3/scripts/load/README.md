# Load & smoke testing

## Public smoke (no auth)

From repo root:

```bash
./pocketfi_v3/scripts/load/smoke_public.sh https://pocketfi.in
```

Checks liveness, readiness (via localhost on VM), and frontend `/health` when run on-server.

## Authenticated smoke (optional)

Set a session cookie or use staging test user:

```bash
export POCKETFI_BASE_URL=https://staging.pocketfi.in
export POCKETFI_SESSION_COOKIE='pocketfi_session=...'
./pocketfi_v3/scripts/load/smoke_authenticated.sh
```

Hits `GET /api/v1/ledger/transactions` with a small limit — validates auth + DB read path.

## k6 (deeper load)

Install [k6](https://k6.io/). Edit `k6_ledger_read.js` with your staging URL and auth header/cookie, then:

```bash
k6 run pocketfi_v3/scripts/load/k6_ledger_read.js
```

Target: sustained **30+ VUs** for 5 minutes with **p95 < 800ms** and **0% 5xx** on read-only ledger (adjust per environment).

Record output in your ops evidence folder for launch readiness.

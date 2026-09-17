# PocketFi v3 — Observability & Disaster Recovery Specification (13)

## 1. Observability Architecture & Telemetry Pipeline

PocketFi v3 enforces request correlation and structured logging across every inbound API call.

```mermaid
graph LR
    ClientReq[Inbound Client Request] --> Edge[Caddy / Middleware]
    Edge -->|Assign UUID| ReqID[X-Request-ID Header]
    ReqID --> FastAPILog[Structured JSON Access Log]
    
    FastAPILog --> LogFields[Fields:<br/>- request_id<br/>- user_id<br/>- method & endpoint<br/>- status_code<br/>- latency_ms<br/>- client_ip]

    FastAPILog --> AlertEngine{Status Code Evaluation}
    AlertEngine -->|5xx Error Rate > 0.1%| PagerAlert[PagerDuty / Sentry Alert]
    AlertEngine -->|P95 Latency > 150ms| LatencyAlert[Performance Warning]
    AlertEngine -->|2xx/3xx| TelemetryMetrics[Metrics Aggregator]
```

### JSON Structured Log Standard:
```json
{
  "timestamp": "2026-09-09T08:30:00.123Z",
  "request_id": "req_88f92a10-c112-4e9b-8e12-d9284fa8e9a1",
  "user_id": "user_tenant_A",
  "method": "POST",
  "endpoint": "/api/v1/ledger/transactions",
  "status_code": 201,
  "latency_ms": 42.8,
  "client_ip": "103.21.244.18"
}
```

---

## 2. Disaster Recovery (DR) Strategy & Invariants

| Parameter | Target SLA | Implementation Architecture |
| :--- | :--- | :--- |
| **Recovery Point Objective (RPO)** | $\le 15\text{ minutes}$ | Continuous PostgreSQL Write-Ahead-Logging (WAL) archiving to encrypted S3 / GCS bucket. |
| **Recovery Time Objective (RTO)** | $\le 2\text{ hours}$ | Automated Point-In-Time-Recovery (PITR) script + Container orchestration failover. |

---

## 3. Database Restore Drill Procedure (Step-by-Step)

The production operational checklist mandates executing a simulated database destruction and restore drill quarterly:

```mermaid
sequenceDiagram
    autonumber
    actor DevOps as Release Engineer
    participant S3 as Backup Object Storage
    participant Standby as Standby Recovery Instance
    participant App as Test Staging Backend
    
    DevOps->>S3: Retrieve latest Base Backup + WAL Archives
    DevOps->>Standby: Initialize Empty PostgreSQL 16 Target
    DevOps->>Standby: Restore Base Backup (`pg_restore`)
    DevOps->>Standby: Replay WAL Segments to Target Timestamp ($T_{\text{target}}$)
    Standby-->>DevOps: Database reaches consistent state
    DevOps->>Standby: Run `python db/validate_schema.py` (Verify 39 tables)
    DevOps->>App: Connect Staging App to Standby DB
    DevOps->>App: Run `./run_tests.sh` (42 tests must pass 100%)
    App-->>DevOps: Verification Complete (Measured RTO < 45m, RPO < 5m)
```

---

## 4. Worker & Queue Failover Management

- **Heartbeat Expiration:** Workers ping `job_service.py` every 30 seconds. Jobs held by a worker whose heartbeat is older than 5 minutes are reclaimed automatically.
- **Dead-Letter Replay:** Jobs that fail 5 consecutive exponential retries are written to the `dead_letter` queue. Superadmins can inspect the exact exception stack trace in `AdminPage.tsx` and trigger 1-click re-execution once resolved.

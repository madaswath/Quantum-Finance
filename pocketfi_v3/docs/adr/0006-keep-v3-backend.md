# ADR 0006 — Keep the v3 backend and move the UI route by route

## Status

Accepted (29 Oct 2026)

## Context

pocketfi_v3 serves live customers. The Next.js client can replace the Vite app one route at a time. A database move is not part of that cutover.

## Decision

Keep FastAPI, Clerk, the existing email and password login, and the Postgres database the production template already names: the Compose service on the VM. Do not turn on forced row-level security until a staging run proves the current backend still works. The Next.js server will exchange a Clerk session at `/auth/sso-login` and set the existing `pocketfi_session` cookie. The browser does not hold the API credential.

`pocketfi_v4/apps/api` stays reference. A fix is ported onto v3 only as a small change with a test.

Public plans become Free and Pro, with the Wealth mapping applied later as a dry-run script on staging. That script is not in this change.

## Consequences

Rollback of a route is a Caddy path flag back to the Vite app. There is no data migration to reverse. Production commands are run by the operator, not from this tree.

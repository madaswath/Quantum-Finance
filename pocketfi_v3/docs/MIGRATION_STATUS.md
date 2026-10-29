# Phase A status

Scope is the live `pocketfi_v3` backend. `pocketfi_v4/apps/api` is reference only. No data was migrated and no production host was changed.

## Done

- Confirmed from tracked config, not from a secret file: the production template points at the Compose database service `db` on the VM (`pocketfi_v3/.env.production.example`). No Supabase host or service-role name is in that template. Deployment is a GCP VM, host Caddy, and Compose (`docs/operations/deployment.md`).
- There is no document titled STRIDE or IDOR. The stand-ins are `docs/operations/security-assurance.md`, `docs/REBUILD_BLUEPRINT.md` section 1.5, and `backend/tests/test_security_audit.py`. UAT cases are in `docs/launch/uat-cases/`.
- Security fixes, tests first: empty admin allowlist with a production boot check; Clerk email must be verified and the request body name is ignored; a token with `sub` does not fall back to email; portfolio, commands, and offline sync reject another user's account; error bodies omit SQL text; `/parser/sms` requires a session; `/metrics` requires a token in every environment. Evidence: `backend/tests/test_phase_a_security.py`.

## Not done

- Supabase exposure results were not attached. No exposure fix is proposed until that report is here.
- Lighthouse and API p95 were not measured. The production site was not called.
- VM memory was not read. That is a production step.

## Blocked

- Production steps, DNS, Razorpay and VAPID keys, GST, legal sign-off, and cutover approval.
- Whether the live database is actually Supabase. The repo says Compose. Do not enable forced RLS until that is confirmed on staging.

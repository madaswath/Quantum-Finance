# Data retention, deletion & privacy (Phase E governance)

## Data categories

| Data | Typical retention | Deletion |
|------|-------------------|----------|
| Profile & auth | Account lifetime | User-requested account deletion (implement/support workflow) |
| Transactions, accounts, goals | Account lifetime | Cascade with user data export then delete |
| Arthur audit logs | 12–24 months (configurable) | Periodic purge job (future) |
| Email outbox / outbox events | 90 days after terminal state | Scheduled cleanup (future) |
| Backups | 30 days rolling (operator policy) | Provider lifecycle rules |

## User rights (India DPDP-aligned practices)

- **Access** — Export via product (CSV/settings) where available; support ticket for full export
- **Correction** — Profile and ledger edits in-app
- **Erasure** — `DELETE /api/v1/auth/delete-account` runs `erase_user_data`, which deletes every `user_id` table registered in `erasure_service.py`. `tests/test_dpdp_erasure.py` fails CI if a new `user_id` table is missing from that registry. Payment rows are retained for tax and reconciliation. Arthur's prompt is educational: it must not prescribe allocation percentages or name products, and a response check replaces output that does.

Document actual SLAs in your privacy policy on pocketfi.in.

## Access control

- Production DB: break-glass credentials only; MFA on cloud console
- **Quarterly access review** — Who has VM SSH, `.env.production`, Clerk admin, Razorpay dashboard
- Admin APIs gated by `ADMIN_EMAILS` / role checks — audit `admin.py` routes in pen test

## Incident response

1. Detect (alerts from [production-resilience.md](../operations/production-resilience.md))
2. Triage severity; assign incident lead
3. Contain (rotate secrets, block IP, disable feature flag)
4. Eradicate & recover
5. Post-incident note within 5 business days

Run a **tabletop exercise** annually (lost laptop with `.env`, webhook replay, outbox dead letter spike).

## AI / Arthur

- Prompts may include user financial context — disclose in privacy policy
- Do not log raw prompts with PII in production (`sanitize_log_data`); provider keys only in env

## Legal

Maintain Terms, Privacy, and cookie notice on the public site; review when adding payments, AI features, or new data processors.

"""IDOR matrix coverage catalog + justified allowlist for route-coverage gating.

Routes with a path parameter or a typed `*_id` body field must appear in
`IDOR_MATRIX_ROUTES` (exercised by `test_resource_id_matrix.py` / related PoCs)
or in `IDOR_ROUTE_ALLOWLIST` with an explicit justification.
"""

from __future__ import annotations

# (METHOD, path) pairs covered by the IDOR resource-ID matrix / related PoCs.
IDOR_MATRIX_ROUTES: frozenset[tuple[str, str]] = frozenset(
    {
        ("PUT", "/api/v1/accounts/{id}"),
        ("DELETE", "/api/v1/accounts/{id}"),
        ("PUT", "/api/v1/ledger/transactions/{id}"),
        ("DELETE", "/api/v1/ledger/transactions/{id}"),
        ("POST", "/api/v1/ledger/transactions"),
        ("POST", "/api/v1/ledger/proposals"),
        ("GET", "/api/v1/ledger/proposals/{proposal_id}"),
        ("POST", "/api/v1/ledger/proposals/{proposal_id}/apply"),
        ("PUT", "/api/v1/portfolio/assets/{id}"),
        ("DELETE", "/api/v1/portfolio/assets/{id}"),
        ("PUT", "/api/v1/portfolio/liabilities/{id}"),
        ("DELETE", "/api/v1/portfolio/liabilities/{id}"),
        ("PUT", "/api/v1/goals/{id}"),
        ("DELETE", "/api/v1/goals/{id}"),
        ("DELETE", "/api/v1/budget/{id}"),
        ("POST", "/api/v1/notifications/{id}/resolve"),
        ("GET", "/api/v1/jobs/{id}"),
        ("POST", "/api/v1/jobs/{id}/retry"),
        ("POST", "/api/v1/jobs/{id}/cancel"),
        ("GET", "/api/v1/operations/{operation_id}"),
        ("POST", "/api/v1/operations/{operation_id}/revert"),
        ("POST", "/api/v1/ai/proposals"),
        ("POST", "/api/v1/commands/execute"),
        # Extended coverage for held_in_account_id + offline sync ownership PoCs
        ("POST", "/api/v1/portfolio/assets"),
        ("POST", "/api/v1/sync/offline-mutations"),
    }
)

# Explicit allowlist: (METHOD, path) -> non-empty justification.
# Only list routes that the coverage scanner treats as ID-bearing.
IDOR_ROUTE_ALLOWLIST: dict[tuple[str, str], str] = {
    # --- Admin (cross-tenant by role; gated by check_admin / ADMIN_EMAILS) ---
    ("POST", "/api/v1/admin/users/{target_user_id}/reset-data"): (
        "Admin-only; target_user_id is intentional cross-tenant admin action."
    ),
    ("DELETE", "/api/v1/admin/users/{target_user_id}"): (
        "Admin-only user deletion; not a tenant self-service IDOR surface."
    ),
    ("POST", "/api/v1/admin/billing/users/{target_user_id}/plan"): (
        "Admin billing plan change; require admin gate, not tenant matrix."
    ),
    ("GET", "/api/v1/admin/billing/users/{target_user_id}/pricing"): (
        "Admin pricing read; require admin gate."
    ),
    ("POST", "/api/v1/admin/billing/users/{target_user_id}/pricing"): (
        "Admin pricing write; require admin gate."
    ),
    ("POST", "/api/v1/admin/support/tickets/{ticket_id}/reply"): (
        "Admin support reply; ticket_id is staff-scoped, not user ledger IDOR."
    ),
    # --- Content / public keys (not tenant resource UUIDs) ---
    ("GET", "/api/v1/learning/lessons/{slug}"): (
        "Content slug, not a per-tenant resource UUID."
    ),
    ("POST", "/api/v1/learning/lessons/{slug}/submit"): (
        "Lesson slug progress; content key, ownership via current_user only."
    ),
    ("GET", "/api/v1/public/learn/lessons/{slug}"): (
        "Public content slug; no tenant object ID."
    ),
    ("POST", "/api/v1/analytics/public/events"): (
        "Public analytics; anonymous_id is client analytics key, not DB tenant FK."
    ),
    # --- Billing / payments: provider ids and catalog plan ids ---
    ("POST", "/api/v1/billing/checkout"): (
        "plan_id is a catalog/pricing key, not another user's resource UUID."
    ),
    ("POST", "/api/v1/billing/upgrade"): (
        "plan_id catalog key; charged to current_user only."
    ),
    ("POST", "/api/v1/billing/change-plan"): (
        "plan_id catalog key; charged to current_user only."
    ),
    ("POST", "/api/v1/billing/verify"): (
        "Razorpay order/payment ids are payment-provider references scoped in-service."
    ),
    ("POST", "/api/v1/payments/verify-payment"): (
        "Razorpay provider ids; verified against current_user orders."
    ),
    ("GET", "/api/v1/billing/payment-status/{txnid}"): (
        "Payment txn lookup scoped to current_user in billing service."
    ),
    # --- Import rule ids (user-scoped handlers) ---
    ("DELETE", "/api/v1/parser/import-categorization-rules/{rule_id}"): (
        "Rule delete filtered by user_id in handler; covered by import ownership tests."
    ),
    ("PATCH", "/api/v1/parser/import-categorization-rules/{rule_id}"): (
        "Rule patch filtered by user_id in handler; covered by import ownership tests."
    ),
    # --- Budget sub-resources: user-scoped; matrix covers primary budget/{id} ---
    ("POST", "/api/v1/budget/recurring"): (
        "account_id must belong to current_user; budget recurring create is user-scoped."
    ),
    ("DELETE", "/api/v1/budget/recurring/{id}"): (
        "User-scoped recurring row; delete filters by user_id."
    ),
    ("PUT", "/api/v1/budget/custom-categories/{id}"): (
        "User-scoped category; update filters by user_id."
    ),
    ("DELETE", "/api/v1/budget/custom-categories/{id}"): (
        "User-scoped category; delete filters by user_id."
    ),
    ("PUT", "/api/v1/budget/taxonomy-overrides/{id}"): (
        "User-scoped taxonomy override; update filters by user_id."
    ),
    ("DELETE", "/api/v1/budget/taxonomy-overrides/{id}"): (
        "User-scoped taxonomy override; delete filters by user_id."
    ),
    # --- Engagement ---
    ("POST", "/api/v1/engagement/daily-quest/{id}/complete"): (
        "Quest completion scoped to current_user's engagement rows."
    ),
    ("POST", "/api/v1/engagement/weekly-recap/{id}/review"): (
        "Recap review scoped to current_user's engagement rows."
    ),
    ("POST", "/api/v1/engagement/profile-tasks/{task_id}/claim"): (
        "Profile task claim scoped to current_user task list."
    ),
}


def is_id_field_name(name: str) -> bool:
    n = (name or "").strip()
    if not n:
        return False
    if n == "id":
        return True
    return n.endswith("_id") or n.endswith("_ids")

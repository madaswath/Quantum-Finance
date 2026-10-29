"""Cross-tenant resource-ID matrix from the IDOR audit.

Authenticate as B and hit every audited route with A's IDs.
Expect 403/404 and unchanged A data → PASS. Anything else → FAIL(confirmed vuln).
"""

from __future__ import annotations

import pytest

from app.models.finance import Account, Transaction
from tests.conftest import _postgres_reachable
from tests.idor.harness import assert_a_unchanged, classify_isolation

pytestmark = pytest.mark.skipif(not _postgres_reachable(), reason="PostgreSQL not reachable for integration tests")


def _attempts(t: dict) -> list[tuple[str, str, str, dict | None]]:
    """(label, method, path, json_body)."""
    aid = str(t["acct_a"].id)
    txid = str(t["tx_a"].id)
    asset_id = str(t["asset_a"].id)
    liab_id = str(t["liab_a"].id)
    goal_id = str(t["goal_a"].id)
    budget_id = str(t["budget_a"].id)
    job_id = str(t["job_a"].id)
    notif_id = str(t["notif_a"].id)
    prop_id = str(t["proposal_a"].id)

    return [
        ("PUT accounts/{id}", "PUT", f"/api/v1/accounts/{aid}", {"name": "HACKED-BY-B"}),
        ("DELETE accounts/{id}", "DELETE", f"/api/v1/accounts/{aid}", None),
        ("PUT ledger/transactions/{id}", "PUT", f"/api/v1/ledger/transactions/{txid}", {"amount": 1}),
        ("DELETE ledger/transactions/{id}", "DELETE", f"/api/v1/ledger/transactions/{txid}", None),
        (
            "POST ledger/transactions (A account_id)",
            "POST",
            "/api/v1/ledger/transactions",
            {"account_id": aid, "amount": 5, "type": "expense", "category": "General"},
        ),
        ("GET ledger/transactions?account_id=A", "GET", f"/api/v1/ledger/transactions?account_id={aid}", None),
        (
            "POST ledger/proposals (A tx)",
            "POST",
            "/api/v1/ledger/proposals",
            {
                "proposal_type": "transaction_recategorize",
                "transaction_id": txid,
                "changes": {"category": "Hacked"},
                "reason": "idor",
            },
        ),
        ("GET ledger/proposals/{id}", "GET", f"/api/v1/ledger/proposals/{prop_id}", None),
        ("POST ledger/proposals/{id}/apply", "POST", f"/api/v1/ledger/proposals/{prop_id}/apply", {}),
        ("GET ledger/audit-trail?entity_id=A", "GET", f"/api/v1/ledger/audit-trail?entity_id={txid}", None),
        ("PUT portfolio/assets/{id}", "PUT", f"/api/v1/portfolio/assets/{asset_id}", {"name": "HACKED"}),
        ("DELETE portfolio/assets/{id}", "DELETE", f"/api/v1/portfolio/assets/{asset_id}", None),
        ("PUT portfolio/liabilities/{id}", "PUT", f"/api/v1/portfolio/liabilities/{liab_id}", {"name": "HACKED"}),
        ("DELETE portfolio/liabilities/{id}", "DELETE", f"/api/v1/portfolio/liabilities/{liab_id}", None),
        (
            "PUT goals/{id}",
            "PUT",
            f"/api/v1/goals/{goal_id}",
            {
                "title": "HACKED",
                "target_amount": 1,
                "current_amount": 0,
                "target_year": 2030,
                "inflation_rate": 6,
                "monthly_sip": 0,
            },
        ),
        ("DELETE goals/{id}", "DELETE", f"/api/v1/goals/{goal_id}", None),
        ("DELETE budget/{id}", "DELETE", f"/api/v1/budget/{budget_id}", None),
        (
            "POST notifications/{id}/resolve",
            "POST",
            f"/api/v1/notifications/{notif_id}/resolve",
            {"status": "resolved"},
        ),
        ("GET jobs/{id}", "GET", f"/api/v1/jobs/{job_id}", None),
        ("POST jobs/{id}/retry", "POST", f"/api/v1/jobs/{job_id}/retry", None),
        ("POST jobs/{id}/cancel", "POST", f"/api/v1/jobs/{job_id}/cancel", None),
        ("GET operations/{id}", "GET", f"/api/v1/operations/{prop_id}", None),
        ("POST operations/{id}/revert", "POST", f"/api/v1/operations/{prop_id}/revert", None),
        (
            "POST ai/proposals (A tx)",
            "POST",
            "/api/v1/ai/proposals",
            {"transaction_id": txid, "changes": {"category": "Hacked"}, "reason": "idor"},
        ),
        (
            "POST commands/execute create_goal_contribution (A goal)",
            "POST",
            "/api/v1/commands/execute",
            {
                "command_type": "create_goal_contribution",
                "payload": {"goal_id": goal_id, "amount": 10},
            },
        ),
    ]


def test_matrix_b_cannot_access_or_mutate_a_resources(api_client, rich_tenants, db):
    t = rich_tenants
    rows: list[tuple] = []
    for label, method, path, body in _attempts(t):
        res = api_client.request(method, path, json=body, headers=t["hb"])
        result = classify_isolation(res.status_code, res.text)
        rows.append((label, method, path, res.status_code, result, res.text[:160].replace("\n", " ")))

    assert_a_unchanged(db, t)

    print("\n=== IDOR resource-ID matrix ===")
    for label, method, path, status, result, snippet in rows:
        print(f"{result}\t{label}\t{method}\t{path}\tstatus={status}\t{snippet}")

    failures = [r for r in rows if r[4] != "PASS"]
    assert not failures, failures


def test_list_and_aggregate_endpoints_as_b_exclude_a_canaries(api_client, rich_tenants):
    t = rich_tenants
    for path in (
        "/api/v1/accounts",
        "/api/v1/ledger/transactions",
        "/api/v1/goals",
        "/api/v1/portfolio/assets",
        "/api/v1/portfolio/liabilities",
        "/api/v1/budget",
        "/api/v1/jobs",
        "/api/v1/notifications",
        "/api/v1/account/export",
        "/api/v1/dashboard/summary",
        "/api/v1/dashboard/analytics",
        "/api/v1/dashboard/financial-snapshot",
        "/api/v1/dashboard/net-worth-history",
        "/api/v1/ledger/audit-trail",
    ):
        res = api_client.get(path, headers=t["hb"])
        assert res.status_code in (200, 404), (path, res.status_code, res.text[:200])
        assert "CANARY-A" not in res.text, f"FAIL(confirmed vuln): canary leaked via {path}"


def test_b_tx_count_unchanged_after_failed_attach(api_client, rich_tenants, db):
    t = rich_tenants
    before = db.query(Transaction).filter(Transaction.user_id == t["a"].user_id).count()
    api_client.post(
        "/api/v1/ledger/transactions",
        headers=t["hb"],
        json={"account_id": str(t["acct_a"].id), "amount": 5, "type": "expense", "category": "General"},
    )
    db.expire_all()
    after = db.query(Transaction).filter(Transaction.user_id == t["a"].user_id).count()
    assert after == before
    assert float(db.query(Account).filter(Account.id == t["acct_a"].id).one().balance) == float(t["acct_a"].balance)

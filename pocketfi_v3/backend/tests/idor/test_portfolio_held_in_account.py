"""P1-1: portfolio held_in_account_id must pass the same ownership helper as ledger.

Regression tests (formerly xfail PoCs): foreign/missing account ids → 404.
Also documents FK behavior when a held-in account is deleted.
"""

from __future__ import annotations

import uuid

import pytest

from app.models.finance import Account, Asset
from tests.conftest import _postgres_reachable, create_test_profile
from tests.idor.harness import CANARY_A

pytestmark = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable for integration tests",
)


def test_poc_portfolio_post_held_in_account_id_cross_tenant(api_client, rich_tenants, db):
    """POST /portfolio/assets as B with A's account UUID as held_in_account_id → 404."""
    t = rich_tenants
    a_acct = t["acct_a"]
    payload = {
        "name": f"B-LINKED-{uuid.uuid4().hex[:6]}",
        "asset_class": "equity",
        "current_value": 1234.0,
        "invested_value": 1000.0,
        "held_in_account_id": str(a_acct.id),
    }
    res = api_client.post("/api/v1/portfolio/assets", headers=t["hb"], json=payload)
    assert res.status_code == 404, res.text
    assert "account" in res.json()["detail"].lower()

    # No B-owned asset should store A's account id
    linked = (
        db.query(Asset)
        .filter(Asset.user_id == t["b"].user_id, Asset.held_in_account_id == a_acct.id)
        .count()
    )
    assert linked == 0


def test_poc_portfolio_put_held_in_account_id_cross_tenant(api_client, rich_tenants, db):
    """PUT /portfolio/assets/{id} as B setting held_in_account_id to A's account → 404."""
    t = rich_tenants
    create = api_client.post(
        "/api/v1/portfolio/assets",
        headers=t["hb"],
        json={
            "name": f"B-ASSET-{uuid.uuid4().hex[:6]}",
            "asset_class": "equity",
            "current_value": 50.0,
            "invested_value": 50.0,
        },
    )
    assert create.status_code in (200, 201), create.text
    asset_id = create.json()["id"]

    res = api_client.put(
        f"/api/v1/portfolio/assets/{asset_id}",
        headers=t["hb"],
        json={"held_in_account_id": str(t["acct_a"].id)},
    )
    assert res.status_code == 404, res.text

    db.expire_all()
    stored = db.query(Asset).filter(Asset.id == asset_id).one()
    assert stored.held_in_account_id is None or str(stored.held_in_account_id) != str(t["acct_a"].id)


def test_poc_portfolio_post_missing_held_in_account_id_returns_404(api_client, rich_tenants, db):
    t = rich_tenants
    missing = str(uuid.uuid4())
    res = api_client.post(
        "/api/v1/portfolio/assets",
        headers=t["hb"],
        json={
            "name": f"B-MISS-{uuid.uuid4().hex[:6]}",
            "asset_class": "equity",
            "current_value": 10.0,
            "invested_value": 10.0,
            "held_in_account_id": missing,
        },
    )
    assert res.status_code == 404, res.text


def test_held_in_account_fk_sets_null_on_account_delete(db):
    """Schema: assets.held_in_account_id → accounts.id ON DELETE SET NULL.

    Deleting the held-in account keeps the asset row and clears the FK.
    """
    col = Asset.__table__.c.held_in_account_id
    fks = list(col.foreign_keys)
    assert len(fks) == 1
    assert fks[0].ondelete == "SET NULL"

    profile = create_test_profile(db, email=f"fk_{uuid.uuid4().hex[:8]}@idor.test")
    acct = Account(
        user_id=profile.user_id,
        name=f"{CANARY_A}-FK-ACCT",
        type="bank",
        balance=100.0,
        opening_balance=100.0,
        currency="INR",
        is_active=True,
    )
    db.add(acct)
    db.flush()
    asset = Asset(
        user_id=profile.user_id,
        name=f"{CANARY_A}-FK-ASSET",
        asset_class="equity",
        current_value=200.0,
        invested_value=200.0,
        held_in_account_id=acct.id,
    )
    db.add(asset)
    db.commit()
    db.refresh(asset)
    asset_id = asset.id
    assert asset.held_in_account_id == acct.id

    db.delete(acct)
    db.commit()
    db.expire_all()

    remaining = db.query(Asset).filter(Asset.id == asset_id).one()
    assert remaining.held_in_account_id is None

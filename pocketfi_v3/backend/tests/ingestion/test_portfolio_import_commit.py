"""Portfolio holdings import commit — identity, account isolation, idempotency."""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy.orm import Session

from app.models.finance import Account, Asset
from app.models.import_intelligence import PortfolioImportCommit
from app.services.ingestion.instrument_identity import match_holding_to_asset, norm_isin
from app.services.ingestion.portfolio_import_commit_service import (
    PortfolioImportCommitError,
    commit_portfolio_holdings_import,
    import_fingerprint,
)
from tests.conftest import _postgres_reachable, create_test_profile

requires_postgres = pytest.mark.skipif(
    not _postgres_reachable(),
    reason="PostgreSQL not reachable",
)


def _broker_account(db: Session, user_id: str, name: str = "Zerodha") -> Account:
    acc = Account(user_id=user_id, name=name, type="broker", balance=0, currency="INR")
    db.add(acc)
    db.commit()
    db.refresh(acc)
    return acc


def _holding_row(**kwargs):
    base = {
        "instrument_name": "RELIANCE",
        "symbol": "RELIANCE",
        "isin": "INE002A01018",
        "quantity": 10,
        "average_cost": 2200,
        "current_price": 2450,
        "current_value": 24500,
        "asset_class": "Equity",
        "currency": "INR",
        "row_number": 2,
        "requires_review": False,
        "import_action": "CREATE",
    }
    base.update(kwargs)
    return base


@requires_postgres
def test_create_by_isin_and_reimport_idempotent(db: Session):
    profile = create_test_profile(db)
    user_id = profile.user_id
    acc = _broker_account(db, user_id)
    row = _holding_row()
    idem = f"test-{uuid.uuid4().hex}"

    r1 = commit_portfolio_holdings_import(
        db,
        user_id,
        account_id=str(acc.id),
        account_confirmed=True,
        holdings=[row],
        idempotency_key=idem,
    )
    assert r1["stats"]["created"] == 1

    assets = db.query(Asset).filter(Asset.user_id == user_id, Asset.held_in_account_id == acc.id).all()
    assert len(assets) == 1
    assert norm_isin(assets[0].isin or "") == "INE002A01018"

    r2 = commit_portfolio_holdings_import(
        db,
        user_id,
        account_id=str(acc.id),
        account_confirmed=True,
        holdings=[row],
        idempotency_key=idem,
    )
    assert r2["stats"]["created"] == 1
    assert db.query(Asset).filter(Asset.user_id == user_id, Asset.held_in_account_id == acc.id).count() == 1


@requires_postgres
def test_update_by_isin(db: Session):
    profile = create_test_profile(db)
    user_id = profile.user_id
    acc = _broker_account(db, user_id)
    row = _holding_row()
    commit_portfolio_holdings_import(
        db,
        user_id,
        account_id=str(acc.id),
        account_confirmed=True,
        holdings=[row],
        idempotency_key=f"k1-{uuid.uuid4().hex}",
    )
    row2 = _holding_row(current_value=25000, quantity=10, import_action="UPDATE")
    r = commit_portfolio_holdings_import(
        db,
        user_id,
        account_id=str(acc.id),
        account_confirmed=True,
        holdings=[row2],
        idempotency_key=f"k2-{uuid.uuid4().hex}",
    )
    assert r["stats"]["updated"] == 1
    asset = db.query(Asset).filter(Asset.user_id == user_id).one()
    assert float(asset.current_value) == 25000


@requires_postgres
def test_same_symbol_isolated_per_account(db: Session):
    profile = create_test_profile(db)
    user_id = profile.user_id
    acc1 = _broker_account(db, user_id, "Zerodha")
    acc2 = _broker_account(db, user_id, "Groww")
    row = _holding_row()

    commit_portfolio_holdings_import(
        db,
        user_id,
        account_id=str(acc1.id),
        account_confirmed=True,
        holdings=[row],
        idempotency_key=f"a-{uuid.uuid4().hex}",
    )
    commit_portfolio_holdings_import(
        db,
        user_id,
        account_id=str(acc2.id),
        account_confirmed=True,
        holdings=[row],
        idempotency_key=f"b-{uuid.uuid4().hex}",
    )
    assert db.query(Asset).filter(Asset.user_id == user_id).count() == 2


@requires_postgres
def test_cross_user_account_rejected(db: Session):
    p1 = create_test_profile(db)
    p2 = create_test_profile(db)
    acc = _broker_account(db, p2.user_id)
    with pytest.raises(PortfolioImportCommitError) as exc:
        commit_portfolio_holdings_import(
            db,
            p1.user_id,
            account_id=str(acc.id),
            account_confirmed=True,
            holdings=[_holding_row()],
            idempotency_key=f"x-{uuid.uuid4().hex}",
        )
    assert exc.value.code == "account_ownership"


@requires_postgres
def test_review_row_rejected_without_skip(db: Session):
    profile = create_test_profile(db)
    user_id = profile.user_id
    acc = _broker_account(db, user_id)
    row = _holding_row(requires_review=True, import_action="REVIEW")
    r = commit_portfolio_holdings_import(
        db,
        user_id,
        account_id=str(acc.id),
        account_confirmed=True,
        holdings=[row],
        idempotency_key=f"r-{uuid.uuid4().hex}",
    )
    assert r["stats"]["review_rejected"] == 1
    assert r["stats"]["created"] == 0


def test_symbol_fallback_unit():
    assets = []
    a = Asset(
        user_id="u",
        name="INFY",
        asset_class="Equity",
        current_value=100,
        invested_value=100,
        symbol="INFY",
    )
    assets.append(a)
    hit, reason = match_holding_to_asset(assets, isin="", symbol="INFY", instrument_name="Infosys")
    assert hit is a
    assert reason == "symbol"


def test_fingerprint_stable():
    fp1 = import_fingerprint(user_id="u", account_id="a", holdings=[{"isin": "X", "symbol": "Y", "row_number": 1, "quantity": 1, "current_value": 1}])
    fp2 = import_fingerprint(user_id="u", account_id="a", holdings=[{"isin": "X", "symbol": "Y", "row_number": 1, "quantity": 1, "current_value": 1}])
    assert fp1 == fp2

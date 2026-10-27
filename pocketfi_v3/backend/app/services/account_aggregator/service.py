"""Account Aggregator (AA) Service: Consent Lifecycle, FI Ingestion, and Deduplication."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone, timedelta
from typing import Any

from sqlalchemy.orm import Session

from app.models.account_aggregator import (
    AAConsentHandle,
    AADataSession,
    AATransactionProvenance,
)
from app.models.finance import Account, Transaction
from app.services.account_aggregator.provider import AAProviderInterface, SandboxAAProvider
from app.services.ledger_audit_service import log_audit_event, reconcile_user_balances

_provider: AAProviderInterface = SandboxAAProvider()


def _mark_aa_accounts_reauth(db: Session, user_id: str, *, needs_reauth: bool) -> None:
    accounts = (
        db.query(Account)
        .filter(Account.user_id == user_id, Account.sync_source == "aa")
        .all()
    )
    for acc in accounts:
        acc.needs_reauth = needs_reauth


def _touch_aa_account_sync(
    db: Session,
    account: Account,
    *,
    consent_id: str,
    synced_at: datetime,
) -> None:
    account.sync_source = "aa"
    account.aa_consent_id = consent_id
    account.last_synced_at = synced_at
    account.needs_reauth = False


def get_aa_provider() -> AAProviderInterface:
    return _provider


def set_aa_provider(provider: AAProviderInterface) -> None:
    global _provider
    _provider = provider


def initiate_user_consent(
    db: Session,
    *,
    user_id: str,
    vpa: str,
    fip_ids: list[str] | None = None,
    fi_types: list[str] | None = None,
    fetch_frequency: str = "DAILY",
) -> dict[str, Any]:
    """Initiates an AA consent request and stores the consent handle."""
    provider = get_aa_provider()
    fips = fip_ids or ["HDFC_BANK", "ICICI_BANK", "SBI"]
    types = fi_types or ["DEPOSIT", "TERM_DEPOSIT", "MUTUAL_FUNDS"]
    now = datetime.now(timezone.utc)
    from_date = now - timedelta(days=90)
    to_date = now

    res = provider.initiate_consent(
        user_id=user_id,
        vpa=vpa,
        fip_ids=fips,
        fi_types=types,
        from_date=from_date,
        to_date=to_date,
    )

    handle = AAConsentHandle(
        user_id=user_id,
        consent_handle=res["consent_handle"],
        consent_id=res.get("consent_id"),
        status=res.get("status", "PENDING"),
        fip_ids=",".join(fips),
        fi_types=",".join(types),
        fetch_frequency=fetch_frequency,
        data_filter_from=from_date,
        data_filter_to=to_date,
        consent_expiry=now + timedelta(days=365),
    )
    db.add(handle)

    log_audit_event(
        db=db,
        user_id=user_id,
        entity_type="aa_consent",
        action="INITIATE",
        actor="user",
        source="account_aggregator",
        payload={"consent_handle": handle.consent_handle, "vpa": vpa, "fips": fips},
    )
    db.commit()
    db.refresh(handle)

    return {
        "id": handle.id,
        "consent_handle": handle.consent_handle,
        "status": handle.status,
        "redirect_url": res.get("redirect_url"),
        "consent_expiry": handle.consent_expiry.isoformat() if handle.consent_expiry else None,
    }


def sync_consent_status(db: Session, *, user_id: str, consent_handle: str) -> dict[str, Any]:
    """Queries provider for updated consent state (e.g. from PENDING to ACTIVE)."""
    handle = (
        db.query(AAConsentHandle)
        .filter(AAConsentHandle.user_id == user_id, AAConsentHandle.consent_handle == consent_handle)
        .first()
    )
    if not handle:
        raise ValueError(f"Consent handle {consent_handle} not found for user {user_id}")

    provider = get_aa_provider()
    status_resp = provider.get_consent_status(consent_handle)
    new_status = status_resp.get("status", handle.status)
    new_consent_id = status_resp.get("consent_id", handle.consent_id)

    if handle.status != new_status or handle.consent_id != new_consent_id:
        handle.status = new_status
        if new_consent_id:
            handle.consent_id = new_consent_id

        log_audit_event(
            db=db,
            user_id=user_id,
            entity_type="aa_consent",
            action="STATUS_UPDATE",
            actor="account_aggregator",
            source="account_aggregator",
            payload={"consent_handle": consent_handle, "new_status": new_status, "consent_id": new_consent_id},
        )
        if new_status in {"REVOKED", "EXPIRED", "REJECTED"}:
            _mark_aa_accounts_reauth(db, user_id, needs_reauth=True)
        elif new_status in {"ACTIVE", "SUCCESS"}:
            _mark_aa_accounts_reauth(db, user_id, needs_reauth=False)
        db.commit()
        db.refresh(handle)

    return {
        "id": handle.id,
        "consent_handle": handle.consent_handle,
        "consent_id": handle.consent_id,
        "status": handle.status,
        "fip_ids": handle.fip_ids.split(","),
        "fi_types": handle.fi_types.split(","),
        "updated_at": handle.updated_at.isoformat(),
    }


def list_user_consents(db: Session, user_id: str) -> list[dict[str, Any]]:
    consents = (
        db.query(AAConsentHandle)
        .filter(AAConsentHandle.user_id == user_id)
        .order_by(AAConsentHandle.created_at.desc())
        .all()
    )
    return [
        {
            "id": c.id,
            "consent_handle": c.consent_handle,
            "consent_id": c.consent_id,
            "status": c.status,
            "fip_ids": c.fip_ids.split(",") if c.fip_ids else [],
            "fi_types": c.fi_types.split(",") if c.fi_types else [],
            "fetch_frequency": c.fetch_frequency,
            "consent_expiry": c.consent_expiry.isoformat() if c.consent_expiry else None,
            "created_at": c.created_at.isoformat(),
        }
        for c in consents
    ]


def revoke_user_consent(db: Session, *, user_id: str, consent_id: str) -> dict[str, Any]:
    """Revokes consent both locally and with the AA provider."""
    handle = (
        db.query(AAConsentHandle)
        .filter(AAConsentHandle.user_id == user_id, AAConsentHandle.consent_id == consent_id)
        .first()
    )
    if not handle:
        raise ValueError(f"Consent ID {consent_id} not found for user {user_id}")

    provider = get_aa_provider()
    provider.revoke_consent(consent_id)

    handle.status = "REVOKED"
    log_audit_event(
        db=db,
        user_id=user_id,
        entity_type="aa_consent",
        action="REVOKE",
        actor="user",
        source="account_aggregator",
        payload={"consent_id": consent_id},
    )
    db.commit()
    db.refresh(handle)

    return {"consent_id": consent_id, "status": "REVOKED", "revoked_at": datetime.now(timezone.utc).isoformat()}


def fetch_and_ingest_fi_data(
    db: Session,
    *,
    user_id: str,
    consent_id: str,
) -> dict[str, Any]:
    """Fetches FI data for an approved consent and ingests deduplicated transactions."""
    handle = (
        db.query(AAConsentHandle)
        .filter(
            AAConsentHandle.user_id == user_id,
            AAConsentHandle.consent_id == consent_id,
        )
        .first()
    )
    if not handle:
        raise ValueError(f"Consent {consent_id} not found")
    if handle.status not in {"ACTIVE", "SUCCESS"}:
        raise ValueError(f"Consent {consent_id} is not active (current status: {handle.status})")

    session_id = f"aa_sess_{uuid.uuid4().hex[:12]}"
    session_record = AADataSession(
        user_id=user_id,
        consent_id=consent_id,
        session_id=session_id,
        status="INITIATED",
    )
    db.add(session_record)
    db.commit()

    provider = get_aa_provider()
    try:
        fi_accounts = provider.fetch_fi_data(consent_id, session_id)
    except Exception as e:
        session_record.status = "FAILED"
        session_record.error_message = str(e)
        db.commit()
        raise

    ingested_count = 0
    duplicate_count = 0

    for fi_acc in fi_accounts:
        fip_id = fi_acc.get("fip_id", "UNKNOWN_BANK")
        masked_num = fi_acc.get("account_number_masked", "XXXX-XXXX-0000")
        fi_type = fi_acc.get("fi_type", "DEPOSIT")
        
        # Ensure or locate linked Account
        acc_name = f"{fip_id.replace('_', ' ').title()} ({masked_num[-4:]})"
        account = (
            db.query(Account)
            .filter(Account.user_id == user_id, Account.name == acc_name)
            .first()
        )
        if not account:
            account = Account(
                user_id=user_id,
                name=acc_name,
                type="bank",
                currency="INR",
                balance=0.0,
                is_active=True,
            )
            db.add(account)
            db.flush()

        synced_at = datetime.now(timezone.utc)
        _touch_aa_account_sync(db, account, consent_id=consent_id, synced_at=synced_at)

        for txn_data in fi_acc.get("transactions", []):
            ref_id = txn_data["source_reference_id"]
            
            # Check provenance table for deduplication
            existing_prov = (
                db.query(AATransactionProvenance)
                .filter(AATransactionProvenance.source_reference_id == ref_id)
                .first()
            )
            if existing_prov:
                duplicate_count += 1
                continue

            # Parse and insert transaction
            txn_date = datetime.strptime(txn_data["date"], "%Y-%m-%d").date()
            txn = Transaction(
                user_id=user_id,
                account_id=account.id,
                transaction_date=txn_date,
                amount=float(txn_data["amount"]),
                type=txn_data["type"],
                category=txn_data.get("category", "Miscellaneous"),
                description=txn_data.get("description", f"AA Import from {fip_id}"),
            )
            db.add(txn)
            db.flush()

            # Record provenance mapping
            prov = AATransactionProvenance(
                user_id=user_id,
                transaction_id=str(txn.id),
                aa_session_id=session_id,
                fip_id=fip_id,
                account_masked_number=masked_num,
                fi_type=fi_type,
                source_reference_id=ref_id,
            )
            db.add(prov)

            log_audit_event(
                db=db,
                user_id=user_id,
                entity_type="transaction",
                entity_id=txn.id,
                action="AA_INGEST",
                actor="account_aggregator",
                source="account_aggregator",
                payload={
                    "source_reference_id": ref_id,
                    "fip_id": fip_id,
                    "amount": float(txn.amount),
                    "type": txn.type,
                },
            )
            ingested_count += 1

    session_record.status = "PROCESSED"
    session_record.records_count = ingested_count
    session_record.fetched_at = datetime.now(timezone.utc)
    db.commit()

    # Reconcile user balances after ingestion
    reconcile_user_balances(db, user_id=user_id, auto_fix=True)

    aa_accounts = (
        db.query(Account)
        .filter(Account.user_id == user_id, Account.sync_source == "aa", Account.aa_consent_id == consent_id)
        .all()
    )
    for acc in aa_accounts:
        if ingested_count == 0 and duplicate_count > 0:
            acc.last_synced_at = session_record.fetched_at
        acc.needs_reauth = False
    db.commit()

    return {
        "session_id": session_id,
        "status": "PROCESSED",
        "ingested_count": ingested_count,
        "duplicate_count": duplicate_count,
        "fetched_at": session_record.fetched_at.isoformat(),
    }

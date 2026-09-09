import hashlib
import hmac
import pytest
from datetime import datetime, timezone
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.models.account_aggregator import (
    AAConsentHandle,
    AADataSession,
    AATransactionProvenance,
)
from app.models.finance import Account, Transaction, LedgerAuditEvent
from app.services.account_aggregator.provider import SandboxAAProvider
from app.services.account_aggregator.service import (
    get_aa_provider,
    initiate_user_consent,
    sync_consent_status,
    list_user_consents,
    revoke_user_consent,
    fetch_and_ingest_fi_data,
)


@pytest.fixture
def db_session():
    engine = create_engine("sqlite:///:memory:", echo=False)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine)
    session = Session()
    yield session
    session.close()


def test_consent_initiation_and_status_sync(db_session):
    user_id = "user_aa_test_1"
    vpa = "rohit@finvu"

    res = initiate_user_consent(
        db_session,
        user_id=user_id,
        vpa=vpa,
        fip_ids=["HDFC_BANK", "ICICI_BANK"],
    )

    assert "consent_handle" in res
    assert res["status"] in {"PENDING", "SUCCESS"}
    assert "redirect_url" in res

    # Verify stored in DB
    handle = (
        db_session.query(AAConsentHandle)
        .filter(AAConsentHandle.user_id == user_id, AAConsentHandle.consent_handle == res["consent_handle"])
        .first()
    )
    assert handle is not None
    assert "HDFC_BANK" in handle.fip_ids

    # Sync status
    sync_res = sync_consent_status(db_session, user_id=user_id, consent_handle=res["consent_handle"])
    assert sync_res["status"] == "ACTIVE"
    assert sync_res["consent_id"] is not None

    # Verify audit event was logged
    audit_events = (
        db_session.query(LedgerAuditEvent)
        .filter(LedgerAuditEvent.user_id == user_id, LedgerAuditEvent.entity_type == "aa_consent")
        .all()
    )
    assert len(audit_events) >= 2  # INITIATE + STATUS_UPDATE


def test_consent_revocation(db_session):
    user_id = "user_aa_test_2"
    vpa = "priya@onemoney"

    init_res = initiate_user_consent(db_session, user_id=user_id, vpa=vpa)
    sync_res = sync_consent_status(db_session, user_id=user_id, consent_handle=init_res["consent_handle"])
    consent_id = sync_res["consent_id"]

    revoke_res = revoke_user_consent(db_session, user_id=user_id, consent_id=consent_id)
    assert revoke_res["status"] == "REVOKED"

    handle = db_session.query(AAConsentHandle).filter(AAConsentHandle.consent_id == consent_id).first()
    assert handle.status == "REVOKED"

    # Attempting to fetch data on revoked consent must fail
    with pytest.raises(ValueError, match="is not active"):
        fetch_and_ingest_fi_data(db_session, user_id=user_id, consent_id=consent_id)


def test_fi_data_fetch_and_deduplication(db_session):
    user_id = "user_aa_test_3"
    vpa = "vikram@setu"

    init_res = initiate_user_consent(db_session, user_id=user_id, vpa=vpa)
    sync_res = sync_consent_status(db_session, user_id=user_id, consent_handle=init_res["consent_handle"])
    consent_id = sync_res["consent_id"]

    # First fetch: should ingest transactions
    fetch_1 = fetch_and_ingest_fi_data(db_session, user_id=user_id, consent_id=consent_id)
    assert fetch_1["status"] == "PROCESSED"
    assert fetch_1["ingested_count"] > 0
    assert fetch_1["duplicate_count"] == 0

    first_tx_count = db_session.query(Transaction).filter(Transaction.user_id == user_id).count()
    first_prov_count = db_session.query(AATransactionProvenance).filter(AATransactionProvenance.user_id == user_id).count()
    assert first_tx_count == fetch_1["ingested_count"]
    assert first_prov_count == fetch_1["ingested_count"]

    # Re-running fetch for the same period/records: must deduplicate and NOT create duplicates
    fetch_2 = fetch_and_ingest_fi_data(db_session, user_id=user_id, consent_id=consent_id)
    assert fetch_2["status"] == "PROCESSED"
    assert fetch_2["ingested_count"] == 0
    assert fetch_2["duplicate_count"] == first_tx_count

    second_tx_count = db_session.query(Transaction).filter(Transaction.user_id == user_id).count()
    assert second_tx_count == first_tx_count, "Duplicate transactions were incorrectly created!"


def test_webhook_signature_verification():
    provider = SandboxAAProvider(webhook_secret="test_secret_key_456")
    payload = b'{"event_type":"CONSENT_STATUS_UPDATE","consent_handle":"aa_hndl_123","status":"ACTIVE"}'
    
    # Correct signature
    valid_sig = hmac.new(b"test_secret_key_456", payload, hashlib.sha256).hexdigest()
    assert provider.verify_webhook_signature(payload, valid_sig, "test_secret_key_456") is True

    # Tampered signature
    assert provider.verify_webhook_signature(payload, "invalid_sig_abc", "test_secret_key_456") is False

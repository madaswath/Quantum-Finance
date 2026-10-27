"""Account Aggregator Provider Interface and Sandbox Provider."""

from __future__ import annotations

import abc
import hashlib
import hmac
import uuid
from datetime import datetime, timezone, timedelta
from typing import Any


class AAProviderInterface(abc.ABC):
    """Abstract provider interface for ReBIT-compliant Account Aggregator integrations."""

    @abc.abstractmethod
    def initiate_consent(
        self,
        *,
        user_id: str,
        vpa: str,
        fip_ids: list[str],
        fi_types: list[str],
        from_date: datetime,
        to_date: datetime,
    ) -> dict[str, Any]:
        """Initiates a consent request with the AA."""
        pass

    @abc.abstractmethod
    def get_consent_status(self, consent_handle: str) -> dict[str, Any]:
        """Queries the current status of a consent handle."""
        pass

    @abc.abstractmethod
    def revoke_consent(self, consent_id: str) -> dict[str, Any]:
        """Revokes an active consent."""
        pass

    @abc.abstractmethod
    def fetch_fi_data(self, consent_id: str, session_id: str) -> list[dict[str, Any]]:
        """Fetches Financial Information (FI) data for an approved consent session."""
        pass

    @abc.abstractmethod
    def verify_webhook_signature(self, payload_bytes: bytes, signature: str, secret: str) -> bool:
        """Verifies HMAC SHA-256 webhook signature from the AA provider."""
        pass


class SandboxAAProvider(AAProviderInterface):
    """Deterministic Sandbox AA Provider for testing and local simulation."""

    def __init__(self, webhook_secret: str = "aa_sandbox_secret_key_123"):
        self.webhook_secret = webhook_secret

    def initiate_consent(
        self,
        *,
        user_id: str,
        vpa: str,
        fip_ids: list[str],
        fi_types: list[str],
        from_date: datetime,
        to_date: datetime,
    ) -> dict[str, Any]:
        handle = f"aa_hndl_{uuid.uuid4().hex[:12]}"
        consent_id = f"aa_cst_{uuid.uuid4().hex[:12]}"
        redirect_url = f"https://sandbox-aa.pocketfi.io/consent/authorize?handle={handle}&vpa={vpa}"
        return {
            "status": "SUCCESS",
            "consent_handle": handle,
            "consent_id": consent_id,
            "redirect_url": redirect_url,
            "expires_at": (datetime.now(timezone.utc) + timedelta(days=365)).isoformat(),
        }

    def get_consent_status(self, consent_handle: str) -> dict[str, Any]:
        # In sandbox, handles are auto-approved to ACTIVE
        return {
            "status": "ACTIVE",
            "consent_handle": consent_handle,
            "consent_id": f"cst_{consent_handle.replace('aa_hndl_', '')}",
            "fips": ["HDFC_BANK", "ICICI_BANK"],
            "fi_types": ["DEPOSIT", "MUTUAL_FUNDS"],
            "signed_at": datetime.now(timezone.utc).isoformat(),
        }

    def revoke_consent(self, consent_id: str) -> dict[str, Any]:
        return {
            "status": "REVOKED",
            "consent_id": consent_id,
            "revoked_at": datetime.now(timezone.utc).isoformat(),
        }

    def fetch_fi_data(self, consent_id: str, session_id: str) -> list[dict[str, Any]]:
        """Returns realistic mock financial records for HDFC and ICICI accounts."""
        today = datetime.now(timezone.utc).date()
        return [
            {
                "fip_id": "HDFC_BANK",
                "account_number_masked": "XXXX-XXXX-4921",
                "account_type": "SAVINGS",
                "fi_type": "DEPOSIT",
                "transactions": [
                    {
                        "source_reference_id": f"AA_TXN_HDFC_001_{session_id[:6]}",
                        "date": today.isoformat(),
                        "amount": 75000.0,
                        "type": "income",
                        "category": "Salary",
                        "description": "TechCorp Salary Sept 2026",
                    },
                    {
                        "source_reference_id": f"AA_TXN_HDFC_002_{session_id[:6]}",
                        "date": today.isoformat(),
                        "amount": 3450.0,
                        "type": "expense",
                        "category": "Groceries & Essentials",
                        "description": "Nature's Basket Supermarket",
                    },
                ],
            },
            {
                "fip_id": "ICICI_BANK",
                "account_number_masked": "XXXX-XXXX-8812",
                "account_type": "CURRENT",
                "fi_type": "DEPOSIT",
                "transactions": [
                    {
                        "source_reference_id": f"AA_TXN_ICICI_001_{session_id[:6]}",
                        "date": today.isoformat(),
                        "amount": 1200.0,
                        "type": "expense",
                        "category": "Food & Dining",
                        "description": "Starbucks Coffee Mumbai",
                    }
                ],
            },
        ]

    def verify_webhook_signature(self, payload_bytes: bytes, signature: str, secret: str | None = None) -> bool:
        sec = secret or self.webhook_secret
        expected = hmac.new(sec.encode("utf-8"), payload_bytes, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, signature)

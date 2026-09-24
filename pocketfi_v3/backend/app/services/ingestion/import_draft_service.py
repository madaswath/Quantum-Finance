"""TransactionDraft linkage for import rows that need explicit review."""

from __future__ import annotations

import hashlib
import json
import uuid
from typing import Any

from sqlalchemy.orm import Session

from app.models.import_intelligence import TransactionDraft


def preview_row_needs_draft(row: dict[str, Any]) -> bool:
    nature = row.get("nature") or {}
    if nature.get("requires_review"):
        return True
    tax = row.get("taxonomy_classification") or {}
    if tax.get("requires_review"):
        return True
    cat = row.get("category_assignment") or {}
    if cat.get("requires_review"):
        return True
    return False


def _draft_fingerprint(*, user_id: str, row: dict[str, Any]) -> str:
    blob = "|".join(
        [
            user_id,
            str(row.get("date") or ""),
            str(row.get("source") or ""),
            f"{float(row.get('amount') or 0):.2f}",
            str(row.get("merchant") or "").strip().lower()[:96],
        ]
    )
    return hashlib.sha256(blob.encode()).hexdigest()[:48]


def _review_reasons(row: dict[str, Any]) -> list[str]:
    reasons: list[str] = []
    nature = row.get("nature") or {}
    if nature.get("requires_review"):
        reasons.append("transaction_nature")
    tax = row.get("taxonomy_classification") or {}
    if tax.get("requires_review"):
        reasons.append("taxonomy")
    cat = row.get("category_assignment") or {}
    if cat.get("requires_review"):
        reasons.append("category")
    return reasons


def sync_import_preview_drafts(db: Session, *, user_id: str, preview_rows: list[dict[str, Any]]) -> None:
    """Upsert pending drafts for uncertain import preview rows (clean rows stay ephemeral)."""
    for row in preview_rows:
        if not preview_row_needs_draft(row):
            continue
        fingerprint = _draft_fingerprint(user_id=user_id, row=row)
        existing = (
            db.query(TransactionDraft)
            .filter(
                TransactionDraft.user_id == user_id,
                TransactionDraft.fingerprint == fingerprint,
                TransactionDraft.status == "pending",
            )
            .first()
        )
        payload = {k: v for k, v in row.items() if not str(k).startswith("_")}
        reasons = _review_reasons(row)
        if existing:
            existing.payload_json = json.dumps(payload)
            existing.review_reasons_json = json.dumps(reasons)
            row["draft_id"] = str(existing.id)
            continue
        draft = TransactionDraft(
            user_id=user_id,
            source="import_preview",
            status="pending",
            fingerprint=fingerprint,
            payload_json=json.dumps(payload),
            review_reasons_json=json.dumps(reasons),
        )
        db.add(draft)
        db.flush()
        row["draft_id"] = str(draft.id)
    db.commit()


def mark_import_draft_committed(
    db: Session,
    *,
    user_id: str,
    draft_id: str | None,
    transaction_id: uuid.UUID,
) -> None:
    if not draft_id:
        return
    try:
        parsed = uuid.UUID(str(draft_id))
    except ValueError:
        return
    draft = (
        db.query(TransactionDraft)
        .filter(TransactionDraft.id == parsed, TransactionDraft.user_id == user_id)
        .first()
    )
    if not draft:
        return
    draft.status = "committed"
    draft.transaction_id = transaction_id
    db.add(draft)

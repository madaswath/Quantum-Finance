"""Batch Jev analyzer — categorize many import rows in one structured call per chunk."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from typing import Any

from sqlalchemy.orm import Session

from app.core.config import settings
from app.services.ingestion.jev_category_classify import _allowed_taxonomy_choices
from app.services.ingestion.jev_category_classify import _pair_choice_key, _taxonomy_criteria
from app.services.ingestion.jev_client import jev_choice_answer, jev_confidence_to_band, jev_configured, jev_systemone_sync
from app.services.ingestion.privacy_sanitize import sanitize_sample_cell
from app.services.ingestion.taxonomy_user_context import build_user_taxonomy_context, finalize_taxonomy_pair
from app.services.ingestion.taxonomy_types import TaxonomyClassification

logger = logging.getLogger("pocketfi.import.jev_batch")

def batch_analyzer_enabled() -> bool:
    return bool(getattr(settings, "IMPORT_JEV_BATCH_ENABLED", True)) and jev_configured()


def batch_chunk_size() -> int:
    raw = getattr(settings, "IMPORT_JEV_BATCH_CHUNK_SIZE", 40)
    try:
        return max(5, min(60, int(raw)))
    except (TypeError, ValueError):
        return 40


@dataclass
class BatchRowInput:
    row_id: int
    note: str
    account: str
    direction: str
    amount: float
    raw_category: str
    raw_subcategory: str
    category_type: str  # expense | income


@dataclass
class BatchRowDecision:
    row_id: int
    taxonomy: TaxonomyClassification | None
    transaction_type: str | None
    requires_review: bool


def analyze_import_rows_batch(
    db: Session,
    user_id: str,
    rows: list[BatchRowInput],
) -> dict[int, BatchRowDecision]:
    if not rows or not batch_analyzer_enabled() or not jev_configured():
        return {}

    by_type: dict[str, list[BatchRowInput]] = {}
    for row in rows:
        by_type.setdefault(row.category_type, []).append(row)

    decisions: dict[int, BatchRowDecision] = {}
    chunk_size = batch_chunk_size()

    for category_type, typed_rows in by_type.items():
        ctx = build_user_taxonomy_context(db, user_id, category_type=category_type)
        allowed = _allowed_taxonomy_choices(db, user_id, category_type=category_type)
        if not allowed:
            continue

        for offset in range(0, len(typed_rows), chunk_size):
            chunk = typed_rows[offset : offset + chunk_size]
            payload_rows = [
                {
                    "row_id": r.row_id,
                    "note": sanitize_sample_cell(r.note),
                    "account": sanitize_sample_cell(r.account),
                    "direction": r.direction,
                    "amount_inr": round(float(r.amount), 2),
                    "file_category": sanitize_sample_cell(r.raw_category),
                    "file_subcategory": sanitize_sample_cell(r.raw_subcategory),
                }
                for r in chunk
            ]
            allowed_slice = allowed[:120]
            pair_keys = {_pair_choice_key(p): p for p in allowed_slice}
            payload = {
                "category_type": category_type,
                "allowed_pairs": allowed_slice,
                "rows": payload_rows,
            }
            questions: dict[str, Any] = {}
            for row in chunk:
                questions[f"row_{row.row_id}_pair"] = {
                    "type": "choice",
                    "instructions": f"Pick category/subcategory for import row {row.row_id}.",
                    "criteria": _taxonomy_criteria(allowed_slice),
                }
                questions[f"row_{row.row_id}_txtype"] = {
                    "type": "choice",
                    "instructions": f"Transaction type for row {row.row_id}.",
                    "criteria": {
                        "income": "Money received",
                        "expense": "Money spent",
                        "transfer": "Transfer between own accounts",
                    },
                }
            try:
                response = jev_systemone_sync(
                    state=json.dumps(payload, separators=(",", ":")),
                    questions=questions,
                )
                if not response:
                    continue
            except Exception as exc:
                logger.info("jev batch analyzer skipped: %s", type(exc).__name__)
                continue

            for row in chunk:
                pair_choice, pair_conf = jev_choice_answer(response, f"row_{row.row_id}_pair")
                tx_choice, _tx_conf = jev_choice_answer(response, f"row_{row.row_id}_txtype")
                match = pair_keys.get(str(pair_choice or "").strip())
                conf = jev_confidence_to_band(pair_conf)
                tx_type = str(tx_choice or "").strip().lower()
                if tx_type not in ("income", "expense", "transfer"):
                    tx_type = None
                if not match:
                    decisions[row.row_id] = BatchRowDecision(
                        row_id=row.row_id,
                        taxonomy=None,
                        transaction_type=tx_type,
                        requires_review=True,
                    )
                    continue
                tax = finalize_taxonomy_pair(
                    ctx,
                    category_key=match["category_id"],
                    subcategory=match["subcategory"],
                    classification_source="jev_batch",
                    confidence=conf,  # type: ignore[arg-type]
                    evidence=["jev_batch_analyzer"],
                    requires_review=conf in ("LOW", "REVIEW_REQUIRED"),
                )
                decisions[row.row_id] = BatchRowDecision(
                    row_id=row.row_id,
                    taxonomy=tax,
                    transaction_type=tx_type,
                    requires_review=tax.requires_review,
                )

    return decisions

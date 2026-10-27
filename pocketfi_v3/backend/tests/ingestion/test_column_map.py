"""Stage 3 — intelligent column mapping + Jev fallback."""

from __future__ import annotations

import json

import pytest

from app.services.ingestion import column_map as column_map_module
from app.services.ingestion.column_map import resolve_column_mapping
from app.services.ingestion.column_semantics import ColumnMappingEntry, ColumnSemantic
from app.services.ingestion.deterministic_column_map import map_columns_deterministic
from app.services.ingestion import jev_column_map
from app.services.ingestion.privacy_sanitize import sanitize_header_label, sanitize_sample_cell


def test_known_headers_no_jev_call(monkeypatch):
    called = {"n": 0}

    def _fake_jev(**kwargs):
        called["n"] += 1
        return {}, True

    monkeypatch.setattr(column_map_module.jev_module, "classify_ambiguous_columns_with_jev", _fake_jev)
    headers = ["Date", "Narration", "Debit", "Credit", "Balance"]
    result = resolve_column_mapping(headers=headers, institution_hints=["HDFC Bank"])
    assert result.index_for(ColumnSemantic.DATE) >= 0
    assert result.index_for(ColumnSemantic.DEBIT) >= 0
    assert called["n"] == 0
    assert result.jev_used is False


def test_unknown_headers_jev_fallback(monkeypatch):
    def _fake_jev(**kwargs):
        entries = {
            0: ColumnMappingEntry(
                index=0,
                header="Booking",
                semantic=ColumnSemantic.DATE,
                source="jev",
                confidence="MEDIUM",
                requires_review=False,
                evidence=["jev_structured"],
            ),
            2: ColumnMappingEntry(
                index=2,
                header="Movement",
                semantic=ColumnSemantic.AMOUNT,
                source="jev",
                confidence="MEDIUM",
                requires_review=False,
                evidence=["jev_structured"],
            ),
        }
        return entries, True

    monkeypatch.setattr(column_map_module.jev_module, "classify_ambiguous_columns_with_jev", _fake_jev)
    headers = ["Booking", "Operation", "Movement", "Sign"]
    result = resolve_column_mapping(headers=headers)
    assert result.jev_used is True
    assert result.index_for(ColumnSemantic.DATE) == 0
    assert result.index_for(ColumnSemantic.AMOUNT) == 2


def test_malformed_jev_response(monkeypatch):
    def _bad_llm(**_kwargs):
        return "not json at all"

    monkeypatch.setattr(jev_column_map, "jev_systemone_sync", lambda **_kwargs: None)
    monkeypatch.setattr(jev_column_map, "jev_column_mapping_enabled", lambda: True)
    from app.core import config

    monkeypatch.setattr(config.settings, "JEV_API_KEY", "jv_test_key", raising=False)
    headers = ["Booking", "Operation", "Movement"]
    result = resolve_column_mapping(headers=headers)
    assert result.jev_used is False
    assert result.requires_manual_mapping is True


def test_jev_disabled(monkeypatch):
    called = {"n": 0}

    def _fake_jev(**kwargs):
        called["n"] += 1
        return {}, True

    monkeypatch.setattr(column_map_module.jev_module, "classify_ambiguous_columns_with_jev", _fake_jev)
    monkeypatch.setattr(column_map_module.jev_module, "jev_column_mapping_enabled", lambda: False)
    headers = ["Booking", "Operation", "Movement"]
    result = resolve_column_mapping(headers=headers)
    assert called["n"] == 0
    assert result.requires_manual_mapping is True


def test_unsupported_semantic_becomes_unknown(monkeypatch):
    def _llm(**_kwargs):
        return {
            "answers": {
                "col_0": {"type": "choice", "choice": "NOT_A_REAL_FIELD", "confidence": 0.9},
                "col_1": {"type": "choice", "choice": "UNKNOWN", "confidence": 0.5},
                "col_2": {"type": "choice", "choice": "UNKNOWN", "confidence": 0.5},
            }
        }

    monkeypatch.setattr(jev_column_map, "jev_systemone_sync", _llm)
    monkeypatch.setattr(jev_column_map, "jev_column_mapping_enabled", lambda: True)
    from app.core import config

    monkeypatch.setattr(config.settings, "JEV_API_KEY", "jv_test_key", raising=False)
    entries, used = jev_column_map.classify_ambiguous_columns_with_jev(
        headers=["Booking", "Operation", "Movement"],
        ambiguous_indices=[0, 1, 2],
        document_type="bank_transactions",
    )
    assert used is True
    assert entries[0].semantic == ColumnSemantic.UNKNOWN


def test_privacy_sanitization():
    assert "[acct]" in sanitize_header_label("Account 12345678901234")
    assert "[email]" in sanitize_sample_cell("paid to user@example.com for lunch")
    assert "[holder]" in sanitize_sample_cell("Mr John Doe UPI-SWIGGY")
    assert "John Doe" not in sanitize_sample_cell("Mr John Doe UPI-SWIGGY")


def test_deterministic_precedence_over_jev(monkeypatch):
    def _llm(**_kwargs):
        return {"answers": {"col_0": {"type": "choice", "choice": "AMOUNT", "confidence": 0.99}}}

    monkeypatch.setattr(jev_column_map, "jev_systemone_sync", _llm)
    monkeypatch.setattr(jev_column_map, "jev_column_mapping_enabled", lambda: True)
    from app.core import config

    monkeypatch.setattr(config.settings, "JEV_API_KEY", "jv_test_key", raising=False)
    headers = ["Date", "Narration", "Debit", "Credit"]
    result = resolve_column_mapping(headers=headers, institution_hints=["HDFC"])
    assert result.index_for(ColumnSemantic.DATE) == 0
    assert result.index_for(ColumnSemantic.DEBIT) >= 0


def test_manual_column_map_override():
    headers = ["Booking", "Operation", "Movement"]
    result = resolve_column_mapping(
        headers=headers,
        manual_column_map={"0": "DATE", "2": "AMOUNT"},
    )
    assert result.index_for(ColumnSemantic.DATE) == 0
    assert result.index_for(ColumnSemantic.AMOUNT) == 2
    assert result.requires_manual_mapping is False


def test_low_confidence_unknown_marks_review():
    cols = map_columns_deterministic(["Foo", "Bar", "Baz"])
    assert all(c.semantic == ColumnSemantic.UNKNOWN for c in cols)
    assert all(c.requires_review for c in cols)


def test_institution_adapter_hdfc():
    headers = ["Txn Date", "Narration", "Debit", "Credit", "Balance"]
    result = resolve_column_mapping(headers=headers, institution_hints=["HDFC Bank statement"])
    assert result.institution == "hdfc"
    assert result.index_for(ColumnSemantic.DATE) == 0
    assert result.columns[0].source == "institution_adapter"
    assert result.columns[0].confidence == "HIGH"

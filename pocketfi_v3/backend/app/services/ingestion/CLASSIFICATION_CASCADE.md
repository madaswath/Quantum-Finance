# Import classification cascade (architectural invariant)

PocketFi must **not** call generative AI for every imported row. Intelligence is a **cascade**; each level runs only on miss from the level above.

## Levels (current and planned)

| Level | Source | Status |
|-------|--------|--------|
| 0 | User explicit categorization / merchant rules | Implemented |
| 1 | Exact merchant rule + trusted PocketFi dictionary | Implemented |
| 2 | Deterministic narration / statement column | Implemented |
| 3 | Embedding similarity (`pgvector`, offline index) | **Deferred** — separate cost/format PR |
| 4 | Jev structured taxonomy (controlled vocabulary) | Implemented, **default off** for nature/category |
| 5 | Generative LLM last resort | **Not used** for import today |
| 6 | User review (`TransactionDraft`, preview flags) | Implemented |

Record on each decision: `classification_source`, `confidence`, `requires_review` (and future `classifier_version`).

## Merchant-level work (not row-level)

Preview classifies each **normalized merchant identity once** per `(merchant, nature, category_type)` and reuses the result for all matching rows (see in-memory cache in `classify_import_taxonomy`).

## File formats vs intelligence

Extraction produces `TabularDocument` first; the cascade runs **after** tabular normalization. CSV/TSV/TXT/XLSX today. PDF/XLS/ocr are **out of scope** until core import is frozen.

## AI availability

Imports must succeed with **no** embeddings, Jev, Groq, or Gemini configured. External AI only improves ambiguous cases; it is never required for arithmetic, dates, dedupe, or transfer matching.

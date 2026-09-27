"""Resource limits for financial file extraction (CSV/TSV/TXT/XLSX/PDF)."""

from app.core.config import settings

# Align with API body limit unless overridden
MAX_UPLOAD_BYTES = min(getattr(settings, "MAX_REQUEST_BODY_BYTES", 10 * 1024 * 1024), 10 * 1024 * 1024)
MAX_SHEETS = 20
MAX_ROWS_PER_SHEET = 50_000
MAX_CELLS_TOTAL = 500_000
MAX_FILENAME_LENGTH = 255

ALLOWED_EXTENSIONS = frozenset({".csv", ".tsv", ".txt", ".xlsx", ".pdf"})

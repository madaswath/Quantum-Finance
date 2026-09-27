"""Per-import preview budget and caches — limits Jev HTTP calls during one file preview."""

from __future__ import annotations

from contextvars import ContextVar
from dataclasses import dataclass, field
from typing import Any

from app.core.config import settings


@dataclass
class JevImportSession:
    max_calls: int
    calls_used: int = 0
    nature_cache: dict[tuple[Any, ...], Any] = field(default_factory=dict)
    taxonomy_cache: dict[tuple[Any, ...], Any] = field(default_factory=dict)

    def can_call(self) -> bool:
        return self.calls_used < self.max_calls

    def record_call(self) -> bool:
        if not self.can_call():
            return False
        self.calls_used += 1
        return True


_session: ContextVar[JevImportSession | None] = ContextVar("jev_import_session", default=None)


def default_max_calls() -> int:
    raw = getattr(settings, "IMPORT_JEV_MAX_CALLS_PER_PREVIEW", 24)
    try:
        return max(1, int(raw))
    except (TypeError, ValueError):
        return 24


def begin_jev_import_session(*, max_calls: int | None = None) -> JevImportSession:
    session = JevImportSession(max_calls=max_calls if max_calls is not None else default_max_calls())
    _session.set(session)
    return session


def end_jev_import_session() -> None:
    _session.set(None)


def get_jev_import_session() -> JevImportSession | None:
    return _session.get()


def jev_budget_allows_http() -> bool:
    session = get_jev_import_session()
    if session is None:
        return True
    return session.can_call()


def jev_record_http_call() -> bool:
    session = get_jev_import_session()
    if session is None:
        return True
    return session.record_call()

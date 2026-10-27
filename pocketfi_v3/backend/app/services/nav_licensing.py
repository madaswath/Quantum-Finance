"""Mutual-fund NAV policy.

PocketFi stores the scheme identifier, the scheme name, the units, and the
value the user saved. It does not download or keep NAVs from Tigzig, MFapi.in,
or AMFI. A refresh can start only after a different provider has written rights
for commercial display, persistent storage, historical retention, and redistribution.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import Protocol


PROHIBITED_NAV_SOURCES = frozenset({"tigzig", "mfapi", "mfapi.in", "amfi", "amfiindia"})


class NavLicensingError(Exception):
    """Raised when a NAV source is not approved for PocketFi."""


@dataclass(frozen=True)
class NavQuote:
    scheme_code: str
    nav: Decimal
    nav_date: date


@dataclass(frozen=True)
class NavRights:
    """Written rights that must all be true before any refresh is allowed."""

    provider_name: str
    commercial_display: bool
    persistent_storage: bool
    historical_retention: bool
    redistribution: bool
    rights_reference: str


class NavProvider(Protocol):
    """Future licensed source. No implementation is connected."""

    name: str

    def latest_navs(self, scheme_codes: list[str]) -> list[NavQuote]:
        """Return published NAVs. Callers must pass assert_nav_refresh_allowed first."""


def _source_key(provider_name: str) -> str:
    return provider_name.strip().lower().replace(" ", "")


def assert_nav_refresh_allowed(rights: NavRights) -> None:
    """Refuse every current public NAV feed, and any provider missing written rights."""
    key = _source_key(rights.provider_name)
    if not key or any(blocked in key for blocked in PROHIBITED_NAV_SOURCES):
        raise NavLicensingError(
            "PocketFi does not ingest NAVs from Tigzig, MFapi.in, or AMFI."
        )
    granted = (
        rights.commercial_display
        and rights.persistent_storage
        and rights.historical_retention
        and rights.redistribution
        and bool(rights.rights_reference.strip())
    )
    if not granted:
        raise NavLicensingError(
            "NAV refresh stays off until commercial display, storage, history, and redistribution rights are documented."
        )

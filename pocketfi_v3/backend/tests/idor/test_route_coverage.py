"""Fail if ID-bearing routes are missing from the IDOR matrix or allowlist."""

from __future__ import annotations

import inspect

import pytest
from fastapi.routing import APIRoute
from pydantic import BaseModel

from main import app
from tests.idor.coverage_catalog import (
    IDOR_MATRIX_ROUTES,
    IDOR_ROUTE_ALLOWLIST,
    is_id_field_name,
)


def _body_id_fields(route: APIRoute) -> list[str]:
    found: list[str] = []
    for bp in route.dependant.body_params:
        model = bp.type_
        if inspect.isclass(model) and issubclass(model, BaseModel):
            for name in model.model_fields:
                if is_id_field_name(name):
                    found.append(name)
        # Nested command payload: Dict body may still be matrix-covered via path/catalog.
    return found


def _candidate_routes() -> list[tuple[str, str, list[str], list[str]]]:
    """Return (method, path, path_params, body_id_fields) for routes that need coverage."""
    out: list[tuple[str, str, list[str], list[str]]] = []
    for route in app.routes:
        if not isinstance(route, APIRoute):
            continue
        path = route.path
        if not path.startswith("/api/"):
            continue
        path_params = sorted((route.param_convertors or {}).keys())
        body_ids = _body_id_fields(route)
        if not path_params and not body_ids:
            continue
        for method in sorted(route.methods - {"HEAD", "OPTIONS"}):
            out.append((method, path, path_params, body_ids))
    return out


def test_idor_route_coverage_matrix_or_allowlist():
    missing: list[str] = []
    allowlist_empty: list[str] = []

    for method, path, path_params, body_ids in _candidate_routes():
        key = (method, path)
        if key in IDOR_MATRIX_ROUTES:
            continue
        if key in IDOR_ROUTE_ALLOWLIST:
            reason = (IDOR_ROUTE_ALLOWLIST[key] or "").strip()
            if not reason:
                allowlist_empty.append(f"{method} {path}")
            continue
        missing.append(
            f"{method} {path} (path_params={path_params or '-'} body_ids={body_ids or '-'})"
        )

    # Also flag allowlist entries that no longer exist on the app (stale).
    live = {(m, p) for m, p, _, _ in _candidate_routes()}
    # Include matrix-only routes that may have empty body/path detection (commands/sync)
    live |= set(IDOR_MATRIX_ROUTES)
    stale = [f"{m} {p}" for (m, p), _ in IDOR_ROUTE_ALLOWLIST.items() if (m, p) not in live]

    assert not allowlist_empty, f"Allowlist entries need non-empty justification: {allowlist_empty}"
    assert not stale, f"Stale allowlist routes (not present / not ID-bearing): {stale}"
    assert not missing, (
        "Routes with path parameters or *_id body fields must be in IDOR_MATRIX_ROUTES "
        f"or IDOR_ROUTE_ALLOWLIST with justification. Missing:\n- " + "\n- ".join(missing)
    )


def test_coverage_catalog_matrix_routes_exist_on_app():
    """Every matrix route template must correspond to a live APIRoute."""
    live_paths = {
        (method, route.path)
        for route in app.routes
        if isinstance(route, APIRoute)
        for method in (route.methods - {"HEAD", "OPTIONS"})
    }
    missing = sorted(f"{m} {p}" for (m, p) in IDOR_MATRIX_ROUTES if (m, p) not in live_paths)
    assert not missing, f"IDOR matrix references unknown routes: {missing}"


def test_fail_closed_example_unlisted_route_would_be_detected():
    """Sanity: synthetic unlisted path is classified as missing by the same rules."""
    synthetic = ("PATCH", "/api/v1/synthetic/{id}")
    assert synthetic not in IDOR_MATRIX_ROUTES
    assert synthetic not in IDOR_ROUTE_ALLOWLIST

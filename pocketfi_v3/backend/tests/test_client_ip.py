"""Client IP resolution behind trusted proxies."""

from __future__ import annotations

from starlette.requests import Request

from app.core import config


def test_forwarded_ip_ignored_when_proxy_trust_disabled(monkeypatch):
    monkeypatch.setattr(config.settings, "TRUST_PROXY_HEADERS", False)

    scope = {
        "type": "http",
        "method": "GET",
        "path": "/",
        "headers": [(b"x-forwarded-for", b"203.0.113.9")],
        "client": ("198.51.100.2", 12345),
    }
    request = Request(scope)
    from app.core.client_ip import resolve_client_ip

    assert resolve_client_ip(request) == "198.51.100.2"


def test_forwarded_ip_used_when_proxy_trust_enabled(monkeypatch):
    monkeypatch.setattr(config.settings, "TRUST_PROXY_HEADERS", True)

    scope = {
        "type": "http",
        "method": "GET",
        "path": "/",
        "headers": [(b"x-forwarded-for", b"203.0.113.9, 198.51.100.2")],
        "client": ("127.0.0.1", 12345),
    }
    request = Request(scope)
    from app.core.client_ip import resolve_client_ip

    assert resolve_client_ip(request) == "203.0.113.9"

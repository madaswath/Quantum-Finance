"""Log redaction — secrets must not appear in sanitized payloads."""

from app.core.observability import sanitize_log_data


def test_sanitize_log_data_redacts_sensitive_keys():
    raw = {
        "email": "user@example.com",
        "password": "hunter2",
        "nested": {"api_key": "gsk_secret123", "ok": 1},
    }
    out = sanitize_log_data(raw)
    assert out["email"] == "user@example.com"
    assert out["password"] == "[REDACTED]"
    assert out["nested"]["api_key"] == "[REDACTED]"
    assert out["nested"]["ok"] == 1


def test_sanitize_log_data_redacts_bearer_and_provider_keys_in_strings():
    msg = "Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.x.y and gsk_abc123token"
    out = sanitize_log_data(msg)
    assert "eyJhbGci" not in out
    assert "gsk_abc123" not in out
    assert "Bearer [REDACTED]" in out
    assert "[REDACTED_API_KEY]" in out

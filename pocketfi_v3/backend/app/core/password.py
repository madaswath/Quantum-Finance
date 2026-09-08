import hashlib
import secrets


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash or not password:
        return False
    try:
        salt, expected_hex = stored_hash.split("$", 1)
        digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
        return secrets.compare_digest(digest.hex(), expected_hex)
    except (ValueError, AttributeError):
        return False


def is_legacy_plaintext(stored_hash: str, password: str) -> bool:
    """Legacy rows stored plaintext before hashing was introduced."""
    return bool(stored_hash) and stored_hash == password and "$" not in stored_hash

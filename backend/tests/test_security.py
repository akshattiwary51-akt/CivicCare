from app.core import security


def test_argon2_password_hash_round_trip():
    hashed = security.hash_password("test-password-123")
    assert hashed != "test-password-123"
    assert security.verify_password("test-password-123", hashed)
    assert not security.verify_password("wrong-password", hashed)


def test_access_token_round_trip(monkeypatch):
    monkeypatch.setattr(security.settings, "jwt_secret", "x" * 40)
    token = security.issue_access_token("user-123")
    assert security.decode_access_token(token)["sub"] == "user-123"

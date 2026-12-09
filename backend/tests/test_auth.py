from fastapi.testclient import TestClient

from app.main import app
from app.auth import get_current_user

client = TestClient(app)


def test_me_requires_bearer_token():
    response = client.get("/api/v1/me")
    assert response.status_code == 401
    assert response.json()["detail"] == "A valid Bearer access token is required."


def test_me_returns_verified_identity(monkeypatch):
    app.dependency_overrides[get_current_user] = lambda: {
        "sub": "user-123",
        "email": "person@example.com",
        "role": "authenticated",
    }
    try:
        response = client.get(
            "/api/v1/me",
            headers={"Authorization": "Bearer test-token"},
        )
    finally:
        app.dependency_overrides.pop(get_current_user, None)

    assert response.status_code == 200
    assert response.json() == {
        "id": "user-123",
        "email": "person@example.com",
    }


def test_token_verification_requires_supabase_url(monkeypatch):
    from app.auth import verify_access_token
    from fastapi import HTTPException
    import pytest

    monkeypatch.delenv("SUPABASE_URL", raising=False)
    with pytest.raises(HTTPException) as exc:
        verify_access_token("not-a-token")
    assert exc.value.status_code == 503

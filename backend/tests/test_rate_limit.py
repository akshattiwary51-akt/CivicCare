from fastapi import FastAPI
from fastapi.testclient import TestClient
from app.core.rate_limit import FixedWindowRateLimitMiddleware


def test_sensitive_route_returns_429_after_limit():
    api = FastAPI()
    @api.get("/sensitive")
    def sensitive(): return {"ok": True}
    limited = FixedWindowRateLimitMiddleware(api, {"/sensitive": (2, 60)})
    client = TestClient(limited)
    assert client.get("/sensitive").status_code == 200
    assert client.get("/sensitive").status_code == 200
    response = client.get("/sensitive")
    assert response.status_code == 429
    assert response.json()["error"]["code"] == "rate_limited"
    assert response.headers["Retry-After"]

from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_endpoint():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_stock_search_returns_results():
    response = client.get("/api/stocks/search?q=RELIANCE")
    assert response.status_code == 200
    assert response.json()["results"][0]["symbol"] == "RELIANCE"

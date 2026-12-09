import numpy as np
import pandas as pd
from fastapi.testclient import TestClient

from app import main
from app.market_data import _chart_rows, _score_stock, get_history


def _yahoo_payload():
    return {
        "chart": {
            "result": [{
                "meta": {"currency": "INR", "exchangeTimezoneName": "Asia/Kolkata"},
                "timestamp": [1735727400, 1735813800],
                "indicators": {"quote": [{
                    "open": [100.0, 102.0],
                    "high": [105.0, 107.0],
                    "low": [99.0, 101.0],
                    "close": [103.0, 106.0],
                    "volume": [1000, 1200],
                }]},
            }],
            "error": None,
        }
    }


def test_market_overview_route_returns_index_snapshot(monkeypatch):
    monkeypatch.setattr(main, "get_market_overview", lambda: {
        "indices": [{"name": "NIFTY 50", "value": 25000, "change": 100, "changePercent": 0.4}],
        "provider": "test",
        "delayed": True,
    })
    response = TestClient(main.app).get("/api/market/overview")
    assert response.status_code == 200
    assert response.json()["indices"][0]["name"] == "NIFTY 50"


def test_recommendations_route_returns_explainable_signals(monkeypatch):
    monkeypatch.setattr(main, "get_stock_recommendations", lambda: {
        "recommendations": [{"symbol": "TCS", "score": 75, "signal": "Positive setup", "reasons": ["Trend is positive"]}],
        "universeSize": 15,
        "method": "Rules-based",
    })
    response = TestClient(main.app).get("/api/stocks/recommendations")
    assert response.status_code == 200
    assert response.json()["recommendations"][0]["reasons"]


def test_yahoo_chart_payload_is_normalized_to_ohlcv(monkeypatch):
    monkeypatch.setattr("app.market_data._fetch_yahoo_chart", lambda *args: _yahoo_payload())
    meta, rows = _chart_rows(_yahoo_payload())
    assert meta["currency"] == "INR"
    assert len(rows) == 2
    assert rows[-1]["close"] == 106.0
    assert rows[-1]["volume"] == 1200


def test_history_uses_yahoo_chart_api_payload(monkeypatch):
    monkeypatch.setattr("app.market_data._fetch_yahoo_chart", lambda *args: _yahoo_payload())
    result = get_history("TCS", "1mo", "1d")
    assert result["symbol"] == "TCS.NS"
    assert result["provider"].startswith("Yahoo Finance Chart API")
    assert result["latest"]["close"] == 106.0
    assert result["change"] == 3.0


def test_rules_based_screen_calculates_score_and_explanation():
    dates = pd.date_range("2024-01-01", periods=240, freq="B")
    prices = np.linspace(100, 220, len(dates))
    frame = pd.DataFrame({
        "Close": prices,
        "Volume": np.full(len(dates), 2_000_000),
    }, index=dates)
    result = _score_stock("TEST", frame)
    assert result is not None
    assert 0 <= result["score"] <= 100
    assert result["signal"] in {"Positive setup", "Watch", "Weak setup"}
    assert result["reasons"]
    assert result["momentum3m"] > 0

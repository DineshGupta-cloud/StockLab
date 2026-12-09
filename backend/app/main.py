import os

from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from app.auth import get_current_user
from app.market_data import get_history, get_market_overview, get_stock_recommendations, search_stocks

app = FastAPI(title="StockLab API", version="0.1.0")

default_origins = "http://localhost:5173,http://127.0.0.1:5173"
allowed_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", default_origins).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET"],
    allow_headers=["*"],
)


@app.get("/api/v1/me")
def current_user(user=Depends(get_current_user)):
    """Return the identity from a verified Supabase access token."""
    return {"id": user["sub"], "email": user.get("email")}


@app.get("/health")
def health():
    return {"status": "ok", "service": "stocklab-api", "version": "0.1.0"}


@app.get("/api/stocks/search")
def stock_search(q: str = Query(default="", max_length=60)):
    return {"results": search_stocks(q)}


@app.get("/api/market/overview")
def market_overview():
    return get_market_overview()


@app.get("/api/stocks/recommendations")
def stock_recommendations():
    return get_stock_recommendations()


@app.get("/api/stocks/{symbol}/history")
def stock_history(
    symbol: str,
    period: str = Query(default="6mo", pattern="^(1mo|3mo|6mo|1y|2y|5y|max)$"),
    interval: str = Query(default="1d", pattern="^(1d|1wk|1mo)$"),
):
    try:
        return get_history(symbol, period, interval)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc))
    except Exception:
        raise HTTPException(
            status_code=502,
            detail="Market-data provider is temporarily unavailable. Please retry later.",
        )

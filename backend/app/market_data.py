from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
import math
import threading
import time

import httpx
import pandas as pd

YAHOO_CHART_URL = "https://query1.finance.yahoo.com/v8/finance/chart/{symbol}"
YAHOO_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    "Accept": "application/json,text/plain,*/*",
}

STOCKS = [
    {"symbol": "RELIANCE", "name": "Reliance Industries", "exchange": "NSE"},
    {"symbol": "TCS", "name": "Tata Consultancy Services", "exchange": "NSE"},
    {"symbol": "HDFCBANK", "name": "HDFC Bank", "exchange": "NSE"},
    {"symbol": "ICICIBANK", "name": "ICICI Bank", "exchange": "NSE"},
    {"symbol": "INFY", "name": "Infosys", "exchange": "NSE"},
    {"symbol": "ITC", "name": "ITC", "exchange": "NSE"},
    {"symbol": "SBIN", "name": "State Bank of India", "exchange": "NSE"},
    {"symbol": "BHARTIARTL", "name": "Bharti Airtel", "exchange": "NSE"},
    {"symbol": "LT", "name": "Larsen & Toubro", "exchange": "NSE"},
    {"symbol": "AXISBANK", "name": "Axis Bank", "exchange": "NSE"},
    {"symbol": "WIPRO", "name": "Wipro", "exchange": "NSE"},
    {"symbol": "TATAMOTORS", "name": "Tata Motors", "exchange": "NSE"},
    {"symbol": "MARUTI", "name": "Maruti Suzuki", "exchange": "NSE"},
    {"symbol": "SUNPHARMA", "name": "Sun Pharmaceutical", "exchange": "NSE"},
    {"symbol": "ONGC", "name": "Oil and Natural Gas Corporation", "exchange": "NSE"},
]


def search_stocks(query: str):
    q = query.strip().lower()
    if not q:
        return STOCKS[:10]
    return [
        stock for stock in STOCKS
        if q in stock["symbol"].lower() or q in stock["name"].lower()
    ][:15]


def resolve_ticker(symbol: str) -> str:
    clean = symbol.strip().upper()
    if not clean or not clean.replace(".", "").isalnum():
        raise ValueError("Invalid stock symbol.")
    return clean if clean.endswith((".NS", ".BO")) else f"{clean}.NS"


# Yahoo Finance chart API proxy with the same browser-style headers and
# short-lived response caching used by the TechStock reference project.
_RESPONSE_CACHE: dict[tuple, tuple[float, dict]] = {}
_REQUEST_LOCKS: dict[tuple, threading.Lock] = {}
_CACHE_GUARD = threading.Lock()


def _fetch_yahoo_chart(symbol: str, period: str, interval: str) -> dict:
    key = (symbol, period, interval)
    with _CACHE_GUARD:
        cached = _RESPONSE_CACHE.get(key)
        if cached and cached[0] > time.time():
            return cached[1]
        request_lock = _REQUEST_LOCKS.setdefault(key, threading.Lock())

    # Share an in-flight request for the same symbol/range/interval.
    with request_lock:
        with _CACHE_GUARD:
            cached = _RESPONSE_CACHE.get(key)
            if cached and cached[0] > time.time():
                return cached[1]

        response = httpx.get(
            YAHOO_CHART_URL.format(symbol=symbol),
            params={"range": period, "interval": interval, "events": "div,splits"},
            headers=YAHOO_HEADERS,
            timeout=25.0,
            follow_redirects=True,
        )
        if response.status_code == 429:
            raise RuntimeError("Yahoo Finance is temporarily rate-limiting requests. Please retry shortly.")
        response.raise_for_status()
        payload = response.json()
        chart = payload.get("chart") or {}
        if chart.get("error"):
            detail = chart["error"].get("description") or "Yahoo Finance returned a chart error."
            raise RuntimeError(detail)
        results = chart.get("result") or []
        if not results:
            raise ValueError(f"No Yahoo Finance data returned for {symbol}. Check the symbol or try another range.")
        # Daily candles are cached for five minutes; intraday candles for ten seconds.
        ttl = 10 if interval in {"1m", "2m", "5m", "15m", "30m", "60m", "90m"} else 300
        with _CACHE_GUARD:
            _RESPONSE_CACHE[key] = (time.time() + ttl, payload)
        return payload


def _chart_rows(payload: dict) -> tuple[dict, list[dict]]:
    result = payload["chart"]["result"][0]
    timestamps = result.get("timestamp") or []
    quote_list = (result.get("indicators") or {}).get("quote") or [{}]
    quote = quote_list[0]
    meta = result.get("meta") or {}
    rows = []
    for index, timestamp in enumerate(timestamps):
        try:
            volumes = quote.get("volume") or [0] * len(timestamps)
            values = {
                "open": quote.get("open", [])[index],
                "high": quote.get("high", [])[index],
                "low": quote.get("low", [])[index],
                "close": quote.get("close", [])[index],
                "volume": volumes[index] if index < len(volumes) else 0,
            }
            if not all(value is not None and math.isfinite(float(value)) for value in values.values() if value is not None):
                continue
            if any(values[key] is None for key in ("open", "high", "low", "close")):
                continue
            stamp = pd.to_datetime(timestamp, unit="s", utc=True)
            stamp = stamp.tz_convert("Asia/Kolkata")
            rows.append({
                "time": stamp.strftime("%Y-%m-%d"),
                "open": round(float(values["open"]), 2),
                "high": round(float(values["high"]), 2),
                "low": round(float(values["low"]), 2),
                "close": round(float(values["close"]), 2),
                "volume": int(values["volume"] or 0),
            })
        except (IndexError, TypeError, ValueError, OverflowError):
            continue
    return meta, rows


def get_history(symbol: str, period: str = "6mo", interval: str = "1d"):
    ticker = resolve_ticker(symbol)
    payload = _fetch_yahoo_chart(ticker, period, interval)
    meta, rows = _chart_rows(payload)
    if not rows:
        raise ValueError(f"No usable market candles returned for {ticker}. Please retry later.")
    latest = rows[-1]
    previous = rows[-2] if len(rows) > 1 else latest
    change = latest["close"] - previous["close"]
    change_pct = change / previous["close"] * 100 if previous["close"] else 0
    return {
        "symbol": ticker,
        "currency": meta.get("currency", "INR"),
        "latest": latest,
        "change": round(change, 2),
        "changePercent": round(change_pct, 2),
        "history": rows,
        "provider": "Yahoo Finance Chart API (TechStock-style proxy)",
        "delayed": True,
    }


_INDEX_TICKERS = {"NIFTY 50": "^NSEI", "SENSEX": "^BSESN"}
_RECOMMENDATION_UNIVERSE = [
    "RELIANCE", "TCS", "HDFCBANK", "ICICIBANK", "INFY",
    "SBIN", "BHARTIARTL", "LT", "AXISBANK", "TATAMOTORS",
    "SUNPHARMA", "BAJFINANCE", "BEL", "NTPC", "POWERGRID",
]
_MARKET_CACHE = {"at": 0.0, "value": None}
_RECOMMENDATION_CACHE = {"at": 0.0, "value": None}


def _latest_close_and_change(rows):
    if not rows:
        return None
    latest = rows[-1]
    previous = rows[-2] if len(rows) > 1 else latest
    change = latest["close"] - previous["close"]
    return {
        "value": latest["close"],
        "change": round(change, 2),
        "changePercent": round(change / previous["close"] * 100, 2) if previous["close"] else 0,
        "time": latest["time"],
    }


def get_market_overview():
    if _MARKET_CACHE["value"] is not None and time.time() - _MARKET_CACHE["at"] < 300:
        return _MARKET_CACHE["value"]
    indices = []
    for name, ticker in _INDEX_TICKERS.items():
        try:
            payload = _fetch_yahoo_chart(ticker, "5d", "1d")
            _, rows = _chart_rows(payload)
            quote = _latest_close_and_change(rows)
            indices.append({"name": name, "symbol": ticker, **quote} if quote else {
                "name": name, "symbol": ticker, "error": "No recent index data"
            })
        except Exception as exc:
            indices.append({"name": name, "symbol": ticker, "error": str(exc)[:180]})
    result = {
        "indices": indices,
        "provider": "Yahoo Finance Chart API",
        "delayed": True,
        "asOf": datetime.now(timezone.utc).isoformat(),
    }
    _MARKET_CACHE.update({"at": time.time(), "value": result})
    return result


def _rsi(series, window=14):
    delta = series.diff()
    gains = delta.clip(lower=0).rolling(window).mean()
    losses = -delta.clip(upper=0).rolling(window).mean()
    relative_strength = gains / losses.replace(0, float("nan"))
    result = 100 - (100 / (1 + relative_strength))
    result = result.mask((losses == 0) & (gains > 0), 100)
    result = result.mask((losses == 0) & (gains == 0), 50)
    return result


def _score_stock(symbol, frame):
    if frame is None or frame.empty or "Close" not in frame:
        return None
    close = frame["Close"].dropna()
    volume = frame["Volume"].dropna() if "Volume" in frame else None
    if len(close) < 60:
        return None
    latest = float(close.iloc[-1])
    previous = float(close.iloc[-2])
    sma20 = float(close.rolling(20).mean().iloc[-1])
    sma50 = float(close.rolling(50).mean().iloc[-1])
    sma200 = float(close.rolling(200).mean().iloc[-1]) if len(close) >= 200 else None
    rsi = float(_rsi(close).iloc[-1])
    momentum_3m = (latest / float(close.iloc[-min(64, len(close))]) - 1) * 100
    score = 0
    reasons = []
    if latest > sma20:
        score += 10
        reasons.append("Price is above its 20-day average")
    if latest > sma50:
        score += 20
        reasons.append("Price is above its 50-day average")
    if sma200 is not None and sma50 > sma200:
        score += 25
        reasons.append("50-day trend is above the 200-day trend")
    if momentum_3m > 5:
        score += 20
        reasons.append("Three-month momentum is positive")
    elif momentum_3m > 0:
        score += 10
        reasons.append("Three-month momentum is mildly positive")
    if 50 <= rsi <= 70:
        score += 15
        reasons.append("RSI indicates positive, not overbought, momentum")
    elif 40 <= rsi < 50:
        score += 7
        reasons.append("RSI is recovering")
    if volume is not None and len(volume) >= 21:
        average_volume = float(volume.tail(20).mean())
        latest_volume = float(volume.iloc[-1])
        if average_volume > 0 and latest_volume > average_volume:
            score += 10
            reasons.append("Latest volume is above its 20-day average")
    signal = "Positive setup" if score >= 65 else "Watch" if score >= 40 else "Weak setup"
    return {
        "symbol": symbol,
        "ticker": f"{symbol}.NS",
        "price": round(latest, 2),
        "changePercent": round((latest / previous - 1) * 100, 2) if previous else 0,
        "score": score,
        "signal": signal,
        "rsi14": round(rsi, 1) if pd.notna(rsi) else None,
        "momentum3m": round(momentum_3m, 2),
        "reasons": reasons[:4],
        "asOf": str(close.index[-1].date()),
    }


def _recommendation_for_symbol(symbol):
    ticker = f"{symbol}.NS"
    payload = _fetch_yahoo_chart(ticker, "1y", "1d")
    _, rows = _chart_rows(payload)
    if len(rows) < 60:
        return None
    frame = pd.DataFrame(rows)
    frame["Date"] = pd.to_datetime(frame["time"])
    frame = frame.set_index("Date")
    frame = frame.rename(columns={"close": "Close", "volume": "Volume"})
    return _score_stock(symbol, frame)


def get_stock_recommendations():
    if _RECOMMENDATION_CACHE["value"] is not None and time.time() - _RECOMMENDATION_CACHE["at"] < 900:
        return _RECOMMENDATION_CACHE["value"]
    recommendations = []
    errors = []
    # Limit parallel requests to avoid hammering Yahoo Finance.
    with ThreadPoolExecutor(max_workers=5) as executor:
        futures = {executor.submit(_recommendation_for_symbol, symbol): symbol for symbol in _RECOMMENDATION_UNIVERSE}
        for future in as_completed(futures):
            symbol = futures[future]
            try:
                item = future.result()
                if item:
                    recommendations.append(item)
            except Exception as exc:
                errors.append(f"{symbol}: {str(exc)[:100]}")
    recommendations.sort(key=lambda item: (item["score"], item["momentum3m"]), reverse=True)
    result = {
        "recommendations": recommendations[:8],
        "universeSize": len(_RECOMMENDATION_UNIVERSE),
        "dataAvailable": bool(recommendations),
        "provider": "Yahoo Finance Chart API",
        "delayed": True,
        "method": "Rules-based technical screen: trend, momentum, RSI and relative volume",
        "disclaimer": "Screening signals are educational research, not personalized financial advice or a buy/sell instruction.",
        "errors": errors[:3],
    }
    _RECOMMENDATION_CACHE.update({"at": time.time(), "value": result})
    return result

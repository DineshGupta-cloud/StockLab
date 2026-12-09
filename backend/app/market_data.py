from __future__ import annotations

from datetime import datetime, timezone
import time

import pandas as pd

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


def get_history(symbol: str, period: str = "6mo", interval: str = "1d"):
    import yfinance as yf

    ticker = resolve_ticker(symbol)
    frame = yf.Ticker(ticker).history(period=period, interval=interval, auto_adjust=False)
    if frame.empty:
        raise ValueError(f"No market data returned for {ticker}. Check the symbol or try later.")

    frame = frame.reset_index()
    date_column = "Datetime" if "Datetime" in frame.columns else "Date"
    rows = []
    for _, row in frame.iterrows():
        stamp = pd.Timestamp(row[date_column])
        if stamp.tzinfo is not None:
            stamp = stamp.tz_convert("Asia/Kolkata")
        rows.append({
            "time": stamp.strftime("%Y-%m-%d"),
            "open": round(float(row["Open"]), 2),
            "high": round(float(row["High"]), 2),
            "low": round(float(row["Low"]), 2),
            "close": round(float(row["Close"]), 2),
            "volume": int(row["Volume"]) if pd.notna(row["Volume"]) else 0,
        })
    latest = rows[-1]
    previous = rows[-2] if len(rows) > 1 else latest
    change = latest["close"] - previous["close"]
    change_pct = change / previous["close"] * 100 if previous["close"] else 0
    return {
        "symbol": ticker,
        "currency": "INR",
        "latest": latest,
        "change": round(change, 2),
        "changePercent": round(change_pct, 2),
        "history": rows,
        "provider": "Yahoo Finance via yfinance",
        "delayed": True,
    }


# Indicative index snapshot and transparent, rules-based stock screening.
# Yahoo Finance data can be delayed or incomplete; never treat this as an execution quote.
_INDEX_TICKERS = {"NIFTY 50": "^NSEI", "SENSEX": "^BSESN"}
_RECOMMENDATION_UNIVERSE = [
    "RELIANCE", "TCS", "HDFCBANK", "ICICIBANK", "INFY",
    "SBIN", "BHARTIARTL", "LT", "AXISBANK", "TATAMOTORS",
    "SUNPHARMA", "BAJFINANCE", "BEL", "NTPC", "POWERGRID",
]


def _latest_close_and_change(frame):
    if frame is None or frame.empty or "Close" not in frame:
        return None
    closes = frame["Close"].dropna()
    if closes.empty:
        return None
    latest = float(closes.iloc[-1])
    previous = float(closes.iloc[-2]) if len(closes) > 1 else latest
    return {
        "value": round(latest, 2),
        "change": round(latest - previous, 2),
        "changePercent": round((latest - previous) / previous * 100, 2) if previous else 0,
        "time": str(closes.index[-1].date()),
    }


_MARKET_CACHE = {"at": 0.0, "value": None}
_RECOMMENDATION_CACHE = {"at": 0.0, "value": None}


def get_market_overview():
    if _MARKET_CACHE["value"] is not None and time.time() - _MARKET_CACHE["at"] < 300:
        return _MARKET_CACHE["value"]
    import yfinance as yf

    indices = []
    for name, ticker in _INDEX_TICKERS.items():
        try:
            frame = yf.Ticker(ticker).history(period="5d", interval="1d", auto_adjust=True)
            quote = _latest_close_and_change(frame)
            if quote:
                indices.append({"name": name, "symbol": ticker, **quote})
            else:
                indices.append({"name": name, "symbol": ticker, "error": "No recent index data"})
        except Exception:
            indices.append({"name": name, "symbol": ticker, "error": "Index data temporarily unavailable"})
    result = {
        "indices": indices,
        "provider": "Yahoo Finance via yfinance",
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


def get_stock_recommendations():
    if _RECOMMENDATION_CACHE["value"] is not None and time.time() - _RECOMMENDATION_CACHE["at"] < 900:
        return _RECOMMENDATION_CACHE["value"]
    import yfinance as yf

    tickers = [f"{symbol}.NS" for symbol in _RECOMMENDATION_UNIVERSE]
    try:
        data = yf.download(
            tickers,
            period="1y",
            interval="1d",
            auto_adjust=True,
            group_by="ticker",
            progress=False,
            threads=True,
        )
    except Exception:
        data = pd.DataFrame()
    recommendations = []
    if not data.empty:
        for symbol, ticker in zip(_RECOMMENDATION_UNIVERSE, tickers):
            try:
                if isinstance(data.columns, pd.MultiIndex) and ticker in data.columns.get_level_values(0):
                    frame = data[ticker]
                elif isinstance(data.columns, pd.MultiIndex) and ticker in data.columns.get_level_values(1):
                    frame = data.xs(ticker, axis=1, level=1)
                else:
                    frame = pd.DataFrame()
                item = _score_stock(symbol, frame)
                if item:
                    recommendations.append(item)
            except (KeyError, TypeError, ValueError, IndexError):
                continue
    recommendations.sort(key=lambda item: (item["score"], item["momentum3m"]), reverse=True)
    result = {
        "recommendations": recommendations[:8],
        "universeSize": len(_RECOMMENDATION_UNIVERSE),
        "dataAvailable": not data.empty,
        "provider": "Yahoo Finance via yfinance",
        "delayed": True,
        "method": "Rules-based technical screen: trend, momentum, RSI and relative volume",
        "disclaimer": "Screening signals are educational research, not personalized financial advice or a buy/sell instruction.",
    }
    _RECOMMENDATION_CACHE.update({"at": time.time(), "value": result})
    return result

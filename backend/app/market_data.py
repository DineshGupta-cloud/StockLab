from __future__ import annotations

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

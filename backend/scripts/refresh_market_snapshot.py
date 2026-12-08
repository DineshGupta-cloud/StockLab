from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import yfinance as yf

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = ROOT / "frontend" / "public" / "data" / "market-snapshot.json"
SYMBOLS = ["RELIANCE", "TCS", "HDFCBANK", "ICICIBANK", "INFY", "ITC"]


def main() -> None:
    rows = []
    for symbol in SYMBOLS:
        try:
            history = yf.Ticker(f"{symbol}.NS").history(period="5d", interval="1d")
            if history.empty:
                continue
            latest = history.iloc[-1]
            previous = history.iloc[-2] if len(history) > 1 else latest
            close = float(latest["Close"])
            prior_close = float(previous["Close"])
            change = close - prior_close
            rows.append({
                "symbol": symbol,
                "close": round(close, 2),
                "change": round(change, 2),
                "changePercent": round(change / prior_close * 100, 2) if prior_close else 0,
                "date": history.index[-1].strftime("%Y-%m-%d"),
            })
        except Exception as exc:
            print(f"Skipping {symbol}: {exc}")

    if not rows:
        raise SystemExit("No market data returned; preserving existing snapshot")

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "provider": "Yahoo Finance via yfinance",
        "delayed": True,
        "disclaimer": "Indicative data only; may be delayed, incomplete or unavailable.",
        "stocks": rows,
    }
    OUTPUT.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"Wrote {len(rows)} stock quotes to {OUTPUT}")


if __name__ == "__main__":
    main()

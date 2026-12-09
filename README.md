# StockLab India

StockLab is a stock-only research workspace for **Indian NSE and BSE equities**. The application has no account login, Supabase database, Forex, crypto, options, or broker execution.

## Features
- Search Yahoo Finance for NSE (.NS) and BSE (.BO) listed equities.
- Candlestick charts with 1m, 5m, 15m, 30m, 1h, daily, weekly and monthly timeframes.
- EMA 9/21, RSI 14, ATR 14 and session VWAP.
- Pivot-based support and resistance.
- Rule-based technical recommendation and risk reference levels.
- Curated liquid-stock scanner with trend, RSI and signal score.
- Browser-local watchlist and simulated paper-order journal.

## Data and limitations
Yahoo Finance is the market-data source. Availability, intraday history, quote freshness and symbol coverage are controlled by Yahoo and may vary by symbol and timeframe. NSE/BSE listings that Yahoo does not resolve will be shown as unavailable; no missing quote is fabricated. Signals are educational heuristics, not probability estimates, investment advice or guaranteed trade recommendations. Paper orders are local simulations only.

## Run locally
Requires Node.js 20+.

```bash
npm ci
npm run dev
```

The Vite development server proxies `/api/yahoo` to the local API server. In a second terminal:

```bash
npm start
```

The API server listens on port 4000. The Vite frontend is available at the URL printed by Vite.

## Build and run as one service
```bash
npm ci
npm run build
npm start
```

Set `PORT` on the hosting platform if required. The Express service serves the built frontend and proxies the supported Yahoo Finance endpoints. A Dockerfile is included for container hosting. `GET /health` is the health check.

## Project layout
- `src/lib/market.js`: Indian symbol handling, timeframe map and Yahoo candle parsing.
- `src/lib/indicators.js`: EMA, RSI, ATR and VWAP.
- `src/lib/analysis.js`: support/resistance, technical score and illustrative risk levels.
- `server/index.js`: same-origin Yahoo Finance proxy with caching and request coalescing.
- `test/`: deterministic unit tests.

## Privacy
Watchlists and simulated paper orders are stored in the current browser only. There is no sign-in and no cloud user workspace.
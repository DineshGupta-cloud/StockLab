# StockLab

StockLab is an Indian equities research workspace for NSE/BSE stocks.

## Included in Stage 1
- React + Vite dashboard
- FastAPI market-data API
- NSE stock search and historical OHLCV charts with 1mo–max ranges and daily/weekly/monthly candles
- NIFTY 50 and SENSEX indicative market snapshot
- Explainable rules-based stock screening using trend, momentum, RSI and relative volume
- Browser-local watchlist
- GitHub Actions CI, Pages deployment and scheduled indicative quote snapshot
- Render blueprint for the persistent FastAPI service

## Run locally
Backend (Python 3.10+):
```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend (Node.js 22+), in a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:5173.

## Authentication setup (development)

StockLab supports Supabase email/password sign-up, sign-in, sign-out and password-reset email flow. See [`docs/auth-setup.md`](docs/auth-setup.md) before enabling it locally. Use the Tokyo development Supabase project and its publishable key only. Do not commit `.env.local` or any secret/service-role key. User profiles and RLS-backed application tables are a separate migration step and are not yet enabled.

## Deployment

Deployment automation is configured in `.github/workflows/`; the backend test suite and frontend production build run through GitHub Actions.
1. In GitHub **Settings → Pages**, set the source to **GitHub Actions**.
2. Deploy `render.yaml` from Render to create the FastAPI web service.
3. Add repository Actions variable `VITE_API_BASE_URL` containing the Render service URL (for example `https://stocklab-api.onrender.com`, no trailing slash).
4. Confirm the API's `CORS_ORIGINS` includes `https://dineshgupta-cloud.github.io`, then run **Deploy StockLab frontend**.

GitHub Pages hosts only the static frontend. FastAPI needs a separate persistent host such as Render. The scheduled workflow refreshes an indicative snapshot every 30 minutes on weekdays around normal NSE hours; GitHub schedules are best-effort, not real-time.

## Market data and stock screening

The dashboard reads NIFTY 50 and SENSEX index snapshots and selected-stock OHLCV history from the Yahoo Finance Chart API. The FastAPI service acts as the server-side proxy, following the TechStock reference pattern: browser-style request headers, short-lived response caching, and sharing identical in-flight requests. The recommendation screen evaluates a curated 15-stock NSE universe using technical rules (20/50/200-day trend where available, three-month momentum, RSI and relative volume). Results are ranked research signals, not personalized recommendations, guaranteed returns, or buy/sell instructions. Provider availability, coverage, delays and rate limits may affect the data. Market and recommendation responses are cached briefly by the API.

## Data disclaimer
Quotes are sourced from the Yahoo Finance Chart API through the StockLab backend proxy and may be delayed, incomplete, rate-limited or unavailable. This is an educational/paper-analysis tool, not an order-execution system or investment advice. Evaluate exchange-authorized data and licensing before production use.

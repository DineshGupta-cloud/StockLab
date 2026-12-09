# StockLab Architecture

## Product boundary

StockLab is an Indian-equities research, analysis and paper-trading workspace for NSE/BSE stocks. It does not place exchange orders and does not support options, forex, crypto or real-money execution.

## Existing baseline (verified from main)

- React 18, Vite, Recharts and Lucide React frontend.
- FastAPI backend with yfinance/pandas market-data integration.
- Starter NSE stock search, historical OHLCV, browser-local watchlist and market snapshot workflow.
- GitHub Actions CI and GitHub Pages frontend deployment.
- Render blueprint for the API.
- On the original `main` baseline, no application tables or authentication existed; the `feature/supabase-foundation` branch now contains Supabase Auth integration and the first profile/RLS migration.
- Market data is indicative and may be delayed, incomplete, rate-limited or unavailable.

## Target architecture

A modular monolith is the preferred first production architecture. Do not split into microservices until measured scaling or team boundaries justify it.

| Layer | Technology | Responsibility |
|---|---|---|
| Web client | React + Vite | Dashboard, charts, scanner, watchlists, portfolios and reports |
| Identity | Supabase Auth | Registration, login, email verification, password recovery and sessions |
| Database | Supabase PostgreSQL 17 | User profiles, watchlists, portfolios, orders, executions and ledger |
| Authorization | PostgreSQL RLS | Enforce user-level data isolation in the database |
| API | FastAPI | Market data normalization, indicators, scanning, backtesting and paper-trading orchestration |
| Background worker | Persistent worker on Render | Evaluate eligible open limit orders and scheduled maintenance |
| Email | Supabase custom SMTP via Resend | Transactional authentication email delivery |
| CI/CD | GitHub Actions | Tests, frontend build, migration validation and controlled deployment |
| Static hosting | GitHub Pages | React application |
| API hosting | Render | FastAPI web service and persistent worker |

## Environments

- Development Supabase project: `stocklab`, Tokyo (`ap-northeast-1`).
- Production Supabase project: `stocklab-production`, Mumbai (`ap-south-1`).
- Development schema and test accounts are created and tested first.
- Production migrations and deployments require explicit approval.
- Never copy development credentials or test data into production.

## Application modules

- `auth`: Supabase Auth integration and authenticated session handling.
- `users`: profile, preferences and controlled role assignment.
- `stocks`: NSE/BSE instrument master and symbol resolution.
- `market_data`: provider adapters, quote freshness, historical OHLCV and caching.
- `watchlists`: user-owned lists and symbols.
- `analysis`: EMA, RSI, VWAP, ATR, support/resistance and chart overlays.
- `scanner`: rule-based filters over supported market data.
- `portfolios`: user-owned simulated portfolios.
- `paper_trading`: order validation, reservations, fills, cancellation and expiry.
- `reports`: portfolio performance and trade history.
- `common`: configuration, logging, error handling and security utilities.

## Identity, roles and data isolation

### Implemented in Tokyo development

- `public.profiles` references `auth.users(id)` and is protected by RLS.
- Signup trigger creates a profile with the database-controlled `USER` default.
- Authenticated clients can select their own profile and update only `display_name`; they cannot insert/delete profiles or change roles.
- The role constraint allows `USER` and `ADMIN`; `ADMIN` assignment is reserved for trusted database administrators.
- Migration `20261209041241_profiles_and_rls` is applied to the Tokyo development project only. Mumbai production is unchanged.
- Migration `20261209042844_user_workspace` creates `watchlists`, `watchlist_items` and `portfolios`, each with RLS enabled and owner-only policies for all CRUD operations.
- Watchlist items carry both `watchlist_id` and `user_id`; a composite foreign key prevents an item from being attached to another user's watchlist.
- Authenticated clients cannot set ownership IDs or the default-watchlist flag. Portfolio currency is fixed to INR, and starting capital cannot be changed after creation through the client.
- New accounts receive a default watchlist and a private INR 100,000 paper portfolio through a restricted Auth trigger. Existing accounts are backfilled by the migration.
- These tables are live in Tokyo development; frontend workspace integration and authenticated cross-user integration tests are still pending.


Roles:
- `GUEST`: public landing and registration only.
- `USER`: their own profile, watchlists, portfolios, orders and reports.
- `ADMIN`: platform administration through controlled provisioning; no public admin registration.

Security requirements:
1. The frontend uses only a Supabase publishable key. Secret/service-role keys must never be bundled into Vite variables or browser code.
2. FastAPI validates Supabase access tokens using the project's supported JWT/JWKS verification approach.
3. The authenticated identity is derived from the verified token. Never accept a caller-supplied user ID as the authorization boundary.
4. Every exposed user-owned table has RLS enabled and explicit ownership policies.
5. UPDATE policies include both `USING` and `WITH CHECK`; `TO authenticated` alone is not sufficient.
6. User-facing database operations preserve the caller's RLS context. Privileged service credentials are reserved for narrowly scoped administrative jobs.
7. Role assignment is controlled by trusted server-side/admin processes, never user-editable metadata.
8. Automated tests attempt cross-user SELECT, INSERT, UPDATE and DELETE access and expect denial.

## Paper-trading invariants

- Default new portfolio capital: INR 100,000; additional portfolios may choose a starting amount.
- Market and limit orders; DAY is the default time-in-force. GTC maximum lifetime remains a product-policy decision.
- Market orders reject stale or missing quotes.
- Buy limits fill only when eligible price is at or below the limit; sell limits fill only at or above the limit.
- MVP fills are all-or-none. Partial fills are deferred.
- Open buy orders reserve cash; open sell orders reserve shares.
- Cancel, reject and expiry release reservations.
- Prevent overspending, overselling, duplicate submission and duplicate execution.
- Money is stored as fixed-precision numeric values, never binary floating-point.
- Ledger and execution records are authoritative; order and portfolio updates are atomic.
- Record provider, observed quote, quote timestamp and simulated fill price.
- A persistent worker evaluates open limit orders. GitHub Actions is not an order execution engine.
- All fills are simulations, not exchange order-book fills. Any fees/taxes are clearly labeled estimates.

## Market-data quality

- Keep provider and observation timestamp on every quote.
- Enforce provider-specific freshness thresholds before an order can use a quote.
- A scheduled 30-minute snapshot is not a real-time quote.
- Expose stale/unavailable states in the UI instead of silently presenting stale values as live.
- Review data licensing and exchange-authorized sources before public commercial use.

## Deployment and secrets

GitHub Actions secrets/variables are configured by the repository owner, never pasted into chat or committed:
- Development and production Supabase project URL and publishable key.
- Supabase CLI access token and database password for migration deployment.
- Render deployment hook and backend environment variables.
- Resend SMTP credentials if enabled.

The production workflow must target only the Mumbai project and must be gated by environment approval. CI must never run production DDL.

## Operational requirements

- Structured logs with request correlation IDs; do not log access tokens, passwords or secrets.
- Health/readiness endpoints distinguish API process health from market-data provider health.
- Database migrations are version-controlled and reversible where practical.
- Backups and restore procedures are documented before production user onboarding.
- Keep the existing market-data dashboard functional throughout migration to the new architecture.

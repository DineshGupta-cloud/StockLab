# StockLab Implementation Roadmap

## Delivery rules

- Work on feature branches; protect `main`.
- Implement one vertical slice at a time.
- Preserve the working market dashboard and existing API contracts unless a change is required and tested.
- Add unit, integration and browser tests with each feature.
- Test against the Tokyo development Supabase project first.
- Do not apply schema changes to Mumbai production or deploy production code without explicit approval.
- Report only verified test/deployment results.

## Phase 0 — Baseline and architecture

- [x] Inspect the existing repository and current stack.
- [x] Confirm product boundary: Indian equities only; research and simulated trading.
- [x] Confirm multi-user roles and strict user data isolation.
- [x] Confirm separate Tokyo development and Mumbai production Supabase projects.
- [x] Record target architecture and security invariants.
- [ ] Confirm repository branch protection and required checks.

## Phase 1 — Supabase foundation and authentication

- [ ] Add pinned Supabase JavaScript client and committed lockfile.
- [ ] Add environment validation and safe client initialization.
- [ ] Add Supabase CLI configuration and generated migration history.
- [ ] Create profile/role schema with least-privilege grants and RLS.
- [ ] Implement registration, email verification, login, logout and password recovery.
- [ ] Implement FastAPI bearer-token verification and authenticated request context.
- [ ] Test invalid/expired tokens and cross-user isolation.
- [ ] Keep admin provisioning separate from public registration.

## Phase 2 — User workspace

- [ ] Replace browser-global watchlists with authenticated user-owned watchlists.
- [ ] Add profile/preferences and user settings.
- [ ] Add portfolio creation with default INR 100,000 capital.
- [ ] Add tests proving users cannot access another user's records.

## Phase 3 — Market-data foundation

- [ ] Introduce normalized NSE/BSE instrument master and exchange-symbol mapping.
- [ ] Add provider interface, caching, quote timestamps and freshness rules.
- [ ] Preserve current yfinance integration as an explicitly delayed/indicative provider.
- [ ] Add provider failure, stale-data and rate-limit handling.
- [ ] Evaluate licensed market-data options before public real-time claims.

## Phase 4 — Research and analysis

- [ ] Historical OHLCV chart improvements.
- [ ] EMA, RSI, VWAP and ATR calculations with deterministic tests.
- [ ] Support/resistance analysis with transparent methodology.
- [ ] Rule-based stock scanner with saved filters.
- [ ] Stock comparison and research summaries.

## Phase 5 — Paper trading

- [ ] Portfolio schema, cash ledger and holdings model.
- [ ] Market/limit order validation and idempotency.
- [ ] Cash/share reservations and atomic execution.
- [ ] Persistent order-evaluation worker.
- [ ] DAY expiry and cancellation/rejection flows.
- [ ] Concurrency and duplicate-execution tests.
- [ ] Portfolio valuation and performance reports.
- [ ] Keep all trading simulated.

## Phase 6 — Backtesting and reporting

- [ ] Strategy configuration and historical backtest engine.
- [ ] Explicit transaction-cost assumptions and slippage model.
- [ ] Avoid look-ahead bias and survivorship-bias claims.
- [ ] Trade history, equity curve, drawdown and performance metrics.
- [ ] Exportable reports.

## Phase 7 — Production readiness

- [ ] Complete security/RLS audit and cross-user penetration tests.
- [ ] Dependency pinning and lockfile checks.
- [ ] CI for frontend, backend, migrations and integration tests.
- [ ] Development deployment and smoke tests.
- [ ] Backup/restore rehearsal, monitoring and rollback runbooks.
- [ ] Explicit approval before applying reviewed migrations to Mumbai production.
- [ ] Explicit approval before public registration and production rollout.

## Current delivery

Branch: `feature/supabase-foundation`

First implementation target: Phase 1 foundation, starting with safe Supabase client/auth integration and a reviewed RLS-backed profile migration. The existing market dashboard remains the baseline and must continue to build and pass its current API tests.

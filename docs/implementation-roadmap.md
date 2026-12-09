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
- [x] Add safe Supabase client initialization (environment validation improvements remain).
- [x] Generate the first migration with the pinned Supabase CLI; align it with remote migration history.
- [x] Create the profile/role schema with least-privilege grants and RLS in Tokyo development.
- [x] Add frontend registration, email verification, login, logout and password recovery flows (provider configuration still required).
- [x] Add FastAPI bearer-token verification and a verified current-user endpoint.
- [ ] Execute backend JWT tests; [x] verify profile cross-user SELECT/UPDATE isolation against Tokyo development.
- [x] Prevent users from assigning/updating roles through the client; trusted admin provisioning workflow remains.

## Phase 2 — User workspace

- [x] Apply migration `20261209042844_user_workspace` to Tokyo development.
- [x] Create private `watchlists`, `watchlist_items` and `portfolios` tables with RLS enabled.
- [x] Add ownership policies for SELECT, INSERT, UPDATE and DELETE, plus least-privilege column grants.
- [x] Create default watchlist and INR 100,000 portfolio on signup; backfill existing accounts.
- [x] Replace browser-global watchlists with authenticated Supabase-backed watchlists in the UI.
- [x] Add profile display-name management UI (additional preferences remain planned).
- [x] Add INR paper portfolio creation and listing UI.
- [x] Add a live two-user integration test covering profile, watchlists, watchlist items and portfolios; [ ] execute it with Tokyo test credentials (CI currently skips because test secrets are not configured).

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

Completed in this slice: Supabase frontend auth foundation, FastAPI token verification foundation, profile/RLS migration `20261209041241_profiles_and_rls`, User Workspace schema migration `20261209042844_user_workspace`, and frontend profile/watchlist/portfolio UI. Watchlists now persist in Supabase rather than browser `localStorage`. The latest observed CI run (`48231363777`) passed the frontend production build and backend checks. The live two-user integration test is implemented but skipped in CI until the Tokyo development test URL, publishable key and server-side secret key are configured as GitHub Actions secrets. Mumbai production and `main` were not changed.

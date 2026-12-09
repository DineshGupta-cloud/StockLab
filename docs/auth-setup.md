# Supabase Auth setup

StockLab uses Supabase Auth for email/password registration, login, email verification, session persistence, logout and password reset.

## Local setup

1. Open the **Tokyo development** Supabase project, not the Mumbai production project.
2. In Project Settings → API Keys, copy the Project URL and the **publishable** key.
3. Copy `frontend/.env.example` to `frontend/.env.local`.
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
5. Run `npm install` and `npm run dev` from `frontend/`.
6. In Supabase Authentication → URL Configuration, add the local app URL (for example `http://localhost:5173`) to the allowed redirect URLs.
7. For email verification and password reset, configure the project's SMTP provider before inviting real users.

## Key safety rules

- The frontend must use only the publishable key. Never put a Supabase secret or service-role key in a `VITE_*` variable.
- Do not use user-editable `user_metadata` for authorization or role assignment. The optional `full_name` value is profile display data only.
- Email confirmation behavior is controlled by the Supabase Auth project settings.
- Use the Tokyo project for development and test accounts. Mumbai production remains untouched.
- The first reviewed database migration (`20261209041241_profiles_and_rls`) is applied to the Tokyo development project. It creates `public.profiles`, enables RLS, grants authenticated users read access to their own row, and permits updates only to `display_name`. Unauthenticated users have no access.

## FastAPI authentication

The API now has an authenticated identity endpoint: `GET /api/v1/me`. It expects the Supabase access token in the `Authorization: Bearer <access-token>` header and verifies its signature against the project's published JWKS, issuer and `authenticated` audience. The endpoint returns only the verified user ID and email.

Configure the API environment variable `SUPABASE_URL` with the Tokyo development project URL (for example, `https://tahnhzhefqieocetzjpo.supabase.co`). Do not use the frontend publishable key as a substitute for this setting. The API intentionally returns HTTP 503 for this authenticated endpoint until `SUPABASE_URL` is configured; public health and market-data routes remain available.

This endpoint is an authentication foundation only. A database trigger now creates a `USER` profile when a Supabase Auth user is registered. The `role` column is not writable by authenticated clients; the `full_name` user-metadata value is used only as display text. Admin role provisioning remains a trusted database-administrator operation. Watchlist and portfolio tables now exist in Tokyo development with owner-only RLS policies and restricted client grants. The frontend workspace is now implemented: profile display-name management, Supabase-backed watchlists, and INR paper portfolio creation/listing. The live two-user isolation test is implemented and documented in `docs/workspace-and-isolation-tests.md`; it still needs test-only GitHub Actions secrets before CI can execute it against Tokyo development.

## Profile database security

- Migration: `supabase/migrations/20261209041241_profiles_and_rls.sql`.
- Applied only to the Tokyo development project; Mumbai production remains unchanged.
- `profiles.id` references `auth.users.id` with `ON DELETE CASCADE`.
- New Auth users receive a `USER` role by database default. Client-supplied metadata cannot set `ADMIN`.
- Authenticated users can select only their own profile and update only `display_name`.
- Authenticated users cannot insert/delete profiles or update `id`, `role`, `created_at` or `updated_at`.
- A database trigger updates `updated_at`; profile creation is performed by a restricted trigger function in the non-exposed `private` schema.
- Two-user database tests verified owner-only SELECT and UPDATE behavior; temporary test users were rolled back and no test users remain.


## User Workspace database

- Migration: `supabase/migrations/20261209042844_user_workspace.sql`.
- Applied only to the Tokyo development project. Mumbai production remains unchanged.
- `watchlists`, `watchlist_items` and `portfolios` all have RLS enabled with owner-scoped CRUD policies.
- Watchlist items use a composite foreign key tying each item to a watchlist owned by the same user.
- Authenticated clients cannot choose their own `user_id`, change the default-watchlist flag, change portfolio currency, or change initial capital after creation.
- A restricted Auth trigger creates a default watchlist and an INR 100,000 paper portfolio for each new account. Existing accounts are backfilled.
- The database schema, RLS flags, policy counts and client privilege boundaries were inspected after migration. The live two-user integration test is in `frontend/tests/workspace-isolation.test.js`. It creates two temporary Auth users, signs in as each, verifies cross-user SELECT/UPDATE/DELETE denial for profiles, watchlists, watchlist items and portfolios, checks that cross-owner item insertion is rejected, then deletes the test users. CI currently reports the tests as skipped because `SUPABASE_TEST_URL`, `SUPABASE_TEST_PUBLISHABLE_KEY` and `SUPABASE_TEST_SECRET_KEY` are not configured. Follow `docs/workspace-and-isolation-tests.md` to configure these using the Tokyo development project only.

# StockLab workspace and RLS integration tests

The frontend workspace uses the signed-in Supabase session and the existing owner-scoped RLS policies. The browser never supplies a `user_id` when creating watchlists, watchlist items or portfolios; PostgreSQL defaults ownership from `auth.uid()`.

## Workspace screens

- **Profile:** reads the signed-in user's `profiles` row and updates only `display_name`.
- **Watchlists:** creates and renames lists, adds/removes NSE or BSE symbols, and allows deleting non-default lists. The default list is protected by database policy.
- **Portfolios:** lists private INR paper portfolios and creates new portfolios with a starting capital. The starting capital cannot be edited after creation.
- Signing out clears workspace state. Guest users can still browse market data but cannot access saved workspace data.

## Live two-user isolation test

The test creates two temporary confirmed users through the Supabase Auth admin API, signs in as each user with separate publishable-key clients, and deletes both users in a test teardown. It checks cross-user SELECT/UPDATE/DELETE denial for profiles, watchlists, watchlist items and portfolios; rejects cross-owner watchlist-item insertion; verifies that new watchlists and portfolios inherit the authenticated user's ID; and confirms that clients cannot spoof `user_id`.

Use a dedicated **development/test Supabase project**, never production. The project must already have the StockLab profile and workspace migrations applied.

Set these environment variables in the test shell (do not commit them):

```bash
SUPABASE_TEST_URL=https://<development-project>.supabase.co
SUPABASE_TEST_PUBLISHABLE_KEY=<publishable-key>
SUPABASE_TEST_SECRET_KEY=<server-side-secret-key>
```

From `frontend/`:

```bash
npm install
npm run test:integration
```

The secret key is used only by the Node test process to provision and clean up temporary users. It is never exposed to Vite or browser code. If the three variables are absent, the test is reported as skipped rather than being mistaken for a successful isolation test.

For GitHub Actions, add the same three values as repository or environment secrets named `SUPABASE_TEST_URL`, `SUPABASE_TEST_PUBLISHABLE_KEY` and `SUPABASE_TEST_SECRET_KEY`. Use the Tokyo development project only.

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
- Authenticated database tables and RLS policies will be added in a separate reviewed migration step. Do not assume that signing in alone grants access to user-owned application data.

## FastAPI authentication

The API now has an authenticated identity endpoint: `GET /api/v1/me`. It expects the Supabase access token in the `Authorization: Bearer <access-token>` header and verifies its signature against the project's published JWKS, issuer and `authenticated` audience. The endpoint returns only the verified user ID and email.

Configure the API environment variable `SUPABASE_URL` with the Tokyo development project URL (for example, `https://tahnhzhefqieocetzjpo.supabase.co`). Do not use the frontend publishable key as a substitute for this setting. The API intentionally returns HTTP 503 for this authenticated endpoint until `SUPABASE_URL` is configured; public health and market-data routes remain available.

This endpoint is an authentication foundation only. It does not yet create a profile row, assign roles, or authorize portfolio/watchlist records. Those features must wait for reviewed database migrations and RLS policies.

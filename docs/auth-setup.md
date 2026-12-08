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

# Stockroom — Neon migration (23 Dec 2026)

Stockroom now runs on **Neon Postgres** (project `stockroom`, aws-ap-southeast-1, PG17) instead of the paused Supabase project.
- Schema: `db/001_schema.sql` (users, sessions, vehicles, costs, sales, vehicle_photos, financial view, analytics function). Owner scoping is enforced server-side in Next.js API routes, replacing Supabase Auth + RLS.
- Auth: email/password with scrypt-hashed passwords and httpOnly session cookies (hashed session tokens in Neon). Sign-up and sign-in in the UI; demo account `analyst@stockroom.demo` / `Stockroom-Demo-2026!` (also reviewer@stockroom.demo).
- Photos: uploaded JPG/PNG/WebP up to 4 MB stored as owner-scoped rows in Neon and served via authenticated `/api/photos/[id]` (interim — move to Vercel Blob/R2 when provisioned; no purchase made).
- Env: `DATABASE_URL` and `AUTH_SECRET` (server-only, sensitive in Vercel). Seed/repair: `npm run seed:neon` (applies schema, seeds demo data if empty).
- Live: https://stockroom-six-kappa.vercel.app

---
# Stockroom deployment handoff

The local application is complete and runs at http://localhost:3300. The hosted Supabase project `qwiladsujzxxswbkceqj` is connected, both migrations are applied, and demo data is seeded. The public frontend is deployed at https://stockroom-six-kappa.vercel.app. Do not deploy with the local 127.0.0.1 database URL.

## Backend

1. Create a dedicated Supabase project for Stockroom.
2. Apply all SQL files in supabase/migrations/ in filename order through the SQL editor or the linked Supabase CLI migration workflow.
3. Configure the Auth site URL and allowed redirect URLs to match the frontend deployment. Use separate reviewer accounts with confirmed email/password credentials.
4. Add sample records through the app after signing in, or use a reviewed server-only provisioning script. The seed accepts the hosted project only with the explicit `--hosted-project qwiladsujzxxswbkceqj` flag and matching environment URL.
5. Verify anonymous access is blocked and two hosted reviewer accounts cannot read or attach to each other's rows.

## Frontend

Import Tasks/stockroom as the project root in Vercel, use Node 22 or newer, and use npm run build. Configure only these browser-facing values:

- NEXT_PUBLIC_SUPABASE_URL: hosted project HTTPS URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY: that project's public anonymous key

Never configure a service-role key as NEXT_PUBLIC. The running app does not need the seed service-role secret. Local demo credential fill is automatically hidden when the API is not the local port 55321 endpoint.

## Deployed acceptance checks

Verified deployment: `curl -fsSL https://stockroom-six-kappa.vercel.app/` returned HTTP 200 and the expected Stockroom title. Production contains only the two `NEXT_PUBLIC_SUPABASE_*` values; service-role credentials are not configured in Vercel.

- Sign in and sign out; reload keeps the active session.
- Create a vehicle, cost and sale; edits recalculate analytics and survive reload.
- Verify all three charts and real photos load on desktop and mobile.
- Confirm a second account sees only its own data.
- Test error recovery, keyboard navigation and linked-delete protection.
- Record the resulting public URL in SUBMISSION.md and keep the deployment smoke-test result with the submission artifacts.

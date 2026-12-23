# Stockroom — Neon migration (23 Dec 2026)

Stockroom now runs on **Neon Postgres** (project `stockroom`, aws-ap-southeast-1, PG17) instead of the paused Supabase project.
- Schema: `db/001_schema.sql` (users, sessions, vehicles, costs, sales, vehicle_photos, financial view, analytics function). Owner scoping is enforced server-side in Next.js API routes, replacing Supabase Auth + RLS.
- Auth: email/password with scrypt-hashed passwords and httpOnly session cookies (hashed session tokens in Neon). Sign-up and sign-in in the UI; demo account `analyst@stockroom.demo` / `Stockroom-Demo-2026!` (also reviewer@stockroom.demo).
- Photos: uploaded JPG/PNG/WebP up to 4 MB stored as owner-scoped rows in Neon and served via authenticated `/api/photos/[id]` (interim — move to Vercel Blob/R2 when provisioned; no purchase made).
- Env: `DATABASE_URL` and `AUTH_SECRET` (server-only, sensitive in Vercel). Seed/repair: `npm run seed:neon` (applies schema, seeds demo data if empty).
- Live: https://stockroom-six-kappa.vercel.app

---
# Stockroom data model

Source of truth: `supabase/migrations/202609200001_stockroom.sql`. Postgres 17, Supabase Auth and PostgREST. No buckets, edge functions, realtime subscriptions or shared-account roles.

All tables have `id uuid` generated primary key, `owner_id uuid` defaulting to `auth.uid()` and referencing `auth.users`, and `created_at/updated_at timestamptz` defaulting to `now()`. Auth deletion cascades ownership records. The update trigger preserves creation time and ownership and advances `updated_at` with `clock_timestamp()`.

| Table | Additional fields |
| --- | --- |
| vehicles | `stock_number text(1..40)`, `make text(1..80)`, `model text(1..120)`, `model_year integer(1950..2100)`, `mileage_km integer >=0`, `acquired_on date`, `purchase_price numeric(12,2) >=0`, `asking_price numeric(12,2) >=0`, nullable `notes text <=2000` |
| costs | `vehicle_id uuid`, `category text` enum inspection/repairs/detailing/transport/registration/other, `amount numeric(12,2)>0`, `incurred_on date`, `description text(1..240)` |
| sales | unique `vehicle_id uuid`, `sold_on date`, `sale_price numeric(12,2)>0`, `reference text(1..120)` |

Character lengths are CHECK constraints, not SQL varchar types. Dates cannot be in the future. Costs and sales cannot precede acquisition. Changing acquisition cannot put it after existing child transactions. Only one sale per vehicle is allowed. Costs can be recorded after a sale; profit is recalculated.

```mermaid
erDiagram
  AUTH_USER ||--o{ VEHICLE : owns
  AUTH_USER ||--o{ COST : owns
  AUTH_USER ||--o{ SALE : owns
  VEHICLE ||--o{ COST : incurs
  VEHICLE ||--o| SALE : completes
```

Vehicles have unique `(owner_id,id)` and `(owner_id,stock_number)`. Child `(owner_id,vehicle_id)` composite foreign keys prevent cross-account links and restrict deletion of a vehicle with costs or a sale. Indexes cover owner/vehicle on costs, owner/sale date and owner/acquisition date.

## Security

Each table enables RLS. Authenticated CRUD policy uses `auth.uid()=owner_id` for both USING and WITH CHECK. Anonymous/PUBLIC privileges are revoked. The `vehicle_financials` view is `security_invoker=true` and exposed read-only to authenticated users. `stockroom_analytics(since date)` is STABLE, SECURITY INVOKER with empty search_path and fully qualified objects. Anonymous/PUBLIC execution is revoked. The chronology trigger also uses the caller's access and locks the parent vehicle while validating child dates.

UI update/delete filters use the record's `id` and last-read `updated_at`. A zero-row mutation reports a conflict. Derived fields are stripped from vehicle form submissions; derived totals are not writable table columns.

## Read model

`vehicle_financials` joins vehicles to an aggregated cost subquery and optional sale, avoiding multiplied totals. Adds preparation_cost, total_cost, sale_id, sold_on, sale_price, sale_reference, status, days_held, gross_profit and gross_margin.

`stockroom_analytics(since)` returns JSON: current capital/unsold/aging/preparation summary; period realized profit/revenue/count/average days/weighted margin; zero-filled monthly bins; current aging bands with counts/capital; completed-sale metrics by make; and the four oldest unsold records. Sale period is independent of the current stock snapshot.

## Vehicle photos (migration 202609200002)

`vehicles.image_path` is nullable text and is also returned by the security-invoker financial view, including overview attention rows. A check constraint requires the first path segment to match `owner_id`, forbids `..`, and bounds path length. The app generates `<owner UUID>/<random UUID>.<jpg|png|webp>` paths.

Private bucket: `vehicle-photos`; maximum object size 5,242,880 bytes; allowed MIME types `image/jpeg`, `image/png`, `image/webp`. Authenticated SELECT, INSERT and DELETE policies require both the bucket and the first folder segment to match the current user. No public reads or object UPDATE policy. Replacements use new object names; permissions cannot be bypassed by changing a vehicle's photo reference to another owner's folder. Storage is enabled locally; no service-role key is used by the browser.

# Stockroom — Neon migration (23 Dec 2026)

Stockroom now runs on **Neon Postgres** (project `stockroom`, aws-ap-southeast-1, PG17) instead of the paused Supabase project.
- Schema: `db/001_schema.sql` (users, sessions, vehicles, costs, sales, vehicle_photos, financial view, analytics function). Owner scoping is enforced server-side in Next.js API routes, replacing Supabase Auth + RLS.
- Auth: email/password with scrypt-hashed passwords and httpOnly session cookies (hashed session tokens in Neon). Sign-up and sign-in in the UI; demo account `analyst@stockroom.demo` / `Stockroom-Demo-2026!` (also reviewer@stockroom.demo).
- Photos: uploaded JPG/PNG/WebP up to 4 MB stored as owner-scoped rows in Neon and served via authenticated `/api/photos/[id]` (interim — move to Vercel Blob/R2 when provisioned; no purchase made).
- Env: `DATABASE_URL` and `AUTH_SECRET` (server-only, sensitive in Vercel). Seed/repair: `npm run seed:neon` (applies schema, seeds demo data if empty).
- Live: https://stockroom-six-kappa.vercel.app

---
# Stockroom

**Every car. Every cost. Clear.** A standalone vehicle inventory and realized gross-profit analytics app. Motordesk remains a separate project and uses a different local database.

## Current workspace: hosted backend

Stockroom is now connected to hosted Supabase project `qwiladsujzxxswbkceqj`. The frontend still runs at http://localhost:3300. Run `npm run dev` (or `npm run build` then `npm run start`) without starting Docker. Hosted login details are in the ignored, private `.env.hosted-login.txt`; the old local demo password does not apply to hosted accounts. The app's `.env.local` contains only public project configuration; server-only seed credentials remain in `.env.hosted`.

Local data and the previous configuration are preserved. To return to the local backend, stop the app, restore `.env.local-backup` as `.env.local`, then follow the local setup below. `setup:local` refuses to overwrite a hosted configuration.

## Run locally

Requires Node 22+, npm and Docker. From this folder:

```sh
npm ci
npm run setup:local
npm run dev
```

Open **http://localhost:3300**. Choose **Fill demo credentials**, then **Open stockroom**.

- `analyst@stockroom.demo` / `Stockroom-Demo-2026!`
- `reviewer@stockroom.demo` / `Stockroom-Demo-2026!`

These are intentionally published local demonstration credentials. Production deployments need their own accounts and credentials. Setup creates an ignored `.env.local` (mode 600), applies migrations and seeds only the dedicated local backend. Re-running the seed preserves existing records. It does not reset demo passwords or overwrite transactions. No Motordesk data is reused.

App port **3300**, Supabase API **55321**, PostgreSQL **55322**. `npm run backend:stop` stops only this Supabase project. Unused Studio, Realtime and analytics services are excluded to reduce resource usage.

## What it does

- Acquisition CRUD: purchase date/price, asking price, stock number, mileage and notes.
- Itemized cost CRUD tied to a vehicle: inspection, repairs, detailing, transport, registration and other costs.
- Sale CRUD: one recorded sale per vehicle, with date, proceeds and reference.
- Per-vehicle ledger with exact costs, days held, gross profit and gross margin.
- Three SQL-backed charts: monthly gross-profit bars, a stock-age capital doughnut, and gross-profit bars by make, with exact figures and sample counts.
- 90/180/365-day sale-period filter; current unsold inventory remains a current snapshot.
- Searchable, paginated inventory with sold/in-stock filters, real model photographs and explicit unknown-model fallback.
- Authentication, row-level security, server-enforced chronology/relationships and optimistic concurrency checks.
- Loading skeletons, empty/error/retry states, accessible dialogs, responsive design and reduced motion.

## Metric definitions

| Metric | Definition |
| --- | --- |
| Vehicle total cost | Purchase price + every recorded vehicle cost |
| Capital in stock | Total cost of vehicles without a sale |
| Realized gross profit | Recorded sale proceeds − purchase price − recorded vehicle costs |
| Gross margin | Sum of realized gross profit ÷ sum of sale proceeds, as a percentage |
| Days held | Sale date − acquisition date; for unsold stock, database current date − acquisition date |
| Time to sell | Average days held among sales in the selected period |

Asking prices are **not** revenue. Unsold vehicles have null profit and margin. No-sales ratios render as “—”. Losses remain negative. Gross profit excludes overhead, financing and taxes. All amounts are AED. Monthly bins include partial boundary months in a rolling-day filter. Date-only transactions use UTC calendar dates. A later cost entry changes the original sale's gross profit; this is a vehicle profitability ledger, not immutable audited accounts or cash-flow accounting.

## Architecture

```mermaid
flowchart LR
  UI[Next / React browser] --> Auth[Supabase Auth]
  UI --> API[PostgREST with user JWT]
  API --> RLS[Owner policies and composite foreign keys]
  RLS --> V[Vehicles]
  RLS --> C[Costs]
  RLS --> S[Sales]
  V --> View[Security-invoker vehicle_financials view]
  C --> View
  S --> View
  View --> RPC[Security-invoker analytics SQL function]
  RPC --> Charts[Charts and stock review]
```

This is a BaaS app: browser CRUD uses the public Supabase key and signed-in JWT. Database policies are the security boundary. SQL does aggregation; the browser formats returned numbers. There is no cached user-data layer or fake API fallback. Lists are limited to ten rows per page; analytic queries see all owned records. Successful changes refresh the ledger and charts. Service-role credentials appear only in ignored seed tooling and never use `NEXT_PUBLIC_`.

See [SCHEMA.md](SCHEMA.md) for tables, constraints, triggers, policies and functions. The separate local setup follows [Supabase local-development configuration](https://supabase.com/docs/guides/local-development/cli-workflows). Views use [security_invoker to preserve RLS](https://supabase.com/docs/guides/database/postgres/row-level-security).

## Photographs

Twelve Wikimedia photographs are bundled locally and optimized by Next Image. They show model families, **not these fictional stock vehicles**; year, trim and color may differ. Sources, authors, licenses and image transformations are recorded in [photo credits](public/cars/CREDITS.md). Missing models display “Photo unavailable.” No external image request is needed at runtime. No AI-generated car photography is presented as real.

## Verification

```sh
npm run typecheck
npm run lint
npm test
npm run test:security
npm run test:photos
npm run build
# While the local app is running on 3300; Google Chrome required:
npm run test:e2e
```

Security tests use two normal authenticated accounts and one anonymous client. They verify cross-owner read/relationship denial, anonymous view/RPC denial, ownership immutability, restricted deletes, duplicate-sale rejection, chronology, stale writes, exact profit reconciliation and sale removal. Temporary fixtures are cleaned up in `finally`.

Browser tests cover photos, reports, period filters, responsive layout/axe accessibility, full vehicle/cost/sale lifecycle, persistent edits, blocked deletion, search empty state, invalid login, database failure/retry and sign-out. See [BUILD_LOG.md](BUILD_LOG.md) for the latest verified outcomes and [evidence](evidence/) for artifacts.

## Submission status

- Local source, provisioning, demo records, schema and build log included.
- Public deployment is live at https://stockroom-six-kappa.vercel.app/. A walkthrough screen recording uses explicitly synthesized narration; see SUBMISSION.md for artifacts.
- Hosted Supabase is configured and seeded. Frontend is deployed at https://stockroom-six-kappa.vercel.app/. Hosted provisioning is guarded by the explicit approved project reference.

Possible future work: acquisition financing, sale settlement transactions, historical stage/audit events and test-drive scheduling. These are not claimed as implemented.

## Hand-in index

See [SUBMISSION.md](SUBMISSION.md), [requirement checklist](task-plan.md), [verification log](VERIFICATION.md) and [deployment handoff](DEPLOYMENT.md). Do not run a production build while the development server uses the same .next directory; stop dev first, then build and start.

## Vehicle photo uploads

Add or edit a vehicle and choose **Vehicle photo**. JPG, PNG and WebP images up to 5 MB are previewed before saving. Uploads persist in the private Supabase Storage `vehicle-photos` bucket; `vehicles.image_path` stores the durable object path. Uploaded photos replace the model reference throughout inventory, overview and detail views. Edit a vehicle to replace or remove its photo.

Storage access is owner-scoped; the browser downloads authorized images into temporary display URLs. These temporary URLs are never saved as the vehicle photo. Bucket policies and upload limits are reproduced by migration `202609200002_vehicle_photos.sql`. Existing installations can run `npm run setup:local` to apply migrations; when enabling Storage on a previously running installation, stop and restart this project's backend once. Existing volumes and records are preserved.

Upload failure leaves the form open and does not save the vehicle. A database save failure attempts to remove the new upload. Replacement/removal/deletion attempts to remove the previous object after the database write succeeds. Storage and SQL are separate operations: interrupted cleanup can leave an unreferenced private object, requiring later housekeeping. Local photos persist in Docker storage volumes; do not delete these volumes if you want to preserve data. Hosted photos require your hosted Supabase Storage service.

Implementation follows [Supabase private bucket access](https://supabase.com/docs/guides/storage/buckets/fundamentals) and [storage RLS policies](https://supabase.com/docs/guides/storage/security/access-control).

## Hosted verification commands

These commands target only the explicitly approved hosted project. Credentials are read from the ignored `.env.hosted` file, never command arguments:

```sh
node --env-file=.env.hosted scripts/security-test.mjs --hosted-project qwiladsujzxxswbkceqj
node --env-file=.env.hosted scripts/photo-security-test.mjs --hosted-project qwiladsujzxxswbkceqj
node --env-file=.env.hosted node_modules/@playwright/test/cli.js test
```

For repeatable hosted provisioning, `node scripts/configure-hosted.mjs qwiladsujzxxswbkceqj` retrieves credentials through the authenticated CLI. `node --env-file=.env.hosted scripts/seed.mjs --hosted-project qwiladsujzxxswbkceqj` preserves existing seeded records.

## Repository contents

This repository contains project source, setup files and text verification evidence. Submission/handoff folders, credentials, screenshots and walkthrough videos remain outside GitHub. Documentation references to those local evidence files describe separately retained artifacts.

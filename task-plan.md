# Stockroom — Task 2 requirement checklist

Each tick below is backed by source or test evidence. Stockroom is an independent project; Motordesk and Drift remain separate.

## Core requirements

- [x] **Full CRUD:** vehicles, itemized costs and sales; save feedback, confirmation dialogs, linked-delete protection and stale-write checks. Browser suite creates, reads, edits and deletes all three entities and checks persistence after reload.
- [x] **Three meaningful visualizations:** monthly realized gross profit and a stock-aging doughnut showing capital grouped by stock age. A third horizontal bar chart compares gross profit by make; a detail table and oldest-stock cards add context. Exact monthly values are also available in a table.
- [x] **Distinct, responsive UI:** navy/blue editorial design, horizontal navigation, real credited car-model photos, button transitions, reduced-motion support, skeletons and empty/error/retry states. Desktop/mobile browser and axe checks pass.
- [x] **BaaS doing real work:** Supabase Auth, PostgreSQL tables, foreign keys, constraints, triggers, indexed paginated queries, a financial view and an analytics RPC. Transactions persist in PostgreSQL.
- [x] **Data-model documentation:** README and SCHEMA document fields, types, relationships, policies, functions, services and setup. The complete schema is reproducible from the migration.

## Authentication and selected advanced options

- [x] **Authentication baseline:** real Supabase email/password sign-in, persistent session, invalid-credential feedback and sign-out.
- [x] **Secure, isolated data:** owner RLS, composite ownership foreign keys and security-invoker analytics. Tests use two ordinary accounts to prove cross-user access is denied.
- [x] **Server-computed analytics:** SQL computes capital, profit, weighted margin, time to sell, monthly bins and aging bands. Tests reconcile report totals against owned transactions.
- [x] **File storage:** private vehicle-photo uploads, previews, replacement/removal, persistent references and owner-scoped bucket policies.
- Not selected: real-time subscriptions. Stockroom implements three advanced options in addition to authentication.

## Documentation requirements

- [x] **Backend choice:** Supabase chosen for SQL analytics, relational integrity, authentication and verifiable RLS — README.
- [x] **Full schema:** field/type/relationship descriptions, diagram and executable migration — SCHEMA.md and supabase/migrations/.
- [x] **Services used:** Auth, Postgres and PostgREST documented; private vehicle-photo Storage bucket; no Edge Function required.
- [x] **Advanced verification:** eight live security/calculation checks and four browser suites — evidence/ and VERIFICATION.md.
- [x] **Setup from zero:** npm ci, Docker, npm run setup:local, npm run dev — README.
- [x] **A way in:** repeatable local seed, two demo accounts and one-click credential fill — README and scripts/seed.mjs.
- [x] **Build log:** decisions, fixes, verification, trade-offs and limitations — BUILD_LOG.md.

## Hand-in deliverables

- [x] Source folder: Tasks/stockroom, with README, schema, migration, seed and tests.
- [x] BUILD_LOG.md and verification artifacts.
- [x] Narrated walkthrough: evidence/stockroom-walkthrough.mp4 (70 seconds, actual browser recording with explicitly synthesized narration); audio/video decode verified.
- [x] Public deployed URL and deployed smoke test — https://stockroom-six-kappa.vercel.app returned HTTP 200 and the expected Stockroom title. Local URL remains http://localhost:3300.

## Validation

- [x] Production build, TypeScript and ESLint.
- [x] Three unit tests.
- [x] Eight live database/security check groups.
- [x] Four Chrome end-to-end suites, including desktop/mobile accessibility and no horizontal overflow.
- [x] Desktop/mobile screenshots reviewed.

- [x] Hosted Supabase: schema, Auth demo accounts, data, private photo bucket, eight database/security checks and five photo-security checks.

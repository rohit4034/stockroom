# Build Log: Stockroom

## Goal & scope decision

Created a separate analytics-first app at the user's request; Motordesk remains in its own folder unchanged during this build. The question is which vehicles earn profit and which tie up capital. Scope is acquisitions, itemized vehicle costs and sales. Excluded CRM, bookings, accounting integrations, finance charges and taxes.

## Stack & tooling

Next.js 16, React, TypeScript, Supabase Auth/Postgres/PostgREST, Recharts, Lucide and locally bundled fonts. Dedicated local Supabase project uses 55321/55322; frontend uses 3300. Reused licensed model photo assets and their attribution, not another app's transaction data. Node 22 handles the current Supabase SDK.

## Decisions & trade-offs

- Three related transactional tables produce actual gross-profit and holding-time metrics. Asking value is never treated as revenue.
- Security-invoker view pre-aggregates costs before joining sales. RLS applies to every read and aggregate.
- Composite ownership foreign keys, row locking on chronology checks, one sale per vehicle, restricted deletion and stale-write filters keep the ledger consistent.
- Date-only records avoid invented timestamps. Late costs restate a vehicle's sale profit; this is explicitly not audited accounting.
- Horizontal navigation, a dark editorial header and blue analytical panels distinguish Stockroom from Motordesk and Drift. Charts include exact-value tables and do not rely on animation.
- Real model photos are local, credited references with an honest fallback for unknown models.

## Hard parts

- Used separate Docker ports and a separate auth storage key so the existing apps continue running independently.
- Trigger branches explicitly access only fields present on their table's row type.
- Seeding creates synthetic dates across multiple months, including slow-moving vehicles and loss-making sales, to exercise the analytical states.

## Verification

- Typecheck, ESLint and production build passed.
- Three model tests passed.
- Eight live security/calculation checks passed: anonymous and cross-user denial, composite relationships, restricted deletion, ownership protection, exact profit/margin, duplicate sale/date validation, stale-write behavior, report reconciliation and sale removal.
- Browser checks are recorded separately in `evidence/browser-tests.json` after execution.

## Known limitations

Public deployment is not completed. The walkthrough uses clearly identified synthesized narration. Demo photographs may differ in trim, color and year. Single-currency AED only. No overhead/tax/financing allocation, transaction settlement, immutable audit history. Data is fictional and explicitly labeled. Mid-range-device performance has not been benchmarked.

## Time spent

Built in this interactive session; no reliable phase stopwatch was kept. Most work went into relational integrity, SQL analytics, separate provisioning, UI/ledger interactions and verification.

## Final integration and review

- Fixed the stalled local preview by restarting a production build and allowing 127.0.0.1 development assets explicitly.
- Traced first-load analytics failures to a precise Auth/PostgREST token clock mismatch. Added at most two delayed retries for the explicit “JWT issued at future” read rejection, without replaying writes.
- Browser accessibility review found insufficient text contrast and a mobile table without keyboard focus. Both were fixed; desktop/mobile overview scans now pass without violations.
- Extended browser verification to all entity edits, persistent recalculations and a second user's no-sales state. Four complete browser suites passed.
- Formatted source, scripts and tests for review. Added requirement-by-requirement checkmarks, verification log, deployment handoff and submission index.
- Created a walkthrough transcript and recording script. Narration is explicitly synthesized, not presented as the developer's voice.
- Public deployment requires hosted Supabase and frontend connections. Suggested both available integrations; did not mark an unverified public deployment complete.

- Added three distinct charts at the user’s request: monthly gross-profit bars, a stock-age capital doughnut, and horizontal gross-profit bars by make. All use database-computed values and provide exact supporting figures.

- Final three-chart browser run: 4 suites passed, including zero axe violations on the tested desktop/mobile overview. Production build, lint and typecheck passed. Exported and decoded a 70-second H.264/AAC MP4 walkthrough with synthesized narration; stored the transcript and reproducible recording script.

## Persistent vehicle photos

- Added optional vehicle-photo upload, client image decoding/size validation, preview, replacement and removal to add/edit forms. Uploaded images override reference photography in every vehicle view.
- Created a private Storage bucket and owner-folder RLS, plus a durable `image_path` column and ownership constraint. New objects are uploaded before committing the vehicle; failed saves attempt cleanup. Separate services mean interrupted cleanup can leave a private orphan (documented).
- Enabled the local storage container without resetting the existing database. Updated provisioning to apply pending migrations on existing installations.
- Production build, lint, unit tests and all four browser suites passed. The CRUD browser test now also verifies unsupported file rejection, upload-failure recovery, replacement, image decoding after reload and removal.
- The previous walkthrough predates photo uploads; the feature is verified by the updated browser suite and documented here.
- Five live photo-security checks passed: exact-byte owner download, denied anonymous/cross-user reads and signing, denied cross-user writes/deletes, enforced MIME/5 MB limits, and rejected foreign-owner photo references. Evidence: evidence/photo-security-tests.json.

## Hosted Supabase connection

- Verified CLI access to the user-selected project `qwiladsujzxxswbkceqj`; confirmed zero public tables, accounts and buckets before changes.
- Previewed and applied exactly the two migrations; no reset or existing-data deletion. Seeded separate hosted demo accounts with a generated password stored only in ignored local files.
- Backed up local configuration, retained local database volumes, and rebuilt the frontend using hosted public credentials. Service-role credentials stay outside the browser environment. Auth storage keys now distinguish local and hosted projects.
- Eight hosted database/security check groups and five hosted photo-security groups passed, including calculation reconciliation and denied cross-account photo access.
- Added explicit project guards for remote seeding/testing. Local setup refuses to silently replace a hosted configuration. Public frontend hosting is still pending.
- All four hosted browser suites passed (22.4s): three charts and responsive/accessibility checks, full CRUD with persistent photo replacement/removal, isolated second-account views, and login/network-error recovery. Evidence: evidence/hosted-browser-tests.json.

## Public deployment and final security handoff

- Corrected the Vercel production variables after detecting a swapped/misnamed Supabase URL and anon-key entry. Production now contains only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`; the service-role key remains outside Vercel/browser configuration.
- Deployed the frontend to https://stockroom-six-kappa.vercel.app and verified the root response returned HTTP 200 with the expected Stockroom title.
- Recorded the public URL and smoke test in SUBMISSION.md, DEPLOYMENT.md, VERIFICATION.md and task-plan.md. Existing hosted RLS, private Storage, cross-account and anonymous-denial evidence remains the security basis for the submission.
- No credentials were added to the hand-in files. The hosted demo password has appeared in local working context and should be rotated before broad public sharing.

## Public deployment confirmation

Live URL: https://stockroom-six-kappa.vercel.app/
The user confirmed both deployed apps work. Deployment is complete. This confirmation is distinct from automated verification; see deployed test evidence for its actual results.

# Stockroom submission

- **Project:** Stockroom — vehicle inventory and gross-profit analytics.
- **Source:** Tasks/stockroom.
- **Local URL:** http://localhost:3300.
- **Public URL:** https://stockroom-six-kappa.vercel.app
- **Deployment smoke test:** HTTP 200; page title `Stockroom — Every car. Every cost. Clear.`
- **Hosted demo login:** analyst@stockroom.demo; private credentials in .env.hosted-login.txt (not committed).
- **Hosted isolation demo:** reviewer@stockroom.demo; same hosted demo password.
- **Setup/features/architecture:** README.md.
- **Full data model:** SCHEMA.md and supabase/migrations/202609200001_stockroom.sql.
- **Build log:** BUILD_LOG.md.
- **Requirements checklist:** task-plan.md.
- **Verification log:** VERIFICATION.md; machine-readable results and screenshots in evidence/.
- **Walkthrough:** evidence/stockroom-walkthrough.mp4 — generated screen recording with synthesized narration. Transcript: evidence/walkthrough-narration.txt.
- **Deployment handoff:** DEPLOYMENT.md.
- **Security verification:** hosted RLS and private-photo evidence in evidence/hosted-security-tests.json and evidence/hosted-photo-security-tests.json.

The local implementation and automated verification are complete. Hosted database/auth/storage are provisioned. Public frontend deployed at https://stockroom-six-kappa.vercel.app/ and user-confirmed working.

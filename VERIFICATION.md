# Stockroom verification log

## Automated checks

| Check | Outcome | Evidence |
| --- | --- | --- |
| TypeScript, ESLint, production build | Passed | Build output; rerunnable npm commands in README |
| Public Vercel deployment smoke test | Passed | `https://stockroom-six-kappa.vercel.app` returned HTTP 200 and the expected page title |
| Model validation | 3 tests passed | tests/model.test.ts |
| Live database/security | 8 check groups passed | evidence/security-tests.json |
| Chrome browser flows | 4 suites passed | evidence/browser-tests.json |
| Desktop/mobile WCAG 2 A/AA + 2.1 AA scan | No axe violations on the tested overview | Browser suite 1 |
| Mobile horizontal overflow | None at 390px | Browser suite 1 |
| Three chart renderers | Monthly bars, aging doughnut and make-profit bars verified | Browser suite 1 |
| Real model images | Loaded with nonzero natural width | Browser suite 1 |

Automated accessibility coverage is not a claim of a complete manual accessibility audit. Performance on physical mid-range hardware has not been measured.

## What was exercised

1. Sign in to the analyst account, load real SQL analytics, change the sale period, inspect photographs and responsive layout, and search for a missing vehicle.
2. Create a vehicle, edit its asking price, add a cost and record a sale. Reload, edit the cost, edit sale proceeds and verify recalculated gross profit. Attempt an invalid linked deletion, then remove the sale, cost and vehicle in the valid order.
3. Sign in to the reviewer account, verify the no-sales state and confirm an analyst stock number is absent.
4. Submit incorrect credentials, recover with valid credentials, abort database requests, verify the error, retry successfully and sign out.
5. Query the API with anonymous and two normal authenticated clients. Verify RLS, owner relationships, immutable ownership, restricted deletion, date constraints, duplicate sales, stale writes, exact calculations and SQL totals.

## Exact calculation example

A purchase of AED 1,000 plus a cost of AED 125 and sale proceeds of AED 1,500 produces AED 375 gross profit and 25% gross margin. Updating the cost to AED 225 produces AED 275 profit. Updating sale proceeds to AED 1,600 produces AED 375 profit. Removing the sale returns the car to unsold stock with null realized profit.

## Problems found and resolved

- A development preview stayed on its startup screen after build/dev artifacts were mixed. Restarted with the production build and allowed the local 127.0.0.1 origin for development assets.
- Fresh local tokens could be rejected with “JWT issued at future.” Added a bounded retry only for this explicit rejection on reads and the read-only analytics RPC. Writes and unrelated authentication errors are never automatically retried.
- Axe found low-contrast secondary labels. Darkened those colors and reran desktop/mobile scans.
- A horizontally scrolling mobile table could not receive keyboard focus. Added focusable, labeled regions and reran the scan.

## Visual artifacts

- evidence/desktop.png
- evidence/mobile.png
- evidence/stockroom-walkthrough.mp4 (70-second screen recording with synthesized narration; audio/video decode verified)
- evidence/walkthrough-narration.txt (editable narration transcript)

## Reproduce

Start the dedicated backend and app as described in README. Run npm test, npm run test:security and npm run test:e2e. Chrome and Docker are needed for the latter two checks. Browser and database tests create temporary synthetic records; the passing lifecycle removes its browser fixture and the security runner cleans up in finally.

Public deployment verification passed after connecting the hosted backend and frontend. The live URL is recorded in SUBMISSION.md and DEPLOYMENT.md.

## Regenerating the walkthrough

The included MP4 is a genuine local browser recording with explicitly synthesized narration. The editable transcript is in evidence/walkthrough-narration.txt. On macOS, create narration with `say -v Samantha -r 170 -o evidence/walkthrough-audio.aiff -f evidence/walkthrough-narration.txt`, then convert it with `afconvert -f WAVE -d LEI16 evidence/walkthrough-audio.aiff evidence/walkthrough-audio.wav`. With the app running and FFmpeg installed, run `node scripts/record-walkthrough.mjs`. Set FFMPEG_BIN if its executable is outside PATH. This tooling is optional; FFmpeg is not needed to run Stockroom. Use your own spoken narration if the reviewer requires the applicant's personal voice.

## Photo-upload verification

The full CRUD browser suite now uploads a real JPEG, rejects an unsupported SVG, simulates a failed Storage request, retries, replaces the image, reloads and checks successful image decoding, then removes it. Build, lint, unit tests and all four browser suites passed after this change. Run `npm run test:photos` for direct private-bucket isolation, MIME/size and reference-ownership checks; results are written to `evidence/photo-security-tests.json`. The existing narrated walkthrough predates the upload feature.

All five direct photo-security checks passed; see evidence/photo-security-tests.json. Existing local records were preserved while enabling Storage.

## Hosted Supabase

The user-selected project `qwiladsujzxxswbkceqj` now runs the same migrations, account isolation, analytics and private Storage. Hosted checks passed: eight database/security groups (`evidence/hosted-security-tests.json`) and five photo-security groups (`evidence/hosted-photo-security-tests.json`). The frontend is deployed at https://stockroom-six-kappa.vercel.app and the root smoke test returned HTTP 200.

All four end-to-end browser suites passed with hosted Supabase (22.4s), including photo upload persistence after reload. Evidence: evidence/hosted-browser-tests.json. Build and lint passed for the hosted configuration.

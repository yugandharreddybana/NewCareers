# Synthetic persona and test-data plan — Session 2

## Session 6 fictional-user outcome

Persona P05 was created as `audit-session6-p06@careerops.test` in the isolated H2 database after the `references` entity mapping fix. OTP verification, signup and API login passed. Fictional Discovered, Applied and Interview rows were inserted only into that isolated database; the final DB query shows Discovered soft-deleted and Applied/Interview active. A fictional watchlist remained paused with alerts disabled. The earlier session's account-creation failure remains historical evidence. See `11_VERIFICATION_RESULTS.md`.

**Synthetic persona and expert usability evaluation. This is not feedback collected from actual customers.** These fictional records exist only as test inputs. No accounts were created, no production or existing local database was changed, and no claim is made about real user opinion.

## Personas

All 15 are specified in `fixtures/synthetic-data.json` with `audit-2026-12-07` namespace and `example.test` emails.

| ID | Fictional scenario | Primary flow and edge case |
|---|---|---|
| P01 | Recent graduate | First signup, sparse experience, junior job matches, tailored CV |
| P02 | Experienced job seeker | Rich profile, senior matching, multiple skills and cover letter |
| P03 | Non-technical user | Plain-language onboarding and navigation |
| P04 | Incomplete-profile user | Profile gate and helpful recovery |
| P05 | Returning user | Persisted profile, prior job evaluation and saved materials |
| P06 | Many applications | Mixed Discovered/Applied/Interview stages, pipeline clearing and pagination |
| P07 | Multiple CV formats | PDF/DOCX, corrupt/misleading/empty/oversized files and replacement behavior |
| P08 | Mobile-only user | Responsive layout and touch controls |
| P09 | Keyboard-only user | Focus, dialogs, tabs and file upload access |
| P10 | Slow-network user | Loading, retries and job-source failure feedback |
| P11 | Invalid-data user | Bad email, URL, dates, UUID, long text and Unicode |
| P12 | Expired-session user | Refresh, redirect and draft preservation |
| P13 | Unauthorized cross-account user | Try another synthetic account's jobs, CVs, skills |
| P14 | Repeated-click user | Double fetch, duplicate skill request and repeated status update |
| P15 | Returning after interruption | Refresh/back while onboarding, import or skill run is pending |

## Available fictional data

- `fixtures/synthetic-data.json`: 15 accounts/personas, five profile variants, four fictional jobs including a duplicate listing, three mixed-stage application records, cover-letter and interview-preparation inputs, and invalid-input recipes. All names, organizations, schools and URLs are fictional. `example.test` is reserved for testing.
- `fixtures/valid-cv.pdf` and `valid-cv.docx`: minimal synthetic CVs for upload and parser checks. `valid-cv.txt`/`.md` are text-format boundary cases; upload endpoints are expected to accept only supported formats.
- `fixtures/corrupt.pdf`, `misleading.pdf`, `empty.pdf`, `oversized.pdf`: corrupt structure, mismatched ZIP magic/extension, empty file and >5 MB boundary. `fixtures/generate-fixtures.py` regenerates them deterministically.
- Multipart filenames such as `../resume.pdf`, duplicate requests, expired sessions and long text are *request metadata or test-runtime constructions*, not unsafe filesystem paths in the fixture directory.
- Tests should also use `null`, omitted, empty and whitespace fields; case/Unicode variants (`SQL`, `sql`, `  SQL  `, `Éire`, emoji); invalid dates (`2025-02-30`), IDs and URLs.

## Isolation and cleanup strategy for Session 3

1. Use only a new, uniquely named temporary H2 database path, for example `$env:TEMP\NewCareers-audit-2026-12-07\careerops`, via `H2_DATABASE_PATH`; never use the default `%USERPROFILE%\.careerops\db` path. Check for an existing listener and do not use `scripts/start-backend.ps1` because it stops port 8100.
2. Start backend with the `test` profile and no production credential exports. Inspect the effective local config before invoking integrations. Disable or stub mail, Stripe, job-source calls and AI providers; do not send fictional mail to a real domain or submit external applications. Use seeded/mock jobs or request interception where practical.
3. Name synthetic accounts with the `audit-2026-12-07` namespace. Use a separate browser profile/context for each persona and never reuse the pre-existing dev account for destructive cases.
4. Record generated IDs and creation steps in Session 3 logs. Never delete existing user data. When finished, stop only processes started by the audit, verify the exact isolated database path, then remove that uniquely named temporary directory with one shell end-to-end. Keep repository fixtures for reproducibility.
5. Do not exercise workspace invitations or Auto-Apply submissions: both are outside confirmed product scope. Test only that such UI/API paths are unavailable after future remediation.

## Test priorities by finding

| Finding | Persona/data | Expected result |
|---|---|---|
| AUD-004 pipeline clear | P06 mixed-stage rows | Active application history remains |
| AUD-005 Auto-Apply scope | P02 job detail and billing | No app-submission promise or action |
| AUD-006 workspaces | P02 private account | No workspace invitation or sharing |
| AUD-007 Kanban stage | P06 plus invalid stage | Defined stages only, consistent counts |
| AUD-008 watchlist fake matches | P05, empty candidate set | Zero real jobs → zero alerts/counts |
| AUD-009 fetch failure | P10, injected source failure | Failure distinct from genuine zero matches |

## Completion and limits

Phase 4 exit criteria: all 15 personas documented; JSON and CV edge fixtures generated; synthetic labeling and cleanup method recorded. This is preparation only. Browser, API and accessibility outcomes remain unobserved until Session 3. The backend Java suite's compilation blocker remains unresolved under the no-code-before-Phase-8 rule.

## Session 3 synthetic observations

- P01 sign-up: empty submit gave a clear name error; valid fictional details produced a signup intent and opened onboarding without an auth session.
- P07 CV boundaries: unsupported `.txt` and >5 MB PDF were rejected before upload; a minimal valid PDF parsed via regex and the app prompted manual experience entry when no role was found. DOCX, corrupt and empty cases were not run.
- P15 interruption: refresh from Experience reset the form to Basic Info and 0% (AUD-011). This is an observed usability failure in a synthetic browser, not real customer feedback.
- P05 account setup: isolated H2 registration failed after successful OTP verification (AUD-010), so authenticated persona flows P02, P05, P06, P10, P13 and P14 were not executable in this session.
- P08/mobile: login and signup routes had no horizontal overflow in a mobile viewport; full mobile interactions were not run. P09/keyboard behavior was not exercised.
- Signed-out profile, job, Kanban, workspace and auto-apply GET requests returned 401. No invitations or applications were sent.

The audit database was uniquely named `E:/NewCareers/.audit-runtime-20261207/careerops3`; prior failed setup attempts also produced `careerops` and `careerops2` files in that same audit-owned directory. Preserve them as isolated evidence until authenticated tests can be reproduced. They contain only fictional test data. Do not delete the directory while a service holds it open; if later removing it, first verify its resolved path is under `E:/NewCareers`, stop only audit-started processes, and remove it with PowerShell `Remove-Item -LiteralPath ... -Recurse`.

## Expert usability assessment

**Synthetic persona and expert usability evaluation. This is not feedback collected from actual customers.** Assessment is limited to routes and interactions actually observed in Session 3. Authenticated features remain unassessed in the browser.

| Dimension | Observed evidence / assessment |
|---|---|
| First impression and terminology | Login, signup, reset and pricing pages render with clear primary headings. Onboarding says “perfect match,” while observed parser fallback can find no roles; matching claims need later validation. The “AES-256 End-to-End Encryption” trust claim on onboarding was seen in UI but not independently verified. |
| Navigation and discoverability | Signup leads directly to a three-step onboarding flow. Signed-out protected routes consistently redirect to login with a session-expired explanation. The redirect wording may imply expiry to a first-time visitor; copy review is warranted. |
| Forms and validation | Empty signup produced a specific name error. CV picker accepted a PDF and rejected unsupported type/oversize with specific messages. Native URL input validation interrupted a bad URL test; custom URL error behavior remains unverified. |
| Feedback and recovery | CV parse completed and warned that experience was not detected. Refresh lost the current onboarding step and visible form state (AUD-011), creating repeat-work and abandonment risk. |
| Mobile and keyboard | Login and signup had no horizontal overflow at the tested mobile viewport. A cookie banner covered lower page content until dismissed. Keyboard focus, screen reader announcements and upload activation were not exercised. |
| Performance perception | Sample routes loaded in roughly 1–4 seconds on local services. CV parse completed in under a second server-side, but overall user-perceived timing was not benchmarked. No slow-network simulation was run. |
| Trust and privacy clarity | Signup explicitly asked for terms and AI processing consent. The visible security statement requires a separate technical substantiation check in Phase 6. No actual customer or production data was present. |
| Unnecessary steps / scope | Source-visible Auto-Apply and workspace paths conflict with the user's clarified individual, self-application product scope. Their signed-out routes were protected; no authenticated interaction was attempted. |

Persona disposition: P01, P07, P08 and P15 have direct browser observations; P05 has an isolated registration blocker; P02–P04, P06, P09–P14 remain planned or source-only. This is explicit incomplete coverage, not a claim of user testing.

# Flow coverage matrix — Session 3 / Phase 5


## Session 6 follow-up

Fresh isolated H2 signup and login now returned 200 after the reserved-column entity fix; normal-user API access to `/auth/me`, `/jobs`, `/watchlists` and `/kanban/columns` returned 200. Browser login used valid cookies but routed an incomplete-onboarding account to signup, so a full protected product journey was not completed. An isolated API/database pipeline check preserved Applied and Interview after clear; watchlists stayed paused; retired Auto-Apply/workspace API paths returned 404. See `11_VERIFICATION_RESULTS.md` for raw artifacts and limits. The Session 3 matrix below remains the original pre-fix observation, not the final status.

**SYNTHETIC AUDIT.** Chrome headless against audit-owned Vite `:15173` and Spring `:18100`, using isolated H2 `E:/NewCareers/.audit-runtime-20261207/careerops3`. No production account, external job source, real email, job application or workspace invitation was used. HTTP 429 was not observed. Raw status and screenshot evidence: `browser-probe-results.json`, `browser-signup-results.json`, `browser-onboarding-results.json`, `api-synthetic-account-results.json`, `api-unauthorized-results.json`, and `screenshots/`.

Legend: **PASS** observed intended behavior; **FAIL** observed defect; **BLOCKED** dependent flow could not be executed because isolated account registration failed; **NOT RUN** not exercised; **SOURCE** inspected in Phase 3, not browser verified. Route status 200 alone is not a functional pass.

| Flow | Happy path | Negative / boundary | Unauthorized | Duplicate / interruption | Mobile / keyboard | Console / network |
|---|---|---|---|---|---|---|
| Sign-up | PASS: valid form submitted to `signup-intent` 200 and reached onboarding; no session cookie | PASS: empty submit showed “Please enter your full name.” | N/A public route | NOT RUN duplicate email; signup intent retained through navigation | PASS: mobile route rendered with no horizontal overflow; keyboard signup not run | No page errors on signup; CSRF 200 |
| Login / reset | BLOCKED: isolated account `POST /auth/signup` returned 500 | NOT RUN invalid credentials/reset send | PASS: signed-out dashboard redirected to login with session-expired message | NOT RUN | PASS: mobile login and desktop reset route rendered without overflow; keyboard not run | Initial desktop login showed one unidentified 404 resource; no page exception |
| Onboarding / CV import | PASS: synthetic PDF `parse-cv` 200, advanced to Experience; parser detected 0 roles and warned user | PASS: `.txt` and >5 MB PDF rejected by client; `valid-cv.pdf` selected. Invalid URL result inconclusive because native `type=url` constraint intercepted it | Public pre-account parse path worked with signup intent | FAIL: refresh on Experience reset to Basic Info and 0% completion, with CV and typed input absent from view | NOT RUN mobile/keyboard upload. Dropzone has keyboard handler in source only | No page error, parse 200. No external AI key; regex fallback used |
| Profile / job discovery | BLOCKED: account creation failed before authenticated browser access | NOT RUN | PASS: GET `/profile`, `/jobs`, `/jobs/recommended` all 401 signed out | NOT RUN | NOT RUN | Auth API 401 as expected |
| Pipeline / application tracking | BLOCKED: account creation failed; mixed-stage clear not executed | NOT RUN | PASS: GET `/kanban/columns` 401 signed out | NOT RUN | NOT RUN | Source finding AUD-004 remains unverified at runtime |
| Tailored CV, cover letter, skills | BLOCKED: no authenticated account; AI providers disabled in isolated setup | NOT RUN | NOT RUN | NOT RUN | NOT RUN | Source and unit findings only |
| Billing | PASS: public pricing page and `/billing/plans` 200 | NOT RUN checkout or webhook | N/A public pricing | NOT RUN | Desktop route rendered; mobile billing not run | No page error on billing |
| Workspaces (out of scope) | SOURCE: route and API exist; do not create/invite | N/A | PASS: signed-out route redirected to login, GET `/workspaces` 401 | NOT RUN | NOT RUN | Retirement still required per AUD-006 |
| Auto-Apply (out of scope) | SOURCE: route and API exist; do not start/approve runs | N/A | PASS: signed-out route redirected to login, GET `/auto-apply/history` 401 | NOT RUN | NOT RUN | Retirement still required per AUD-005 |
| Admin | BLOCKED: no authenticated account; admin role unavailable | NOT RUN | NOT RUN | NOT RUN | NOT RUN | NOT RUN |

## Runtime blocker

The audit-only backend started and passed `/api/health`, but registration failed after OTP verification. `POST /api/v1/auth/signup` returned 500 with correlation ID `a9244e0eb6b7`; server SQL error `42122 / 42S22: Column "REFERENCES" not found` while inserting `careerops.user_profiles`. Fresh H2 startup had also logged a failed `section_order text[]` DDL alteration. This is an isolated H2 schema/setup defect for Phase 5, not evidence that the PostgreSQL production path fails. The working tree's `h2-init.sql` and profile model were concurrently modified by another actor; this audit did not edit them. Do not attribute the observed failure to those uncommitted changes without a frozen-build comparison. Authenticated flows remain **BLOCKED**, not passed.

## Browser limitations and follow-up

- Browser probe used Chrome because Playwright's bundled Chromium was unavailable. Navigation checks were 10 routes across desktop/mobile; no horizontal overflow observed. Fast redirect navigation aborted two `Login.tsx` requests, consistent with navigation cancellation and not classified as defects.
- CV fixture is minimal and contained no parseable job history; zero extracted roles is expected for that file. Parser compatibility was observed only for one valid PDF, not DOCX/corrupt/empty cases.
- No 429 was observed. No retry helper from the existing E2E suite was used.
- Phase 8/9 should repair isolated account setup and test authenticated matching, preservation of active application history, CV/cover letter/skill preparation, ownership, and mobile/keyboard workflows with isolated synthetic users. Do not use the shared E2E helper's 429 retry behavior.

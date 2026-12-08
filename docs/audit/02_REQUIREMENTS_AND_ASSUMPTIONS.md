# Requirements and assumptions — Session 1


## Session 6 decision check

The three user-confirmed invariants remain unchanged: preserve tracked application history; users submit all applications themselves; every account has one user and no workspace. The audit verified a conservative discovery clear and unmapped Auto-Apply/workspace HTTP routes in isolation. Remaining organization code and historical records were not removed, so account-wide single-owner enforcement remains a release check. Source-CV multiplicity, historical stage policy beyond the conservative retention rule, and referrals/networking scope still await user decisions.

## User-confirmed product decisions — 2026-12-07

These answers supersede conflicting repository copy and earlier inferred rules:

1. **Preserve active application history.** Clearing or refreshing the discovery pipeline must not remove jobs the user has marked as actively applied/interviewing. Exact stage list and archival UX still need validation, but preservation is confirmed.
2. **No job submission by this application.** The app identifies jobs that match the individual's profile and helps prepare a custom CV, cover letter and other skills. The individual applies to each job entirely on their own. No automated or simulated “submitted by the app” success claim belongs in the intended product.
3. **No workspaces or collaboration.** Each job seeker is the sole user/owner of their own account and data. Mentor/reviewer/member invitations, shared workspaces and collaborative notes are outside product scope. “Owner” here is interpreted as the individual account holder, not a workspace role.

Requirement IDs: R-09 preserve active application history; R-10 recommendation/preparation only, never application submission; R-11 private individual accounts with no workspace. These are confirmed by the user. Product scope changes will be assessed in Phase 8 before application-code edits in Phase 9.

Sources: `README.md`, `PRODUCT.md`, `docs/LOCAL_ENV.md`, `frontend/src/App.tsx`, `frontend/src/components/ProtectedRoute.tsx`, `backend/src/main/java/com/careerops/config/SecurityConfig.java`, `backend/src/main/java/com/careerops/security/PublicPathPolicy.java`, controller/service/DTO declarations. “Confirmed” means explicitly documented or coded, not independently verified in a browser.

## Confirmed in source or product documents

| ID | Requirement | Source | Verification state |
|---|---|---|---|
| R-01 | Job seekers manage discovery, matching, application pipeline, outreach and interview preparation in one account. | `README.md`, `PRODUCT.md` | Static only |
| R-02 | Guest routes include login, signup and password recovery; protected pages redirect guests to login. | `App.tsx`, `ProtectedRoute.tsx` | Unit suite has failures; browser pending |
| R-03 | Users who have not completed onboarding are routed to onboarding, with selected billing exceptions. | `ProtectedRoute.tsx` | Static only |
| R-04 | Admin UI routes require `ADMIN`; backend admin methods/controllers use `@PreAuthorize`. | `ProtectedRoute.tsx`, admin controllers | Authorization tests pending |
| R-05 | Browser auth uses session/refresh cookies and CSRF double-submit; refresh token is not returned in login JSON. | `README.md`, security filters | Static only |
| R-06 | A job detail lookup is scoped to the current user's `UserJob`, and `/jobs` requires a profile. | `JobsController.java` | Static only |
| R-07 | Local test startup is intended to use H2, port 8100; backend unit tests use in-memory H2. | `README.md`, application-test properties | Baseline test compile fails |
| R-08 | Production build requires CAPTCHA site key for onboarding email verification. | `frontend/vite.config.ts` | Build guard observed |

## Inferred rules awaiting confirmation

| ID | Inference | Evidence | Risk if wrong |
|---|---|---|---|
| I-01 | A user's jobs, CVs, profile and skill results should be private to that user. | Confirmed individual-account scope; user-scoped repository lookups | Cross-account data exposure |
| I-02 | AI evaluation and preparation are advisory; the app must never submit an application. | User-confirmed R-10 | Unauthorized or misleading application claim |
| I-03 | The intended launch audience and job ranking are Ireland centered. | `PRODUCT.md`, source feeds, Europe/Dublin schedulers | Incorrect localization or ranking |

## Conflicts and missing requirements

- `README.md` says the local test profile can boot without secrets, while the frontend production build requires a CAPTCHA site key. This is a build configuration requirement, not necessarily a runtime conflict.
- Exact job-stage transition labels and retention/undo periods are not specified. Preservation of active application history is confirmed.
- The expected behavior when external AI/job sources are unavailable is not fully specified.
- Workspace functionality and auto-apply are present in the repository but conflict with user-confirmed product scope. They are audit findings, not missing requirements.
- Subscription entitlements for job matching, CV tailoring, cover letters and other preparation skills need explicit acceptance criteria. Auto-apply entitlements should not be sold.
- No requirement specifies minimum supported browser, WCAG level, or performance budget.

## Assumptions used for safe testing

- Existing user data, even in local H2, is treated as real and preserved. New test data must be explicitly synthetic and isolated in later sessions.
- Backend unit tests are intended to run with in-memory H2, not the file-backed runtime H2 database.
- No external service should be invoked during Session 1 baseline checks.

## Questions still open

- Which manually tracked statuses count as “active application history” beyond Applied and Interview (for example Offer, Rejected, Withdrawn)? Safest interim interpretation: preserve every user-tracked status except purely discovered/saved jobs.
- Whether other social features such as referrals or networking contacts remain in scope is not determined by the no-workspace decision; do not remove them by assumption.
- Should a user retain multiple uploaded *source* CVs, or just one base CV plus many tailored versions? `CvService.upload()` currently purges prior uploaded CV records, while separate resume-version functionality exists. This needs confirmation before any retention change.

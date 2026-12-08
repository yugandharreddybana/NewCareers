# Findings register


## Final Session 6 status

AUD-002 is FIXED_AND_VERIFIED by the full 356/356 frontend suite. AUD-014 is FIXED_AND_VERIFIED only for the four tested public pages, with incomplete contrast nodes and protected pages still open. AUD-010's signup/login symptom is fixed on fresh normal H2 after quoting the entity's `references` column, but its `section_order text[]` DDL warning remains. AUD-004, AUD-005, AUD-006, AUD-007 and AUD-008 have source fixes plus isolated API/database evidence; they remain below the contract's full verification bar because the backend Java suite cannot compile and browser coverage is partial. AUD-009, AUD-012 and AUD-013 have source fixes with insufficient failure-path/adversarial runtime tests. AUD-001 and AUD-011 remain open. AUD-003 remains informational. The original findings below are historical reproduction records; final evidence and limits are in `11_VERIFICATION_RESULTS.md` and `12_FINAL_AUDIT_REPORT.md`.

## Session 5 remediation status (supersedes older per-finding implementation labels below)

Source fixes are in place for AUD-004, AUD-005, AUD-006, AUD-007, AUD-008, AUD-009, AUD-012, AUD-013 and AUD-014. AUD-014 has a four-page post-fix axe recheck with zero reported violations and some incomplete contrast checks. AUD-001 is partial: two stale profile tests are migrated, but further obsolete AI/delivery/tailoring tests block the full Java suite. AUD-002 remains six baseline frontend failures after a new scope-related billing assertion was repaired and its focused test passed. AUD-010 isolated H2 registration and AUD-011 onboarding refresh are open. AUD-003 remains a deployment configuration note. None of the source-only fixes is claimed as an authenticated end-to-end pass; exact commands, coverage and limits are in `10_FIX_IMPLEMENTATION_LOG.md`.

## AUD-012 — Job description fetch can follow an unvalidated redirect

- Category: SSRF; Status: PROBABLE (source path, no network exploit attempted); Severity: High; Confidence: High for redirect gap, conditional for exploitability.
- Requirement/invariant: Server-side job URL fetching must not reach private or reserved network addresses, including after redirects.
- Affected flow: Job detail description enrichment. Trust boundary: externally supplied job feed URL → backend network.
- Files: `backend/src/main/java/com/careerops/security/SafeUrlFetcher.java:18-53`, `backend/src/main/java/com/careerops/service/JobDescriptionEnrichmentService.java:190-210`.
- Reproduction: Supply a public job URL whose response redirects to an internal URL, then trigger description enrichment in an isolated network fixture. No such request was sent in this audit.
- Expected: Reject every resolved destination and redirect hop. Actual source behavior: `validateFetchUrl(url)` checks only the initial URL; `Jsoup.connect(safeUrl).followRedirects(true).get()` follows later locations without calling that validator. DNS resolution also occurs separately from the fetch.
- Impact: A malicious or compromised upstream listing could cause backend requests to internal services if redirects are honored. Whether a user can inject an arbitrary source URL through a public endpoint was not established; the reviewed source feeds are external input.
- Recommended fix: Disable redirects or validate each hop against a pinned allowed address and scheme, including after DNS resolution; add an isolated redirect-to-loopback regression test.
- Implementation status: Not started. Verification status: Not verified.

## AUD-013 — LinkedIn ZIP parser has no decompressed-content budget

- Category: Resource exhaustion / unsafe upload; Status: PROBABLE (source path, no ZIP bomb executed); Severity: Medium; Confidence: High for missing cap.
- Requirement/invariant: A small compressed upload must not consume unbounded CPU or memory after decompression.
- Affected flow: Authenticated `POST /profile/import/linkedin`.
- Files: `backend/src/main/java/com/careerops/service/LinkedInImportService.java:53-61,137-176`.
- Reproduction: In an isolated test, upload a ZIP under the configured 5 MB multipart request cap with highly compressible `Positions.csv` containing many rows. Do not run against any existing user or shared service.
- Expected: Reject at a bounded decompressed byte, row, field and entry count before accumulating rows. Actual source behavior: `file.getSize()` checks compressed size (20 MB service limit); `ZipInputStream` and `BufferedReader.readLine()` loop until EOF, adding each CSV row to a list without an explicit decompressed or row cap. The global multipart cap limits input bytes but not expansion.
- Impact: An authenticated account could exhaust worker memory/CPU. Virus scanning does not establish a decompression budget, and it may be disabled by configuration.
- Recommended fix: Count decompressed bytes, entries, rows and line lengths while streaming; stop with 413/422 at explicit limits and add a small compressed expansion fixture test.
- Implementation status: Not started. Verification status: Not verified.

## AUD-014 — Public-page text and links fail contrast checks

- Category: Accessibility; Status: CONFIRMED by axe and visual review; Severity: Medium; Confidence: High.
- Requirement/invariant: Text must meet WCAG AA contrast and links in running text need a non-color cue or sufficient differentiation.
- Affected pages: Login, signup, forgot password, pricing.
- Evidence: `docs/audit/a11y-public-results.json`; `docs/audit/screenshots/billing-desktop.png`. Axe 4.11.4 reported `color-contrast` on all four pages and `link-in-text-block` on the three auth pages. Auth teal `#0d9488` against white measured 3.74:1 versus 4.5:1 for ordinary text; auth links were 2.08:1 from adjacent text with no persistent underline. Pricing navigation text measured 2.51:1 on the dark background, with one element at 1.07:1.
- Impact: Some labels and navigation links are difficult to read, especially for low-vision users.
- Recommended fix: Adjust foreground/background tokens to meet AA, add a persistent non-color cue to inline links, and re-run axe plus visual checks in both themes and at 200% zoom.
- Implementation status: Not started. Verification status: Not verified.

## AUD-010 — Fresh isolated H2 account registration fails

- Category: Local test environment/schema; Status: CONFIRMED in isolated H2; Severity: Medium; Confidence: Confirmed for this runtime only.
- Requirement/invariant: A fresh local test database should support synthetic account creation so authenticated flows can be validated.
- Affected flow: Registration and all downstream authenticated tests. Affected endpoint: `POST /api/v1/auth/signup`.
- Preconditions: Audit-only H2 database `E:/NewCareers/.audit-runtime-20261207/careerops3`, `cache,test` profiles; fictional `@careerops.test` address. OTP send 202 and verify 200; no mail sent.
- Reproduction: Run `docs/audit/api-synthetic-account.mjs` against the isolated services. The registration step returned 500, correlation ID `a9244e0eb6b7`. Server SQL error: `Column "REFERENCES" not found` on `careerops.user_profiles` insert. Fresh schema creation also warned on `section_order text[]` alteration.
- Expected: Registration succeeds and profile row is created. Actual: Registration transaction fails; no authenticated session was obtained.
- Root cause: H2 schema does not match Hibernate's current `UserProfile` insert columns. Exact interplay of `h2-init.sql`, reserved `references` identifier, and concurrent source modifications needs a frozen-build check.
- Business impact: Blocks local browser coverage of matching, pipeline, tailored documents and skills. Production PostgreSQL behavior was not tested; do not extrapolate this 500 to production.
- Recommended fix: In Phase 8/9, reconcile H2 test schema with entity mapping using an isolated fresh DB; test account creation and key authenticated flows. Do not change the existing user database or discard data.
- Implementation status: Not started. Verification status: Not verified.

## AUD-011 — Onboarding progress disappears on refresh

- Category: User journey/draft preservation; Status: CONFIRMED in synthetic browser; Severity: Medium; Confidence: High.
- Requirement/invariant: An interrupted user should be able to resume onboarding without repeating completed CV upload and Basic Info inputs.
- Affected flow: Signup → Basic Info → CV parse → Experience; persona P15.
- Reproduction: Run `docs/audit/browser-onboarding.mjs` in fresh Chrome. Submit valid synthetic PDF; `parse-cv` returns 200 and UI reaches Experience at 33% completeness. Reload the page.
- Expected: Experience step and prior form input remain available, or a clear resume/restart choice is offered. Actual: UI returns to Basic Info and 0%; previously selected CV and typed inputs are absent from the rendered form.
- Evidence: `browser-onboarding-results.json` and screenshots. `Onboarding.tsx` initializes step to zero. Session storage retains some CV parse draft metadata, but no resume behavior was observed in this path.
- Business impact: Users may have to repeat input and upload after accidental refresh. No server account had yet been created.
- Recommended fix: In Phase 8, preserve the in-progress onboarding draft in a safe scoped store and restore the step, with expiry and cleanup after completion; verify refresh/back behavior in Chrome.
- Implementation status: Not started. Verification status: Not verified.

Session 1 records baseline gates. Product impact and root cause are provisional until Phase 3/5 reproduction. No scanner finding is confirmed here.

## AUD-001 — Backend tests cannot compile

- Category: Test infrastructure; Status: CONFIRMED; Severity: Medium; Confidence: Confirmed.
- Requirement/invariant: Backend test sources must compile before tests can validate application behavior.
- Affected roles/personas: All indirectly. Affected flow: All backend flows.
- Files: `backend/src/test/java/com/careerops/service/ExtractProfileServiceTest.java`, `ProfileImportApplyServiceTest.java`; expected `DossierProfileDtos` and `DossierProfileData` source types absent.
- Endpoints: None directly.
- Preconditions: Current branch and unmodified backend source.
- Reproduction: Run `./mvnw.cmd '-Dmaven.test.skip=false' '-DskipTests=false' test` from `backend/` with Maven cache access.
- Expected: Tests compile and execute. Actual: `testCompile` fails with four missing package/class errors; zero backend tests execute.
- Evidence: Maven exit 1 on 2026-12-07; compiler locations cited above. `./mvnw.cmd test` exits 0 only because the default `run` profile skips tests.
- Business impact: No backend regression signal. Security impact: Backend security tests cannot run.
- Root cause: Test sources refer to unavailable/renamed profile types; precise migration history pending.
- Recommended fix: Reconcile test fixtures and imports with current production profile model in Phase 9, then run suite.
- Regression test requirement: Full Java suite must compile and run.
- Implementation status: Not started (application edits prohibited before Phase 8). Verification status: Not verified.

## AUD-002 — Frontend unit suite has six baseline failures

- Category: Testing/functional contract; Status: PROBABLE; Severity: Medium; Confidence: High.
- Requirement/invariant: Unit/component tests should match intended behavior and pass.
- Affected roles/personas: Signup users, users of plan-limit/skill flows. Affected flow: Signup, billing limit feedback, skills/job detail.
- Files: `frontend/src/lib/planLimitEvents.test.ts`, `frontend/src/pages/Signup.test.tsx`, `frontend/src/components/job-detail/JobDetailSkillsTab.test.tsx`, `frontend/src/components/skills/useQuickSkill.test.ts` and associated implementation.
- Endpoints: Skill API and signup flow indirectly; exact endpoints pending.
- Preconditions: Existing working tree includes unrelated modified frontend files.
- Reproduction: `npm test` from `frontend/`.
- Expected: 332 passing tests. Actual: 326 pass, 6 fail across 4 of 90 files.
- Evidence: Vitest exit 1, 44.11 s, 2026-12-07. Failure themes: extra null fields in plan-limit result; missing `ThemeProvider` in signup test; duplicate Close buttons in modal test; `useQuickSkill` reaches `done` for `ERROR` and `PROFILE_INCOMPLETE` responses; one job-detail run-all failure assertion.
- Business impact: Potential misleading skill success and signup regression risk, pending behavior validation. Security impact: No direct impact established.
- Root cause: Pending per-test/source review; some may be stale test setup.
- Recommended fix: Validate each expected behavior, then targeted fixes after Phase 8.
- Regression test requirement: Re-run focused tests and entire unit suite.
- Implementation status: Not started. Verification status: Not verified.

## AUD-003 — Production build requires CAPTCHA site key

- Category: Configuration; Status: RECOMMENDATION; Severity: Informational; Confidence: Confirmed.
- Requirement/invariant: Build environment must supply `VITE_RECAPTCHA_SITE_KEY`.
- Affected roles/personas: Deployment operators; onboarding users if omitted. Affected flow: Build/onboarding.
- Files: `frontend/vite.config.ts`. Endpoints: None.
- Preconditions: No site key in process environment.
- Reproduction: `npm run build` from `frontend/`.
- Expected: Build gate communicates missing config. Actual: Exit 1 with explicit missing-key message; synthetic-key build result recorded separately.
- Evidence: Vite config error observed 2026-12-07.
- Business impact: Build blocked until configuration supplied. Security impact: None established.
- Root cause: Intentional build guard. Recommended fix: Document deployment variable and supply real public site key in deployment.
- Regression test requirement: Build with a configured site key.
- Implementation status: No code fix planned. Verification status: Synthetic-key build passed in Session 1; real deployment config unverified.

## AUD-004 — Pipeline clear removes active application history

- Finding ID: AUD-004; Title: Pipeline clear removes active application history.
- Category: Business logic/data preservation; Status: CONFIRMED (source behavior); Severity: High; Confidence: Confirmed.
- Requirement/invariant: User-confirmed R-09 preserves active application history during discovery pipeline clearing.
- Affected role/persona: Individual job seeker, especially returning user and user with many applications.
- Affected flow: Clear/reseed job pipeline.
- Affected files: `backend/src/main/java/com/careerops/controller/JobsController.java:233-241`, `backend/src/main/java/com/careerops/repository/UserJobRepository.java:269-277`, `frontend/src/services/api.ts:990-991`.
- Affected endpoint: `DELETE /jobs/pipeline` (under configured API context path).
- Preconditions: An authenticated user owns both discovered and active applied/interview-stage `UserJob` records.
- Exact reproduction steps: In isolated synthetic H2 data, create those two records; call the endpoint as that user; query `deleted_at` for both. Source query currently sets `deletedAt` for every non-deleted row for the user without a stage predicate. Runtime execution is planned for Session 3.
- Expected result: Discovered jobs may clear; active application history remains visible and retained.
- Actual result: The repository update soft-deletes all non-deleted user-job rows, regardless of status. Source behavior is deterministic; browser/API observation pending.
- Evidence: `JobsController.clearPipeline()` calls `softDeleteAllByUserId`; JPQL query filters only `userId` and `deletedAt IS NULL`.
- Business impact: Active tracking history disappears from the user's pipeline; recoverability is not exposed in the UI.
- Security impact: No direct cross-account effect established; query is user-scoped.
- Root cause: Clear operation lacks a preservation predicate for user-tracked stages.
- Recommended fix: Define protected stages and update clear query/service plus regression tests after Phase 8; preserve existing data when changing behavior.
- Regression-test requirement: Mixed-stage clear, repeated clear, cross-account isolation, and browser history preservation.
- Implementation status: Not started. Verification status: Source confirmed; runtime and fix verification pending.

## AUD-005 — Auto-Apply feature conflicts with user-controlled applications

- Finding ID: AUD-005; Title: Auto-Apply feature conflicts with product scope.
- Category: Product/business-rule mismatch; Status: CONFIRMED; Severity: Medium; Confidence: Confirmed.
- Requirement/invariant: User-confirmed R-10: app helps match jobs and prepare CVs, cover letters and skills; user applies independently. The app must not claim submission.
- Affected role/persona: All job seekers.
- Affected flow: Job detail → Auto-Apply; billing entitlement/usage.
- Affected files: `frontend/src/App.tsx:207`, `frontend/src/pages/AutoApplyPage.tsx`, `frontend/src/services/autoApplyApi.ts`, `frontend/src/pages/BillingPage.tsx:49`, `backend/src/main/java/com/careerops/controller/AutoApplyController.java`, `backend/src/main/java/com/careerops/service/ApplicationAutomationService.java` and related plan/usage code.
- Affected endpoints: `/auto-apply/*`, `/applications/auto/*` aliases.
- Preconditions: A user reaches the Auto-Apply page; start requires `auto_apply_enabled` feature flag.
- Exact reproduction steps: Inspect protected route and page; inspect `ApplicationAutomationService.startRun()`/`approveRun()` and billing copy. In a local synthetic account with flag enabled, start/approve a run and inspect status; runtime path remains for Session 3 only if safely isolated.
- Expected result: No app-submission workflow or claim; user receives prepared materials for manual application.
- Actual result: UI and billing advertise Auto-Apply; service creates simulated submit step and sets `completed`/`submittedAt` after approval. **No external job submission was found in this service.**
- Evidence: Service step definition includes `(SIMULATED) Submit application`; `approveRun()` marks run completed and timestamps `submittedAt`; UI maps completed to `submitted`.
- Business impact: Misleading promise and possible false belief that an application was submitted.
- Security impact: No external submission established; plan and personal-answer data attack surface exists while feature remains.
- Root cause: Legacy/scaffolded automation product branch remained in routes, API and billing copy.
- Recommended fix: After Phase 8, retire route, public claims, entitlements and API safely without deleting existing records; keep manual job tracking and preparation skills.
- Regression-test requirement: UI offers only preparation/manual tracking; API cannot create auto-apply runs; billing copy has no auto-apply entitlement.
- Implementation status: Not started. Verification status: Source confirmed; browser and retirement verification pending.

## AUD-006 — Shared workspaces conflict with individual-account scope

- Finding ID: AUD-006; Title: Shared workspaces and invitations are outside confirmed product scope.
- Category: Product/business-rule mismatch; Status: CONFIRMED; Severity: Medium; Confidence: Confirmed.
- Requirement/invariant: User-confirmed R-11: each job seeker alone owns their account and data; no workspace or collaborator roles.
- Affected role/persona: All individual users.
- Affected flow: Workspace creation, invitation, shared notes.
- Affected files: `frontend/src/App.tsx:198`, `frontend/src/pages/WorkspacePage.tsx`, `backend/src/main/java/com/careerops/controller/WorkspaceController.java`, `backend/src/main/java/com/careerops/service/WorkspaceService.java`, workspace/member/note models and repositories.
- Affected endpoints: `/workspaces/*`.
- Preconditions: Authenticated user opens route or calls authenticated workspace API.
- Exact reproduction steps: Navigate to `/workspaces` in isolated local app, or call `GET/POST /workspaces` as synthetic user. Source route/controller/service are present; runtime observation pending Session 3.
- Expected result: No workspace or invitation functionality; private individual account.
- Actual result: Frontend route and backend create/list/get/invite/accept/note endpoints are present. Service can send workspace invitation email if invoked.
- Evidence: `App.tsx` route; `WorkspaceController` methods; `WorkspaceService.createWorkspace()` and `inviteMember()`.
- Business impact: Product confusion and unnecessary collaboration surface.
- Security impact: Additional sharing and invitation surface that requires retirement review; no exploit claim yet.
- Root cause: Legacy collaboration feature is still wired.
- Recommended fix: After Phase 8, remove UI discovery and deny/retire API safely; preserve records pending retention decision and avoid sending invitations.
- Regression-test requirement: Workspace routes and endpoints unavailable to users; private data remains user scoped.
- Implementation status: Not started. Verification status: Source confirmed; browser and retirement verification pending.

## AUD-007 — Kanban update accepts arbitrary stage text

- Finding ID: AUD-007; Title: Kanban update has no stage allowlist.
- Category: Business logic/data integrity; Status: PROBABLE; Severity: Medium; Confidence: High.
- Requirement/invariant: Tracked application stages should remain valid and consistently counted.
- Affected role/persona: Users tracking applications. Affected flow: Move job card.
- Affected files: `backend/src/main/java/com/careerops/dto/JobDtos.java:94-103`, `backend/src/main/java/com/careerops/controller/KanbanController.java:39-43`, `backend/src/main/java/com/careerops/service/KanbanService.java:58-75`, `backend/src/main/java/com/careerops/model/UserJob.java:65-80`.
- Affected endpoint: `PATCH /kanban/{userJobId}`.
- Preconditions: Authenticated owner of a user-job record.
- Exact reproduction steps: In isolated synthetic H2, send a patch with `kanbanColumn` and `status` set to an unknown nonblank value such as `NOT_A_STAGE`; inspect stored row and `/kanban/columns`.
- Expected result: Reject invalid stage with 400, or normalize from a defined allowlist.
- Actual result: Source setter stores arbitrary strings; controller has no `@Valid` on the request, and DTO has only `@NotBlank` constraints. Runtime result pending.
- Additional cross-layer evidence: Frontend Kanban move sends only `kanbanColumn`, while favorite toggle sends only `status`; `UserJob` setters synchronize both fields, so a favorite toggle can replace the stage with `favorite`/`unfavorite`. If both fields are supplied, the second setter wins.
- Evidence: Direct setters and lack of stage validation in reviewed path.
- Business impact: Inconsistent counts, filters and history protection.
- Security impact: No direct exploit established.
- Root cause: Free-form strings and missing transition validation.
- Recommended fix: Establish a stage enum/allowlist consistent across UI/API/database after Phase 8; retain existing values during migration.
- Regression-test requirement: Valid/invalid stages, status-column consistency, unauthorized user-job and transition tests.
- Implementation status: Not started. Verification status: Pending isolated runtime test.

## AUD-008 — Watchlist reports fabricated job matches

- Finding ID: AUD-008; Title: Watchlist counts and alerts are generated from random numbers.
- Category: Business logic/product trust; Status: CONFIRMED (source behavior); Severity: High; Confidence: Confirmed.
- Requirement/invariant: User-confirmed product purpose is to identify jobs matching a user's profile; match counts and alerts must correspond to actual jobs.
- Affected role/persona: Any user with an active watchlist; returning and many-application personas.
- Affected flow: Saved search/watchlist scheduled run and notification.
- Affected files: `backend/src/main/java/com/careerops/service/WatchlistService.java:103-130`, `backend/src/main/java/com/careerops/service/WatchlistScheduler.java:26-39`, `frontend/src/pages/WatchlistsPage.tsx:143,232-242`.
- Affected endpoints: `GET /watchlists`, `GET /watchlists/{id}/runs`; scheduler mutates underlying data.
- Preconditions: An active watchlist exists and the six-hour scheduler runs, or `runWatchlist()` is invoked in an isolated test.
- Exact reproduction steps: Seed one synthetic active watchlist with no candidate jobs; invoke `runWatchlist()` using in-memory test data; observe `matchedTotal`, run counts and notifications. Java test suite is currently blocked, so runtime reproduction is pending.
- Expected result: Zero real jobs yields zero matches and no “new match” alert.
- Actual result: `Math.random()` assigns 0–4 matches and up to 2 new jobs, increments totals and may create an alert without querying any job repository.
- Evidence: Service source contains two `Math.random()` expressions and no job lookup in the scheduled run path; scheduler invokes the method for each active watchlist.
- Business impact: Users may trust fabricated match counts/notifications and waste time searching for nonexistent results.
- Security impact: No direct exploit established.
- Root cause: Placeholder watchlist implementation runs as production-scheduled behavior.
- Recommended fix: Disable fabricated runs/claims immediately in the eventual implementation phase; replace with real matching and persisted job IDs before enabling alerts. Do not manufacture zero or success values on failure.
- Regression-test requirement: Zero candidates, real matching candidates, deduplication, repeated scheduler run, notification content and account isolation.
- Implementation status: Not started. Verification status: Source confirmed; runtime and fix verification pending.

## AUD-009 — Job-fetch errors are returned as an ordinary zero-result summary

- Finding ID: AUD-009; Title: Job-fetch failure appears as zero jobs delivered.
- Category: Reliability/false success; Status: CONFIRMED (source behavior); Severity: Medium; Confidence: Confirmed.
- Requirement/invariant: Users should be told whether a job search failed versus found no matches.
- Affected role/persona: All job seekers, especially slow-network users.
- Affected flow: `Fetch jobs` when an external source or delivery service fails.
- Affected files: `backend/src/main/java/com/careerops/controller/JobsController.java:278-295` and frontend job-fetch mutation/feedback.
- Affected endpoint: `POST /jobs/fetch`.
- Preconditions: Authenticated user with an existing pipeline; `JobDeliveryService.deliver()` throws.
- Exact reproduction steps: In an isolated controller test, make `deliver()` throw; call `/jobs/fetch`; inspect HTTP status and body. Runtime test pending because Java test compilation is blocked.
- Expected result: A failure status and recoverable error message, distinct from a valid zero-match result.
- Actual result: Catch-all logs the exception and returns `FetchSummary(0, ...)` with normal success response.
- Evidence: `catch (Exception e)` immediately returns summary without error status or failure marker.
- Business impact: User may believe the search completed and no jobs match when sourcing actually failed.
- Security impact: No direct impact established.
- Root cause: Error suppression in controller fallback.
- Recommended fix: Return a typed failure/partial-failure result or suitable error response after defining user-facing retry behavior.
- Regression-test requirement: Source failure, zero genuine matches, partial success, retry and UI feedback.
- Implementation status: Not started. Verification status: Source confirmed; runtime and fix verification pending.

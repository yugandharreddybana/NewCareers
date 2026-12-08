# NewCareers final audit report — 2026-12-07

## Executive summary and release readiness

**Overall readiness: 5/10, provisional. Public beta: no-go. Production: no-go.** The audit found and mitigated two high-impact trust/data problems: clearing the pipeline previously discarded tracked application history, and watchlists generated random “matches.” The isolated mixed-stage database check now preserves Applied and Interview rows, and watchlists cannot emit fabricated alerts. The app no longer exposes Auto-Apply or workspace routes through the audited frontend/API paths, consistent with the user's requirement that users apply for jobs themselves in individual accounts. A reserved SQL identifier that blocked isolated signup was fixed, and the frontend suite is green at 356/356.

The remaining release blockers are material: the full Java test suite cannot compile, onboarding progress still disappears on refresh, many authenticated product flows were never completed end to end, and the outbound URL/ZIP fixes lack adversarial runtime tests. The isolated H2 startup also logs a `section_order text[]` DDL error. No production PostgreSQL, live AI provider, job feed, payment gateway or real-user data was exercised.

## Highest risks and strongest areas

- **Highest risks:** unverified backend regressions because zero Java tests ran; onboarding draft loss; incomplete single-owner enforcement across older organization code; untested cross-account authorization and job URL DNS rebinding; limited adversarial file-upload testing.
- **Strongest evidence:** full frontend suite and production-format build passed; fresh isolated signup/login passed; Applied/Interview rows survived discovery clearing; paused watchlist API returned no fabricated runs; removed API paths returned authenticated 404; four public routes reported zero axe violations.

## Evidence-based scores

| Dimension | /10 | Reason |
|---|---:|---|
| Business logic | 5 | Confirmed product-scope mismatches were addressed in mapped routes, but old organization code and several desired workflows remain unverified. |
| Functional correctness | 5 | Frontend tests pass and core isolated API checks pass; full matching, CV, cover-letter and skills workflows were not completed end to end. |
| Security | 5 | Authenticated and signed-out gates were observed, redirects disabled on the identified fetch path; cross-account/admin tests and adversarial SSRF/ZIP probes remain absent. |
| Usability | 5 | Public forms and account creation rendered, but onboarding loses progress on refresh. |
| Accessibility | 6 | Four public pages now have zero reported axe violations and login survives 200% zoom; incomplete nodes and protected pages need review. |
| Performance | 5 | Lazy routes and a successful build are positive; 467 kB and 406 kB JS chunks remain and no representative production load test ran. |
| Reliability | 4 | False-success fetch behavior was changed and watchlist fake alerts paused; backend tests and onboarding interruption behavior remain weak. |
| Testing | 4 | Frontend 356/356 is strong; Java suite is blocked at compilation, and authenticated E2E coverage is narrow. |
| Maintainability | 5 | Central rules and typed frontend build exist; obsolete tests, legacy out-of-scope services and concurrent schema drift increase change risk. |

Scores reflect observed evidence and gaps, not a weighted defect count or a claim of production safety.

## Findings by severity and status

| Severity | IDs | Final disposition |
|---|---|---|
| High | AUD-004 | Implemented and isolated API/DB verified: only Discovered soft-deleted; related Java suite still blocked. |
| High | AUD-008 | Implemented and isolated API verified: watchlists remain paused with alerts off; genuine matching not yet implemented. |
| High | AUD-012 | Redirect following disabled on the identified job-description fetch; local redirect and DNS-rebinding validation still needed. |
| Medium | AUD-001 | Open: two profile tests migrated, but further obsolete Java tests still block compilation. |
| Medium | AUD-002 | **Fixed and verified:** six baseline frontend failures resolved; 356/356 pass. |
| Medium | AUD-005, AUD-006 | Frontend routes and REST mappings retired; authenticated endpoints return 404. Legacy organization/automation code and historical records remain. |
| Medium | AUD-007 | Stage allowlist and independent favorite flag implemented; isolated API observed 400 for invalid stage and Applied preserved. |
| Medium | AUD-009 | Fetch errors now return 503; failing-source runtime regression remains open. |
| Medium | AUD-010 | Registration and login symptom fixed on fresh normal H2 schema by quoting `references` in the entity; separate `section_order text[]` startup warning remains. |
| Medium | AUD-011 | Open: onboarding progress resets on refresh. |
| Medium | AUD-013 | Expanded ZIP bytes, entries and rows bounded in source; malicious/compressed fixture validation remains open. |
| Medium | AUD-014 | **Fixed and verified for four public pages:** zero reported axe violations; incomplete nodes and protected pages remain. |
| Informational | AUD-003 | Production build needs a real CAPTCHA site key; only a synthetic key was used for audit builds. |

No other finding is labeled `FIXED_AND_VERIFIED` because the contract also requires related tests and, where applicable, browser/security validation. Historical per-finding entries in `06_FINDINGS_REGISTER.md` describe the original condition; `11_VERIFICATION_RESULTS.md` records the final status.

## Fixes completed, files changed and tests added

Audit-owned application changes: `backend/src/main/java/com/careerops/{controller/AutoApplyController.java,controller/WorkspaceController.java,controller/JobsController.java,dto/JobDtos.java,exception/GlobalExceptionHandler.java,model/UserProfile.java,repository/UserJobRepository.java,service/BillingService.java,service/JobDescriptionEnrichmentService.java,service/KanbanService.java,service/LinkedInImportService.java,service/WatchlistScheduler.java,service/WatchlistService.java}` and `frontend/src/{App.tsx,components/gdpr/CookieConsentBanner.tsx,components/job-detail/JobDetailSkillsTab.tsx,components/skills/RunAllSkillsButton.tsx,components/skills/useQuickSkill.ts,components/ui/SkillResultModal.tsx,hooks/queries/useJobs.ts,pages/BillingPage.tsx,pages/WatchlistsPage.tsx,pages/account/AccountBillingPage.tsx,services/api.ts,styles/pricing.css}`. Session 6 also made two narrow type fixes in concurrently edited `frontend/src/pages/account/profile/{SectionNav.tsx,useAutosave.ts}` so that the final build could pass; the rest of those files' changes belong to the concurrent actor and were preserved.

Tests updated: `backend/src/test/java/com/careerops/service/{ExtractProfileServiceTest.java,ProfileImportApplyServiceTest.java}`; new `KanbanServiceAuditTest.java` (not executable until Java test compilation is repaired); `frontend/src/{lib/planLimitEvents.test.ts,pages/Signup.test.tsx,pages/account/AccountBillingPage.test.tsx,components/job-detail/JobDetailSkillsTab.test.tsx,components/skills/RunAllSkillsButton.test.tsx}`. Existing `useQuickSkill.test.ts` passed after its implementation was repaired. Audit-only Playwright probes, SQL fixture, logs, H2 test files and reports are under `docs/audit/` and `.audit-runtime-20261207/`. No unrelated user files were cleaned or reverted.

## Verification results and coverage

Final checks: frontend TypeScript/build pass with synthetic CAPTCHA key; 96/96 frontend test files and 356/356 tests pass; backend main compilation passes; Java test compilation fails before execution. Offline npm audit reports zero cached advisories across 818 dependencies, which is **not** a current online vulnerability clearance. A credential-pattern scan found no matches in scanned source/audit text. Four public pages report zero axe violations, with three pages retaining incomplete contrast checks. `git diff --check` passes. No dedicated lint/formatter, Java dependency scan, live penetration scan, production migration or production performance run was completed. Exact commands and artifacts are in `11_VERIFICATION_RESULTS.md`.

Baseline inventory coverage was 53/53 frontend route declarations inventoried, 229/229 backend HTTP method annotations counted, 27/27 business rules source-reviewed and 10/10 product flows assigned explicit status. Runtime evidence after Session 6 covers 8/53 baseline route declarations navigated, 23/229 baseline endpoint method declarations with an observed HTTP status (13 in Session 3 plus ten newly exercised methods), 10/27 business rules with direct HTTP/browser observation, 3/10 complete happy-path flows, 2/3 role classes (guest and normal user; admin untested), 3/8 security entry-point classes directly exercised and 4/53 baseline route declarations axe-scanned. These denominators are pre-remediation inventory counts; removed routes/mappings remain in the baseline for comparability. Aliased URLs are counted once per method declaration, and a status alone is not a functional pass. These are inventory ratios, not test-coverage percentages.

## Baseline failures, new failures and untested areas

At baseline the frontend had 326 passing and six failing tests; after remediation it has 356 passing and zero failing. Backend tests initially failed on stale profile imports; after those two tests were migrated, further stale AI/delivery/tailoring test errors surfaced. The audit introduced a temporary billing test mismatch by removing Auto-Apply usage; that expectation was updated, its focused test passed, and the final suite is green. During verification, retired paths initially returned 500 due to an unrelated missing-resource handler; this was corrected to 404 and retested. H2 signup initially failed on the `references` identifier; it now passes with the normal schema. The H2 `section_order` DDL warning persists.

Untested: production PostgreSQL migrations; admin endpoints; cross-account ownership; full onboarding completion and refresh recovery; live job-source matching; tailored CV/cover-letter generation and skills with a real AI provider; billing checkout/webhooks; storage and export; external URL redirect/DNS tests; ZIP expansion fixture; authenticated accessibility and screen readers; mobile protected flows; load, restart and concurrency behavior.

## Beta blockers, production blockers and monitoring

**Public beta blockers:** Java test compilation; onboarding draft loss; end-to-end matching and document-preparation workflows; validation that individual accounts cannot create/invite collaborators through remaining organization routes. An internal, fictional-data sandbox can be used for focused follow-up testing.

**Production blockers:** all beta blockers plus production PostgreSQL migration validation, current dependency/advisory and Java scan, cross-account/admin security tests, redirect/ZIP adversarial regressions, authenticated accessibility review, real CAPTCHA/deployment configuration and performance/load checks. Preserve historical application and out-of-scope records during any future migration.

Recommended monitoring once tests are green: alert on signup/login and profile-save 5xx by correlation ID, 429 rates, failed job fetches as explicit errors, pipeline-clear row counts, unexpected watchlist run/notification creation while paused, import rejections by limit, AI provider failures and latency, frontend page errors, and incomplete onboarding sessions. Do not log CV contents, tokens or credentials.

## Outstanding questions and exact next actions

1. Confirm which historical stages beyond Applied/Interview require permanent retention. The current clear predicate conservatively preserves **all** non-Discovered stages.
2. Decide whether users retain multiple uploaded source CVs or one base CV plus tailored versions. No destructive CV change was made.
3. Decide whether referrals and networking are in scope for individual users; no change was made to those flows.
4. Repair obsolete Java tests and run the complete backend suite, then add focused repository/service tests for clear, stage/favorite, watchlist pause, redirects and ZIP limits.
5. Fix onboarding draft restoration and the H2 `section_order` type mismatch; test a full account and document-preparation journey on fresh isolated data.
6. Audit remaining organization routes and data ownership against the single-user requirement; verify PostgreSQL migrations and cross-account/admin authorization before any public release.

# Business rule catalog — Session 1


## Session 6 verified rule observations

BR-06: the standard job list excluded generic fictional titles while `/jobs/search` returned them; this demonstrates the title filter, not full matching quality. BR-09: an isolated mixed-stage H2 test soft-deleted Discovered and preserved Applied/Interview, including an Applied favorite. BR-11 and BR-14: authenticated retired API paths returned 404. BR-21: a saved watchlist remained paused with alerts false and no runs, but cross-account ownership was not tested. BR-13: frontend skill error and all-error batch behavior passed component regressions. These observations supersede the historical source-only rows below without implying complete business-rule coverage.

This catalog starts from explicit source and product evidence. Phase 3 will inspect every rule across layers, edge cases and tests. A listed test is an existing file/suite indicator, not proof that the rule passes.

| Rule ID | Feature | Rule | Source | Status | Enforcement | Failure behavior | Existing tests | Missing tests |
|---|---|---|---|---|---|---|---|---|
| BR-01 | Auth | Guest protected-route access redirects to login. | `ProtectedRoute.tsx` | Confirmed in source | UI guard; API auth chain | Redirect/401 | Auth E2E and route tests | Expired/cross-account browser |
| BR-02 | Auth | Onboarding-incomplete user is routed to onboarding except selected billing paths. | `ProtectedRoute.tsx` | Confirmed in source | UI guard | Redirect | Onboarding E2E | Direct API access while incomplete |
| BR-03 | Auth | Login uses CAPTCHA challenge and optional 2FA. | `PRODUCT.md`, `AuthController.java` | Confirmed in docs/source | UI and auth service | Challenge/error | Auth tests | Rate/expiry/duplicate cases |
| BR-04 | Auth | Mutating browser requests require CSRF double-submit token. | `README.md`, `SecurityConfig.java`, `CsrfCookieFilter.java` | Confirmed in source | Security filter | Rejection | Security tests present | Browser cookie and alias coverage |
| BR-05 | Admin | Only `ADMIN` uses admin UI and admin endpoints. | `ProtectedRoute.tsx`, admin controllers | Confirmed in source | UI guard and `@PreAuthorize` | Redirect/403 | Admin tests present | Full endpoint matrix |
| BR-06 | Jobs | Job list requires a profile and applies profile match floor and desired-role filter. | `JobsController.java` | Confirmed in source | Controller/policy | 400 / filtered list | Jobs tests present | Pagination boundary and filter consistency |
| BR-07 | Jobs | Job detail lookup uses both user-job ID and current user ID. | `JobsController.java` | Confirmed in source | Repository lookup | 404 | Jobs tests present | Cross-account browser/API |
| BR-08 | Jobs | Listing page size is clamped to 1–500. | `JobsController.java` | Confirmed in source | Controller | Clamped response | Unknown | Negative page and extreme size |
| BR-09 | Jobs | Preserve user-tracked active application history when clearing discovery jobs. Current code soft-deletes all user jobs. | User-confirmed R-09; `JobsController.java`, `UserJobRepository.java` | Confirmed requirement; implementation mismatch | Controller/repository | Current 204 | Unknown | Applied/Interview/Offer preservation and refresh paths |
| BR-10 | CV | Users can upload, download, activate and delete CVs. | `CvController.java` | Confirmed in source | Controller/service | API error | CV tests present | File types, malformed/oversized, cross-account |
| BR-11 | Workspace | No workspaces, invitations, mentor/reviewer roles or collaborative notes should be offered. | User-confirmed R-11; existing workspace code | Confirmed scope mismatch | Existing UI/API/service/model | Existing API responses | Workspace tests present | Safe retirement and inaccessible routes/endpoints |
| BR-12 | Billing | Public plan list/webhook are allowlisted; account billing is authenticated. | `PublicPathPolicy.java`, `BillingController.java` | Confirmed in source | Security chain/service | 401/plan errors | Billing tests present | Webhook signature/duplicate event |
| BR-13 | AI skills | Skill runs depend on plan/profile and return typed success/errors. | `SkillsController.java`, `useQuickSkill.test.ts` | Inferred exact UX | API and hook | Typed error or limit | Two failing hook tests | API/UI contract/error recovery |
| BR-14 | Auto apply | The app must never submit applications or claim to have done so; users apply independently. | User-confirmed R-10; `AutoApplyController.java`, `ApplicationAutomationService.java`, `AutoApplyPage.tsx` | Confirmed scope mismatch | Existing feature flag, UI/API/service | Existing simulated completed/submitted state | Auto-apply tests present | Safe feature retirement; no external submission |
| BR-15 | Profile import | Resume parsing must not invent profile facts; imported data can be merged or replaced. | `ExtractProfileService.java`, `ProfileImportApplyService.java` | Confirmed in source | Parser validation and merge service | Import error/unverified fields | Stale Java tests fail to compile | Fictional CV formats, prompt injection, merge/replace |
| BR-16 | Profile import | Imported skills should not duplicate existing skills under case-insensitive comparison. | `ProfileImportApplyService.java` | Confirmed in source | Service | Duplicate skipped | Stale Java test | Unicode/case/whitespace duplicates |
| BR-17 | Interview | Session data and reminders should belong to the signed-in user. | `InterviewController.java`, `InterviewReminderScheduler.java` | Inferred | Controller/service | To verify | Interview tests present | Cross-account, expiry, scheduler repeat |
| BR-18 | Outreach | Campaign and message records should be user scoped. | `OutreachController.java`, model classes | Inferred | To inspect | To verify | Outreach tests present | Cross-account, duplicate sends |
| BR-19 | Networking | Contacts/interactions should be user scoped. | `NetworkingController.java`, model classes | Inferred | To inspect | To verify | Networking tests present | Cross-account, duplicate contacts |
| BR-20 | Planner | Tasks/reminders should honor user ownership and Europe/Dublin scheduling. | `PlannerController.java`, `PlannerReminderScheduler.java` | Inferred | To inspect | To verify | Planner tests present | DST, duplicate reminders, missed runs |
| BR-21 | Watchlists | Saved watchlists and runs should be user scoped. | `WatchlistController.java`, model classes | Inferred | To inspect | To verify | Watchlist tests present | Cross-account and deduplication |
| BR-22 | Referrals | Validation is public but creating/referring uses authenticated/user-scoped rules. | `PublicPathPolicy.java`, `ReferralController.java` | Inferred | Security chain/controller | To verify | Referral tests present | Token abuse, replay, cross-account |
| BR-23 | ~~Notifications~~ | Removed — in-app notifications feature deleted. | — | — | — | — | — | — |
| BR-24 | Subscription | Plan gates limit skills, jobs and paid actions. | `PlanLimit`, `PlanSkillEntitlements`, `SkillsController.java`, `UsageController.java` | Inferred thresholds | Aspect/service | Limit response | Billing/usage tests present | Concurrent overuse, upgrade/downgrade |
| BR-25 | Analytics | Permit and progress summaries respect data scope and freshness. | `PermitAnalyticsController.java`, `ProgressController.java`, schedulers | Inferred | To inspect | To verify | Analytics tests present | Empty/stale/large datasets |
| BR-26 | Account | Password change, export and deletion require current-user identity and suitable reauthentication. | `AccountController.java`, `SecurityController.java` | Inferred exact policy | Controller/service | To verify | Account/security tests present | Cross-account, stale session, repeated delete |
| BR-27 | Scheduling | Weekly progress, permit ingestion and company scans execute in Europe/Dublin time. | `scheduler/*.java` | Confirmed in source | `@Scheduled(zone=...)` | Retry/logging to verify | Scheduler tests present | DST and restart recovery |

Detailed acceptance criteria, thresholds and integrity rules remain to be expanded from source in Phase 3. This is a Session 1 starting catalog, not a claim that all rules have been tested.

## Phase 3 source review — Session 2

“Reviewed” here means code paths and cross-layer contracts were inspected. It does not mean the behavior passed an isolated database or browser test; those gaps are explicit. The blocked Java suite remains a verification limit.

| Rule | Cross-layer evidence and boundary reviewed | Review result / follow-up |
|---|---|
| BR-01 | `ProtectedRoute` guest redirect; `SecurityConfig` default authentication; public-path list | UI/API gates align statically. Expired session and direct API tests in Session 3. |
| BR-02 | Onboarding UI gate; authenticated profile/onboarding controller paths | UI bypass via direct API is possible by design; whether incomplete users should access all APIs remains a policy question. Test with P04. |
| BR-03 | Auth controller CAPTCHA/OTP endpoints; login UI and auth tests | Challenge/expiry/replay must be tested in isolated runtime; no requirement conflict identified. |
| BR-04 | `CsrfCookieFilter` in security chain and cookie auth described in README | Static gate exists. Test aliases, token absence, refresh/logout in Session 3/4. |
| BR-05 | `AdminRoute` checks role; admin controllers use method security | UI/API alignment for examined admin controllers; enumerate all admin endpoints in Session 4. |
| BR-06 | Job list uses profile, match floor, desired-role filter; delivery uses same `JobProfileMatchPolicy` | Shared match floor; list also filters title after pagination, which can make pages underfilled. Boundary test needed. |
| BR-07 | Job detail uses `findByIdAndUserId` before job/AI evaluation | Ownership applied before external work; cross-account test needed. |
| BR-08 | `JobsController.list` clamps size 1–500 but passes raw page to `PageRequest.of` | Negative page likely becomes server error instead of 400; test P11. |
| BR-09 | Controller calls repository bulk soft delete with user-only predicate | AUD-004: active history removed despite confirmed preservation rule. |
| BR-10 | CV controller passes current user; `CvService` checks size, extension, magic bytes and virus scan | Upload deletes prior user CV rows before insert; clarify whether one base CV or multiple stored source CVs are intended. Use P07 files. |
| BR-11 | Workspace route/controller/service and invitation email path | AUD-006: out of scope. Avoid sending invitations during tests. |
| BR-12 | Billing public plans/webhook allowlist; authenticated checkout methods | Webhook signature/duplicate event and plan entitlements remain runtime/security tests. Auto-apply billing copy conflicts with R-10. |
| BR-13 | Skills controller uses current user and `@Valid` on selected inputs; `useQuickSkill` treats any resolved response as done | AUD-002: typed `ERROR`/`PROFILE_INCOMPLETE` responses can show success state; verify contract. |
| BR-14 | Auto-apply route/client/controller/service and billing copy; service has simulated submit step | AUD-005: out of scope. Service does not show external submission, but claims submitted state. |
| BR-15 | `ExtractProfileService` prompt constrains facts to source; apply service merge/replace; backend test types stale | Parser validation and untrusted CV tests needed. Java compile blocker AUD-001. |
| BR-16 | `ProfileImportApplyService` deduplicates imported skill names with case-insensitive comparison | Whitespace/Unicode variants still need tests; no confirmed failure. |
| BR-17 | Interview controller obtains current user for session/track operations; scheduled reminders | User-scoping visible at controller. Session ownership and repeat reminder tests pending. |
| BR-18 | Outreach controller passes current user for campaign/message actions | Service ownership, send/retry and consent verification pending; no external send test authorized. |
| BR-19 | Networking controller is authenticated and passes user identity | Contact lookup and duplicate tests pending. No workspace implied by networking feature. |
| BR-20 | Planner controller plus Dublin-zone reminder scheduler | Date/time, idempotency and timezone-boundary tests pending. |
| BR-21 | Watchlist controller passes user ID; service uses scoped lookup but scheduled run uses `Math.random()` for match counts | AUD-008: fabricated job-match counts and alerts, contrary to core product promise. |
| BR-22 | Referral validation public; create service checks self/duplicate and sends email non-fatally | Token/replay and email failure behavior pending; user has not ruled referrals out. |
| BR-23 | ~~Notification service~~ removed end-to-end | N/A |
| BR-24 | Plan/usage services and skill gates; billing UI advertises auto-apply entitlement | Remove auto-apply entitlement after audit closure; concurrency and renewal boundary tests pending. |
| BR-25 | Permit/progress controllers and scheduled aggregation sources inventoried | Freshness/empty-data and account-scope tests pending; no false data claim established here. |
| BR-26 | Account controller validates password/delete requests; current user comes from auth context | Reauth/session invalidation and export completeness need tests. |
| BR-27 | Seven annotations in `scheduler/` plus `service/WatchlistScheduler` use Dublin time; scheduling enabled in application | DST, lock and restart behavior pending. Watchlist scheduler executes fabricated counts. |

### State and boundary decisions

| Operation | Existing transition | Required invariant | Evidence/finding |
|---|---|---|---|
| Job clear | Any non-deleted user job → soft deleted | Applied/Interview and other active history retained | AUD-004 |
| Kanban patch | Any nonblank/free-form `status` or `kanbanColumn` → persisted; second setter wins when both supplied | Defined stage and consistent UI/API counts | AUD-007 |
| Watchlist run | Random `matchedCount`/`newCount` → stored total | Counts correspond to real matched jobs | AUD-008 |
| Auto-apply approval | `awaiting_approval` → simulated `completed`, `submittedAt` set | No app-submission claim | AUD-005 |
| Job fetch exception | Delivery exception → HTTP 200 summary with zero delivered | Failed fetch explained as failure/retry | AUD-009 |
| CV upload | Existing CV rows deleted → new active CV inserted | Source-CV retention policy must be confirmed | Open requirement; no fix yet |

### Cross-layer validation and integrity notes

- `KanbanUpdateRequest` annotates fields `@NotBlank`, but `KanbanController.patch()` does not apply `@Valid`. The frontend sends only `kanbanColumn` for moves and only `status` for favorite toggling, whereas setters in `UserJob` make each field overwrite the other. Stage, favorite and status semantics need reconciliation (AUD-007).
- Job list applies title filtering after paginated repository retrieval, so `totalCount`/`hasNext` can describe rows the UI never sees. This is a probable pagination contract issue to test with synthetic mixed-title data.
- `JobsController.fetchMore()` catches any delivery exception and returns a zero-delivered summary; the frontend can treat failure as success (AUD-009).
- Core job recommendations and CV/cover-letter skills remain in product scope. No service was called against external job boards, AI providers, payment systems or email during this session.

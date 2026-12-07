# Audit fix tracker

Source: NewCareers drawbacks audit (7 Dec 2026). Findings were re-checked in this tree before any status other than Open.

Order: Critical, then High, then Medium, then Low. System items (`#n`) before page items at the same severity. Cross-referenced duplicates are fixed once.

Branch: `cursor/audit-fixes-e9e0`, based on `local-changes-2026-12-07`. Pull request targets `main`.

| id | severity | title | status | commit | tests | note |
| --- | --- | --- | --- | --- | --- | --- |
| #1 | Critical | Two Flyway migrations share version 100 (V100__additional_performance_indexes.sql and V100__permit_analytics_full.sql). Flyway rejects dupl… | Fixed | 3c8953e | FlywayMigrationVersionUniquenessTest | GitHub main has only V100__permit_analytics_full.sql (deployed checksum kept). V100__additional_performance_indexes.sql was never on main, so it moved to V142 (next free version after V141). SQL body unchanged. audit_log vs audit_logs (#84) still open. Index creation uses CREATE INDEX inside Flyway's transaction, so the first prod migrate can lock writes. Full mvn test does not compile on this branch (pre-existing); this test was run with JUnit console against the migration directory. |
| #2 | High | Former Google-only users got a known placeholder bcrypt password in V137, and the marker string sits in the SQL comment. Normal password ma… | Open |  |  |  |
| #3 | Critical | V110 seeds an ADMIN user and V118 an e2e USER, with credentials published in the README, in the shared Flyway folder with no environment ga… | Fixed |  | PublishedSeedLoginGuardTest | V110 and V118 are already on GitHub main, so they were not edited (test freezes their SHA-256). V143 rotates those two password hashes unless the Flyway placeholder environment is exactly dev, and demotes the seed admin only while the published hash is still set. Prod and staging refuse to boot if the hashes remain. H2 (test profile, Flyway off) still has the README login. The replacement bcrypt is of a random password that was not stored. If that seed account was the only prod admin, set a new password and role in SQL. |
| #4 | High | 2FA is being deleted in the uncommitted working tree (service, entity, repository, tests, TwoFactorCard.tsx) with a new V140 migration, whi… | Open |  |  |  |
| #5 | Medium | Existing users are backfilled with AI-processing consent = true (V80, V81, V114) and User.aiProcessingConsent defaults to true, while GDPR.… | Open |  |  |  |
| #6 | Low | Outreach has no per-user daily cap, content scan or unsubscribe validation as the audits recommend, but the code never sends email (it only… | Open |  |  |  |
| #7 | Medium | Shared-pool ingest scrapes IrishJobs, Jobs.ie, Indeed RSS or Firecrawl search results, plus company career pages, which invites site Terms-… | Open |  |  |  |
| #8 | Medium | ClamAV is off by default (`clamav.enabled=false`), so uploads are unscanned unless prod turns it on. | Open |  |  |  |
| #9 | Medium | No zip-bomb protection for LinkedIn/ZIP imports and no image-dimension limit on portfolio uploads. | Open |  |  |  |
| #10 | Medium | Workspace notes are not sanitised server-side, so stored HTML/XSS in shared workspaces is possible (the React app shows no raw-HTML sinks,… | Open |  |  |  |
| #11 | Medium | AI output is not sanitised against prompt injection, even though scraped job descriptions feed the LLM. Output is cleaned only with DashSan… | Open |  |  |  |
| #12 | Medium | Account deletion, password and email change need no step-up reauth, and admin plan override has none either. | Open |  |  |  |
| #13 | Medium | Workspace members have no role-based access (owner/mentor/reviewer). | Open |  |  |  |
| #14 | Medium | Rate limits are thin: @RateLimited appears on only 7 of 41 controllers, although the audits mark rate limits FIXED on 100+ endpoints. Job s… | Open |  |  |  |
| #15 | Medium | Google OAuth is not fully removed: `POST /auth/google` and `/auth/google/link/confirm` are still mapped, with GoogleOAuthService, google-ap… | Open |  |  |  |
| #16 | Low | A legacy internal-trust setup is still configured (`internal.trust.header=X-Internal-User-Id`, `app.internal.secret` required at 32+ chars… | Open |  |  |  |
| #17 | Low | Base config excludes Redis and sets `ratelimit.require-shared-store=false`, so limits are per instance. Staging sets it to true and prod ha… | Open |  |  |  |
| #18 | Medium | Several schedulers have no ShedLock: interview reminders (hourly), planner reminders (two jobs), weekly progress and watchlist runs. With m… | Open |  |  |  |
| #19 | Low | Two weekly emails go out Monday 08:00 (WeeklyProgressScheduler and weeklyDigestEmail). The 08:00 and 08:30 deadline jobs are not duplicates… | Open |  |  |  |
| #20 | Medium | In-memory state breaks across instances or restarts: the SkillService dedup guard (ConcurrentHashMap), JobEvaluationProgressStore, TailorRe… | Open |  |  |  |
| #21 | Medium | Local profile runs H2 with `ddl-auto=update` and Flyway disabled, so migrations are never exercised locally. Schema and seed drift versus P… | Open |  |  |  |
| #22 | Low | Doc drift: LIMITATIONS, GDPR, EVALUATION_CONTRACT and CODEBASE_ISSUES_REPORT call AiEvalCacheService a no-op, but it is DB-backed and works… | Open |  |  |  |
| #23 | Medium | The AI provider story is inconsistent: README and config say NVIDIA is primary, skills use NVIDIA, light scoring and CV human-score go thro… | Open |  |  |  |
| #24 | Low | The documented rule that heavy skills (tailor-resume, prep-interview, skills-gap-plan, linkedin-optimize) are Claude-only is not applied: r… | Open |  |  |  |
| #25 | Medium | Heavy reliance on one NVIDIA key and endpoint, with a 500K tokens per user per day budget and low concurrency. Skills then degrade to heuri… | Open |  |  |  |
| #26 | Medium | The feed match percent is a deterministic keyword score (a hard role-family gate, any zero tech-stack hit returns 0, 25 base points for rol… | Open |  |  |  |
| #27 | Medium | When a user withdraws AI consent, only skill runs older than 30 days are purged. Recent AI data stays, and skill runs are otherwise kept 90… | Open |  |  |  |
| #28 | Medium | CVs and personal data go to US-based processors (NVIDIA, Google, Anthropic, Firecrawl, SerpAPI, Resend, Supabase). Transfers, DPAs and the… | Open |  |  |  |
| #29 | Medium | Scraping depends on fragile HTML selectors and company career pages. A broken source silently shrinks the shared pool, ingest is only twice… | Open |  |  |  |
| #30 | Medium | Auto-apply and Apply Assist automate submissions on third-party ATS sites, which risks Terms-of-Service breaches. There is an approve step,… | Open |  |  |  |
| #31 | Medium | About 25 files are modified or deleted but uncommitted (auth, pom.xml, deploy.yml, scripts, 2FA removal) and `.impeccable/` is untracked. T… | Open |  |  |  |
| #32 | Medium | deploy.yml builds the Docker image but never pushes it. It also repeats the CI test jobs and fires the Railway hook straight from a push to… | Open |  |  |  |
| #33 | Medium | E2E tests soft-skip (15 skip calls across 7 spec files: cv-cover-tier2, auth-google-login, auth-captcha, job-evaluation-modal, kanban, skil… | Open |  |  |  |
| #34 | Medium | The product is Ireland-only: Dublin-timezone crons and caps, EUR pricing, Irish boards, permit analytics, Irish tagline. Other markets are… | Open |  |  |  |
| #35 | Medium | Coverage is capped: roughly 100 employers, 10 listings per role per ingest run, SerpAPI 100 per month, Adzuna 250 per day, onboarding pool… | Open |  |  |  |
| #36 | Medium | The notification settings page is a stub (Coming soon), yet daily and weekly digests and reminders are emailed, so users cannot manage emai… | Open |  |  |  |
| #37 | Medium | Very large surface: 222 classes in one flat service package, 84 entities, 41 controllers, dozens of CV parser classes, and about 30 pages.… | Open |  |  |  |
| #38 | Low | Stripe webhook has an event-type allowlist and idempotency table now, but no IP allowlist and the create calls carry no Stripe idempotency… | Open |  |  |  |
| #39 | Low | Missing input caps: job search query length, CSV import row limit, contact email validation. | Open |  |  |  |
| #40 | Low | Minor auth items: CSRF cookie is HttpOnly only in prod/staging, and there is no login geolocation anomaly check. | Open |  |  |  |
| #41 | Low | Debug code ships in main: `CvService` has five `#region agent log` blocks and writes `debug-45a8b2.log`, and `DebugSessionLog` exists. | Open |  |  |  |
| #42 | Low | Dev guard bypass (`VITE_DEV_BYPASS_GUARDS`) is gated: main.tsx throws in a production build and env.ts requires dev and not prod. Residual… | Open |  |  |  |
| #43 | Low | Base CORS defaults include localhost origins, including the dead `:4000`. | Open |  |  |  |
| #44 | Low | StripeMockGateway is `@Profile("!prod")` and the real gateway is `@Profile("prod")`, so staging and any differently named profile run the m… | Open |  |  |  |
| #45 | Low | docker-compose defaults the Postgres password to `admin` and publishes port 5432 to the host. | Open |  |  |  |
| #46 | Low | Migration hygiene: versions 84 to 98 are absent while `out-of-order=false`, and U71 to U78 undo scripts are Flyway Teams-only and ignored i… | Open |  |  |  |
| #47 | Low | `/kanban` redirects to `/jobs` and drops `?column=`, so Recommended Jobs View all does not open the Discovered column. | Open |  |  |  |
| #48 | Low | Cron comments and code disagree: prune-seen-jobs is documented as 07:50 but scheduled at 02:00 with no zone, and `nightlyJobScore` is a ret… | Open |  |  |  |
| #49 | Low | Startup catch-up (`jobs.nightly.catchup-on-startup=true` in test) re-runs a missed ingest on every restart, spending free-tier source budge… | Open |  |  |  |
| #50 | Low | Deprecated delivery methods remain, legacy Gemini naming (`jobs.gemini.prerank.pool`) persists, and the only backend TODO says users who de… | Open |  |  |  |
| #51 | Low | Annual billing is shown as Coming soon. | Open |  |  |  |
| #52 | Low | No daily cap on Kanban or Apply Assist applications. | Open |  |  |  |
| #53 | Low | Hard daily limits frustrate heavy users: 25 new jobs per day, 3 per cron run, 500K tokens per day, 5 skill starts per minute. | Open |  |  |  |
| #54 | Low | CI job is named lint + build but has no lint step, and JaCoCo upload is continue-on-error with no coverage gate. | Open |  |  |  |
| #55 | Low | Stale BFF/middleware references: `:4000` in frontend env files and `APP_BASE_URL` example, `X-Internal-Secret` in controller CORS Javadoc,… | Open |  |  |  |
| #56 | Low | Other doc drift: GDPR.md mentions google sub, FLOW_AUDIT_10 still labels admin service auth CRITICAL, `SAAS_TRIAL_DAYS` lingers after trial… | Open |  |  |  |
| #57 | Low | Repo clutter: frontend-run.log (about 190 KB), debug logs, `.tmp-h2.sql`, `playwright-report-skills/`, `.tools/m2` Maven cache, large PNGs… | Open |  |  |  |
| #58 | Low | Inconsistent routing: some controllers map both `/api/v1/...` and bare paths, some map `/api/...` under context path `/api`, and there are… | Open |  |  |  |
| #59 | Low | Both RestTemplate and WebClient stacks are configured (web plus webflux). | Open |  |  |  |
| #60 | Low | Feature flags `VITE_FEATURE_AGENT_MEMORY` and `VITE_FEATURE_AUTO_APPLY` are unused; routes are always on. | Open |  |  |  |
| #61 | Low | Build JDK mismatch: pom comment says JDK 25 runs the compiler with a Lombok pin, while README, CI and Dockerfile use JDK 21. | Open |  |  |  |
| #62 | Low | 404 art is hotlinked from Googleusercontent, leaking visitor IPs, and Sentry/PostHog consent gating is not confirmed. | Open |  |  |  |
| #63 | High | The security audits overclaim: SECURITY_AUDIT_REPORT and 17 FLOW_AUDITs mark @ResourceOwner, requireAdmin() and rate limits as FIXED, but R… | Open |  |  |  |
| #64 | Low | .gitignore covers `.env`, `.env.local`, `.env.test`, `backend/.env` and `frontend/.env`, but has no `.env.*` catch-all, and `frontend/.env.… | Open |  |  |  |
| #65 | Medium | SkillService looks up user jobs with unscoped `findById(userJobId)` in the evaluate path: it overwrites that job's scores and summary and r… | Open |  |  |  |
| #66 | Low | PdfExportService.generateMockInterviewReportPdf has no ownership check on the session, but nothing calls it, so it is dead code that would… | Open |  |  |  |
| #67 | Medium | Claude failover never fires for Gemini errors: GeminiService.generate catches every exception and returns an `{"error":...}` JSON string, s… | Open |  |  |  |
| #68 | Low | Gemini sends its API key in the URL query string, and in stub mode (profile stub/test or gemini.stub) it returns a canned `score: 85` for e… | Open |  |  |  |
| #69 | Medium | `monthlyBackupRestoreTest` is fake: it only logs that the PITR restoration test completed successfully, so the team gets false assurance ab… | Open |  |  |  |
| #70 | Medium | ApplicationTask deadline emails have no reminder-sent flag, so each task is re-emailed daily for the whole lookahead window. The loop also… | Open |  |  |  |
| #71 | Medium | If unified ingest throws, ingestThenAssign returns without assigning anyone jobs from the existing pool. Ingest itself loops roles sequenti… | Open |  |  |  |
| #72 | Low | Job dedup is check-then-insert on the fingerprint with no duplicate-key catch, so overlapping runs (cron plus startup catch-up) can abort a… | Open |  |  |  |
| #73 | Medium | assignFromPool ranks the whole 500-job pool for every user, and DailyLimitService.getCount reloads all of today's rows plus their jobs on e… | Open |  |  |  |
| #74 | Medium | The daily job quota counts only non-deleted rows that pass the current match and role filters, so deleting cards or editing the profile fre… | Open |  |  |  |
| #75 | Medium | Plan quota enforcement (monthly runs, daily tokens) uses JVM-local locks and counters in QuotaReservationService, so limits can be exceeded… | Open |  |  |  |
| #76 | Low | JwtService.claims() queries the revoked-JTI table on every parse, and the session filter parses and loads the user per request, so each API… | Open |  |  |  |
| #77 | Medium | Checkout and cancel hold a row lock (`findByOrganizationIdForUpdate`) and a DB transaction across Stripe HTTP calls. Invoice and portal rea… | Open |  |  |  |
| #78 | Low | Webhook idempotency acquires its row in the same transaction as dispatch, so a concurrent duplicate may mark the transaction rollback-only… | Open |  |  |  |
| #79 | Low | Invoice currency falls back to usd when missing, and the webhook body is read in a way that is quadratic for large payloads (capped by MAX_… | Open |  |  |  |
| #80 | Medium | Refresh-token reuse deletes the whole token family with no grace window, so two tabs refreshing at once can log the user out everywhere. | Open |  |  |  |
| #81 | Low | Forgot-password reveals account existence through the rate-limit 429, and anyone can keep invalidating a victim's pending reset OTP by requ… | Open |  |  |  |
| #82 | Low | The failed-login lockout counter is not reset when the lock expires, so one extra failure re-locks the account. | Open |  |  |  |
| #83 | Medium | Permit ingestion is enabled by default and shells out to python3, but backend/Dockerfile installs neither Python nor ingest_permit_stats.py… | Open |  |  |  |
| #84 | Low | V100 additional indexes guard on a table named `audit_log` while the schema uses `audit_logs`, so those indexes silently never get created. | Open |  |  |  |
| #85 | Low | AiEvalCacheService.evictAllForUser loads and deletes rows one by one instead of a bulk delete. | Open |  |  |  |
| #86 | Medium | Light evaluation starts one virtual thread per job with no concurrency cap and joins with no timeout, so a large feed can hit Gemini rate l… | Open |  |  |  |
| #87 | Medium | Most source adapters are dead on the live path: JobScrapeService.fetchRaw and scrapeAll have no callers (only HealthCheckController injects… | Open |  |  |  |
| #88 | Low | In the frontend, any failure of the silent token refresh (even a network blip or 5xx) clears the session and redirects to login. | Open |  |  |  |
| #89 | Low | sessionStorage holds the pending-signup email and consents and the full onboarding CV draft markdown, which an XSS bug could read. Access t… | Open |  |  |  |
| #90 | High | RateLimitFilter runs before authentication, so signed-in users are counted in the anonymous per-IP bucket (30/min). Normal browsing of two… | Open |  |  |  |
| #91 | Medium | Client IP is taken from the leftmost X-Forwarded-For value, so a caller can pick its own rate-limit bucket. The audit harness bypassed the… | Open |  |  |  |
| #92 | Medium | The PWA service worker caches authenticated API responses: `/api/skills/*` StaleWhileRevalidate for 24h and other `/api/*` NetworkFirst for… | Open |  |  |  |
| #93 | Medium | Refresh tokens are bound to user agent plus IPv4 /24 (or the full IPv6 address). A network change, mobile handover or IPv6 privacy address… | Open |  |  |  |
| #94 | High | On a fresh `test` profile (H2), login returns 500: Column UP1_0.CERTIFICATIONS not found. Hibernate emits `text[]` for certifications, fact… | Open |  |  |  |
| page:shell#1 | High | Signed-in browsing hits 429 Too Many Requests because rate limiting runs before auth and uses the anonymous 30/min IP bucket. | Open |  |  |  |
| page:shell#2 | High | Top nav links only Dashboard and Jobs. 17 routes (pipeline, cv, skills, networking, workspaces, progress, refer, planner, auto-apply, watch… | Open |  |  |  |
| page:shell#3 | Medium | At 375px the top nav overflows by 15px on every signed-in page: the logo overlaps Dashboard/Jobs and the avatar is cut off. | Open |  |  |  |
| page:shell#4 | Medium | Users are logged out with Refresh token binding mismatch when their IP leaves the /24 (network change, mobile). | Open |  |  |  |
| page:shell#5 | Medium | Service worker caches authenticated API responses for 6 to 24 hours with no purge on logout found. | Open |  |  |  |
| page:shell#6 | Medium | Cookie banner covers about 30% of the phone screen and overlaps primary buttons (e.g. onboarding Continue) until dismissed. | Open |  |  |  |
| page:shell#7 | Medium | Serious color-contrast violations on every signed-in page (3 to 6 nodes each, nav pills and muted text). | Open |  |  |  |
| page:shell#8 | Low | Pages have no main landmark, so screen-reader users cannot jump to content. | Open |  |  |  |
| page:shell#9 | Low | Brand is inconsistent: logo says Landrole, copy and titles say NewCareers, PWA manifest says CareerOps. | Open |  |  |  |
| page:shell#10 | Low | Usage pills read Jobs 5 / 5, Tokens 50k / 50k, Skills 5 / 5 with no label saying used or remaining, and the limits differ from the document… | Open |  |  |  |
| page:home#1 | Medium | At 375px the logo overlaps the Log in and Start free buttons and Log in wraps to two lines. | Open |  |  |  |
| page:home#2 | Medium | Testimonials are hard-coded named people (Sarah O'Connor, James Murphy, Priya Nair) with specific outcomes, which reads as fabricated socia… | Open |  |  |  |
| page:home#3 | Low | Nav item Blog links to /help and How It Works links to /#features; there is no blog. | Open |  |  |  |
| page:home#4 | Low | 2 color-contrast violations. | Open |  |  |  |
| page:getstarted#1 | Medium | Contact Sales links to /sales, which has no route, so the visitor lands on the login or 404 page. | Open |  |  |  |
| page:getstarted#2 | Medium | The I am an Employer card promises 1M+ vetted candidates and collaborative hiring pipelines but links to the candidate /signup; no employer… | Open |  |  |  |
| page:getstarted#3 | Low | Unsupported claim Join 1M+ professionals. | Open |  |  |  |
| page:getstarted#4 | Low | 2 color-contrast violations. | Open |  |  |  |
| page:login#1 | Medium | Any protected URL opened while logged out goes to /login?reason=session_expired, so first-time visitors see a session-expired message. | Open |  |  |  |
| page:login#2 | Medium | Deep links are lost: /cv, log in, lands on /dashboard instead of /cv. The auth-failure redirect does a full reload and drops state.from. | Open |  |  |  |
| page:signup#1 | Low | Pending signup email and consents are kept in sessionStorage. | Open |  |  |  |
| page:forgot#1 | Low | The UI hides account existence, but the rate-limit 429 still reveals it. | Open |  |  |  |
| page:reset#1 | Medium | An invalid or expired reset link silently redirects to /forgot-password with no explanation. | Open |  |  |  |
| page:legal#1 | Medium | At 375px the legal pages overflow by 116px and the Accessibility nav link is cut off; the header nav does not wrap. | Open |  |  |  |
| page:legal#2 | Low | Help page is one support email line with no FAQ or guides. | Open |  |  |  |
| page:pricing#1 | Medium | 42 color-contrast violations, mostly the greyed Free and Elite cards. | Open |  |  |  |
| page:pricing#2 | Medium | Prices disagree: Pro 49 EUR and Elite 99 EUR here, but 19 and 299 EUR fallbacks in account billing; UI says Elite while the backend plan is… | Open |  |  |  |
| page:pricing#3 | Low | Yearly toggle only says Coming soon. | Open |  |  |  |
| page:onboarding#1 | Medium | Uploading a CV in step 1 sends no request and pre-fills nothing; step 2 work and education fields stay empty although the dropzone says det… | Open |  |  |  |
| page:onboarding#2 | Medium | Sidebar and footer claim AES-256 End-to-End Encryption, SECURE SSL and ENCRYPTED; the app has no end-to-end encryption. | Open |  |  |  |
| page:onboarding#3 | Low | Profile completeness stays at 0% after step 1 fields are filled. | Open |  |  |  |
| page:onboarding#4 | Low | Experience step says 1 work entries filled while the entry is empty (count and grammar). | Open |  |  |  |
| page:onboarding#5 | Low | Encoding glitch: fit your profile ? not random listings (dash rendered as ?). | Open |  |  |  |
| page:onboarding#6 | Low | nested-interactive (serious) plus 6 to 8 color-contrast violations. | Open |  |  |  |
| page:welcome#1 | Low | /welcome always redirects to /dashboard?welcome=1, so the WelcomeDashboard page never renders. | Open |  |  |  |
| page:dashboard#1 | Medium | Permit intelligence widget shows static seeded figures (18,420 permits, Google 860) as if live. | Open |  |  |  |
| page:dashboard#2 | Medium | Job matching has not run yet and Find jobs gives no visible result for a user with no CV. | Open |  |  |  |
| page:pipeline#1 | Medium | At 1280px the content is flush against the left edge with no container padding. | Open |  |  |  |
| page:pipeline#2 | Low | Product tour overlay opens on every load and covers the page. | Open |  |  |  |
| page:pipeline#3 | Low | Fetch Live Jobs and Scan For New Jobs do the same thing and duplicate the /jobs board. | Open |  |  |  |
| page:pipeline#4 | Low | Page has no nav link; reachable only by URL. | Open |  |  |  |
| page:jobs#1 | Medium | Fetch jobs without a CV returns 400 Upload your CV before fetching jobs, and no message was visible 8s later (toast may have expired). | Open |  |  |  |
| page:jobs#2 | Low | /kanban?column=Discovered redirects to /jobs and drops the column. | Open |  |  |  |
| page:jobdetail#1 | Low | Unknown job id shows This job is no longer in your pipeline (it never existed), logs a console error and has no h1. | Open |  |  |  |
| page:billsuccess#1 | High | Always says Your payment was successful. Your plan is now active, without checking the session or plan; the polling loop is not cancelled o… | Open |  |  |  |
| page:billcancel#1 | Low | 5 color-contrast violations. | Open |  |  |  |
| page:profile#1 | Low | Deleting a profile section uses the browser window.confirm dialog. | Open |  |  |  |
| page:security#1 | Medium | Password hint says at least 12 characters with a symbol, then minimum 8; frontend and backend enforce 8 with upper, lower and digit, no sym… | Open |  |  |  |
| page:security#2 | Medium | No two-factor option on the page; 2FA is being removed in the uncommitted tree. | Open |  |  |  |
| page:security#3 | Low | Active sessions lists every session as Chrome on Linux, Active now, with no this-device marker; only End All is visible. | Open |  |  |  |
| page:notifications#1 | Low | Page is a Coming soon stub. | Open |  |  |  |
| page:acctbilling#1 | Medium | Shows Upgrade to Elite, CV versions 0 / infinity, 0.00 EUR, and limits of 50,000 tokens, 5 skill runs and 10 auto-apply runs that differ fr… | Open |  |  |  |
| page:acctbilling#2 | Low | Checkout is a mock in this profile, so upgrade cannot be exercised end to end. | Open |  |  |  |
| page:danger#1 | Low | Reversible consent toggles (AI processing, marketing, analytics) sit under Danger Zone, labelled irreversible. | Open |  |  |  |
| page:interviews#1 | Medium | Three queries with no error state; a failed request looks like no data. | Open |  |  |  |
| page:interview#1 | Medium | Finishing a mock interview only console.logs the result, so the score is discarded. | Open |  |  |  |
| page:interview#2 | Low | Reads window.location instead of the router (comment: in production this would come from useSearchParams). | Open |  |  |  |
| page:interview#3 | Low | Without jobId the page has no h1 and no guidance; it is reachable only by URL. | Open |  |  |  |
| page:networking#1 | Low | Add-contact modal labels are not associated with their inputs. | Open |  |  |  |
| page:networking#2 | Low | Delete uses window.confirm. | Open |  |  |  |
| page:workspaces#1 | Low | Create-workspace modal labels are not associated with their inputs. | Open |  |  |  |
| page:workspaces#2 | Low | Delete uses window.confirm. | Open |  |  |  |
| page:cv#1 | Medium | The CV manager, which unblocks job fetching, has no nav link, and the /jobs error does not link to it. | Open |  |  |  |
| page:skills#1 | Medium | Dead end: No job roles found. Create a job role first, with no button or link to create one. | Open |  |  |  |
| page:analytics#1 | Medium | Critical axe violations: a button with no name and a select with no label. | Open |  |  |  |
| page:analytics#2 | Low | Table overflows at 375px. | Open |  |  |  |
| page:refer#1 | Medium | At 375px the page overflows by 297px and the gradient header overlaps the title. | Open |  |  |  |
| page:refer#2 | Low | Promises 1 free month of Pro per referral; no reward fulfilment was found. | Open |  |  |  |
| page:refer#3 | Low | Referral link is built from the current origin (localhost in dev); not confirmed for production. | Open |  |  |  |
| page:autoapply#1 | Medium | At 375px the page overflows by 99px. | Open |  |  |  |
| page:autoapply#2 | Medium | Claims an AI browser agent fills and submits applications for you. | Open |  |  |  |
| page:watchlists#1 | Low | Delete uses window.confirm. | Open |  |  |  |
| page:outreach#1 | Medium | Shows a Messages Sent metric, but the backend never sends email. | Open |  |  |  |
| page:outreach#2 | Low | Delete uses window.confirm. | Open |  |  |  |
| page:agentmemory#1 | High | Search calls GET /agent-memory/search, which no backend controller maps, so search always fails. | Open |  |  |  |
| page:agentmemory#2 | Medium | Placeholder exposes a developer feature: Query the local agent-memory daemon directly. | Open |  |  |  |
| page:agentmemory#3 | Low | Toggle button has no accessible name. | Open |  |  |  |
| page:resumeversions#1 | Medium | Every load calls GET /resume-versions/recommend, which returns 404 when there is no recommendation, logging 2 console errors. | Open |  |  |  |
| page:resumeversions#2 | Low | Delete uses window.confirm. | Open |  |  |  |
| page:adminsaas#1 | Medium | At 375px the admin dashboard overflows by 57px. | Open |  |  |  |
| page:adminsaas#2 | Low | Override plan link is small and fails contrast (5 nodes). | Open |  |  |  |
| page:adminsaas#3 | Low | services/adminApi.ts calls /admin/stats, /admin/users, /admin/flags and impersonate, which do not exist; nothing imports it. | Open |  |  |  |
| page:adminexp#1 | Low | 5 color-contrast violations. | Open |  |  |  |
| page:notfound#1 | Medium | Logged out, an unknown URL redirects to the session-expired login instead of the 404 page. | Open |  |  |  |
| page:notfound#2 | Low | 404 artwork is hotlinked from googleusercontent. | Open |  |  |  |
| page:devonly#1 | Low | pages/dev/LoaderPreviewPage.tsx is untracked and has no route. | Open |  |  |  |

Counts: 94 system + 86 page = 180 rows.

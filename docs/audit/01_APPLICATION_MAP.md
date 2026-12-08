# Application map — Session 1 source inventory

## Session 6 route changes

The baseline route/endpoint counts below remain the pre-remediation inventory. Frontend `/auto-apply` and `/workspaces` routes and their Spring controller mappings were retired in Session 5; authenticated API probes in Session 6 returned 404. Remaining organization and historical automation classes were not deleted. Final coverage is in `12_FINAL_AUDIT_REPORT.md`.

Source snapshot: `bf30dc7a412ced4fa13f6294290777a20f29434b` plus protected pre-existing frontend edits. This is a static map; runtime reachability and authorization are reserved for later sessions. Source references are relative to the repository root.

**Scope update (2026-12-07):** the user confirmed that NewCareers is an individual job-matching and preparation product. The user alone applies to jobs. Workspace sharing and auto-apply routes/API are existing implementation outside intended scope; see `02_REQUIREMENTS_AND_ASSUMPTIONS.md` and findings register. Job tracking remains useful but active application history must be preserved.

## Stack and deployment

- Frontend: React 18, TypeScript, Vite 5, React Router 6, React Query, Axios; `frontend/src/App.tsx` defines browser routes; `frontend/src/services/` defines API calls. Vite proxies `/api` to Java in local development.
- Backend: Java 21 target, Spring Boot 3.3.4, Spring MVC, Security, JPA, Validation, scheduled jobs; 41 controller source files, 71 repository files, 170 top-level service files, 141 Flyway migration files. `backend/pom.xml` defaults to a `run` profile that skips tests.
- Data: PostgreSQL with Flyway outside local test profile. Local runtime test profile uses file H2 and `ddl-auto=update`; backend unit tests configure in-memory H2 and disable Flyway. Entities live in `backend/src/main/java/com/careerops/model/`.
- Authentication: JWT access/refresh cookies, CSRF cookie/filter, `JwtSessionFilter`, `PublicPathPolicy`, role checks via Spring method security. Browser guard in `frontend/src/components/ProtectedRoute.tsx` is UX enforcement.
- Infrastructure: `docker-compose.yml`, `docker-compose.prod.yml`, Spring staging/prod config, Actuator/Prometheus, Sentry frontend, Redis/Caffeine and ShedLock dependencies. Deployment behavior needs runtime verification.
- External systems: Google OAuth, Stripe, Resend, AI providers, Firecrawl, SerpAPI, job boards and ATS feeds. `backend/.env` exists and was not inspected; no external integration was exercised.
- Background work: scheduled company-career scanning, interview/planner reminders, permit ingestion and weekly progress. Source under `backend/src/main/java/com/careerops/scheduler/`.
- `backend/src/main/java/com/careerops/service/WatchlistScheduler.java` is another scheduled component, omitted from the `scheduler/` directory-only inventory below. It runs active watchlists every six hours. Its current service path fabricates match counts (AUD-008).
- Tests: Vitest unit/component suite, 34 Playwright E2E support/spec files, 162 Java test files. Browser execution is Phase 5.

## Route groups

`frontend/src/App.tsx` defines guest, public, onboarding, protected, and admin route groups. The full route declaration inventory follows below. Redirects are identified as such. Protected pages share `DashboardLayout`; admin pages require `user.role === 'ADMIN'` in the UI. API enforcement must be checked separately.

## API shape

Controllers are under `backend/src/main/java/com/careerops/controller/`. `SecurityConfig` permits paths in `PublicPathPolicy` and requires authentication otherwise. Several controllers declare both `/...` and `/v1/...` aliases; the application context path must be considered when resolving full URLs. Annotation inventory below lists 268 mapping declarations, including class-level mappings, rather than claiming every path is reachable. Request/response DTOs are under `backend/src/main/java/com/careerops/dto/` (50 top-level files). Repository interfaces are under `repository/`. Seventy model files carry `@Entity`. Mapping aliases and endpoint paths require live OpenAPI reconciliation in Session 3.

## Major flow traces to verify in Session 2–3

| Flow | Frontend | Controller/API | Authentication and business layer | Data/integration | Response and UI |
|---|---|---|---|---|---|
| Sign up and login | `Signup.tsx`, `Login.tsx`, `AuthContext.tsx`, `publicAuthApi.ts` | `AuthController` `/auth/signup-intent`, `/auth/register`, `/auth/login`, `/auth/me` | Public-path policy, captcha/OTP and auth services; session and CSRF filters | `User`, signup intent, token/session records; optional Google/Resend | Auth context redirects through onboarding or dashboard |
| Onboard/profile import | `Onboarding.tsx`, `AccountProfilePage`, `ProfileImportPage` | `OnboardingController`, `ProfileController` | User identity, profile validation and import/parse services | `UserProfile`, CV/profile data and AI parsing | Delivery status polling, profile form feedback |
| Discover jobs | `Dashboard`, `Kanban`, `JobDetail` | `JobsController` `/jobs`, `/jobs/fetch`, `/jobs/{userJobId}` | `AuthUtil.currentUserId`, profile match policy, limits, evaluation services | `UserJob`, `Job`, job sources and AI evaluation cache | Job cards, detailed evaluation, fetch status |
| Pipeline and applications | `Kanban`, `PipelineDashboard` | `KanbanController`, `JobsController` | User-owned job lookup, stage/limit services | `UserJob`, `ApplicationCv`, application run/task | Kanban state and application feedback |
| CV and skills | `CvManager`, `Skills` | `CvController`, `SkillsController` | Identity, upload/plan gates, skill services | `UserCv`, `SkillRun`, AI providers | CV list/download and skill output |
| Collaboration | `WorkspacePage`, `NetworkingPage` | `WorkspaceController`, `NetworkingController` | Identity plus workspace/member service checks | Workspace, member, note and contact records | Workspace and networking lists/forms |
| Billing and admin | `BillingPage`, `SaasDashboard` | `BillingController`, `AdminSaasController`, `AdminController` | Public plans/webhook; admin role on admin controllers | `Subscription`, Stripe, metrics | Plan state and admin dashboards |

## Inventory notes

- Source annotation counts are not verified runtime endpoint counts. Controllers can contain aliases and specialized mappings; full OpenAPI/live-route reconciliation remains pending.
- A route/source inventory is below; runtime blocked/unreachable status remains pending until Phase 5.
- Known baseline limitation: Java test compilation fails before tests execute, so backend contract verification is unavailable in Session 1.

## Forms, data models and constraints

- Eleven TSX files contain a literal `<form>`/`<Form`: `Login.tsx`, `Signup.tsx`, `ForgotPasswordPage.tsx`, `Onboarding.tsx`, `BasicInfoStep.tsx`, `ExperienceStep.tsx`, `ChangePasswordCard.tsx`, `GoogleConsentSheet.tsx`, `JobSearchBar.tsx`, `OutreachDraftModal.tsx`, `DomainPermitWidget.tsx`. Other data entry uses field groups and dialogs without literal form tags; these are covered by route/component review in Phase 5.
- API request/response models: 50 top-level Java DTO source files in `backend/src/main/java/com/careerops/dto/`; TypeScript API types in `frontend/src/types/` and generated `openapi.d.ts`. The source declaration list below maps controller methods to DTOs through their method signatures.
- Data access: 71 repository source files. Domain model includes users/sessions/consents, profile/CV, jobs/user jobs, application tasks, subscriptions/plans, skills, interviews, outreach/networking, shared workspaces, analytics/permits and audit logs.
- Database integrity: JPA model has `@Table`, `@UniqueConstraint`, `@Index`, `unique=true` and `nullable=false` declarations (460 source matches); migrations contain index/constraint/unique declarations (274 source matches). Counts are matches rather than verified distinct constraints. Phase 3 will reconcile constraints with business invariants.
- Feature flags and experiments: `FeatureFlag`, `Experiment`, `ExperimentAssignment`, experiment controllers and frontend `ExperimentContext.tsx`.
- Caching/queues: Caffeine/Redis in dependencies and Spring config; `DeadLetterQueue` entity and AI evaluation cache service. Runtime configuration remains unverified.

## Frontend route declarations

<!-- generated route inventory -->

| Path | Declaration | Source |
|---|---|---|
| `/` | route | `frontend/src/App.tsx:140` |
| `/login` | route | `frontend/src/App.tsx:149` |
| `/signup` | route | `frontend/src/App.tsx:150` |
| `/forgot-password` | route | `frontend/src/App.tsx:151` |
| `/reset-password` | route | `frontend/src/App.tsx:152` |
| `/register` | redirect | `frontend/src/App.tsx:155` |
| `/get-started` | route | `frontend/src/App.tsx:156` |
| `/privacy` | route | `frontend/src/App.tsx:157` |
| `/terms` | route | `frontend/src/App.tsx:158` |
| `/help` | route | `frontend/src/App.tsx:159` |
| `/accessibility` | route | `frontend/src/App.tsx:160` |
| `/billing` | route | `frontend/src/App.tsx:161` |
| `/pricing` | redirect | `frontend/src/App.tsx:162` |
| `/legal/privacy` | redirect | `frontend/src/App.tsx:163` |
| `/legal/terms` | redirect | `frontend/src/App.tsx:164` |
| `/legal/help` | redirect | `frontend/src/App.tsx:165` |
| `/legal/accessibility` | redirect | `frontend/src/App.tsx:166` |
| `/onboarding` | route | `frontend/src/App.tsx:170` |
| `/welcome` | route | `frontend/src/App.tsx:175` |
| `/dashboard` | route | `frontend/src/App.tsx:176` |
| `/pipeline` | route | `frontend/src/App.tsx:177` |
| `/jobs/:id` | route | `frontend/src/App.tsx:178` |
| `/profile` | redirect | `frontend/src/App.tsx:179` |
| `/profile/import` | redirect | `frontend/src/App.tsx:180` |
| `/billing/success` | route | `frontend/src/App.tsx:181` |
| `/billing/cancel` | route | `frontend/src/App.tsx:182` |
| `/account` | route | `frontend/src/App.tsx:183` |
| `profile` | route | `frontend/src/App.tsx:186` |
| `import` | route | `frontend/src/App.tsx:188` |
| `security` | route | `frontend/src/App.tsx:190` |
| `billing` | route | `frontend/src/App.tsx:192` |
| `danger-zone` | route | `frontend/src/App.tsx:193` |
| `/interviews` | route | `frontend/src/App.tsx:195` |
| `/interview` | route | `frontend/src/App.tsx:196` |
| `/networking` | route | `frontend/src/App.tsx:197` |
| `/workspaces` | route | `frontend/src/App.tsx:198` |
| `/progress` | route | `frontend/src/App.tsx:199` |
| `/jobs` | route | `frontend/src/App.tsx:200` |
| `/kanban` | redirect | `frontend/src/App.tsx:201` |
| `/cv` | route | `frontend/src/App.tsx:202` |
| `/skills` | route | `frontend/src/App.tsx:203` |
| `/analytics` | route | `frontend/src/App.tsx:204` |
| `/refer` | route | `frontend/src/App.tsx:205` |
| `/planner` | route | `frontend/src/App.tsx:206` |
| `/auto-apply` | route | `frontend/src/App.tsx:207` |
| `/watchlists` | route | `frontend/src/App.tsx:208` |
| `/outreach` | route | `frontend/src/App.tsx:209` |
| `/agent-memory` | route | `frontend/src/App.tsx:210` |
| `/resume-versions` | route | `frontend/src/App.tsx:211` |
| `/admin/saas` | route | `frontend/src/App.tsx:216` |
| `/admin/experiments` | route | `frontend/src/App.tsx:217` |
| `*` | route | `frontend/src/App.tsx:222` |
## Backend controller mapping declarations

<!-- generated endpoint inventory -->

| Source | Mapping annotation |
|---|---|
| `AccountController.java:31` | `@RequestMapping("/account")` |
| `AccountController.java:58` | `@PatchMapping("/password")` |
| `AccountController.java:86` | `@GetMapping(value = "/export", produces = MediaType.APPLICATION_JSON_VALUE)` |
| `AccountController.java:102` | `@DeleteMapping` |
| `AccountController.java:111` | `@PostMapping("/delete")` |
| `AdminController.java:23` | `@RequestMapping({"/api/v1/admin", "/admin"})` |
| `AdminController.java:37` | `@GetMapping("/ai-provider/metrics")` |
| `AdminPermitIngestionController.java:26` | `@RequestMapping({"/v1/admin", "/admin"})` |
| `AdminPermitIngestionController.java:46` | `@PostMapping("/permits/ingest")` |
| `AdminSaasController.java:26` | `@RequestMapping({"/admin/saas", "/v1/admin/saas"})` |
| `AdminSaasController.java:36` | `@GetMapping("/metrics")` |
| `AdminSaasController.java:41` | `@GetMapping("/subscriptions")` |
| `AdminSaasController.java:51` | `@PostMapping("/subscriptions/{orgId}/override-plan")` |
| `AdminSaasController.java:58` | `@GetMapping("/feature-flags")` |
| `AdminSaasController.java:63` | `@PostMapping("/feature-flags/{id}/toggle")` |
| `AdminSaasController.java:68` | `@GetMapping("/ai-usage")` |
| `AgentMemoryController.java:19` | `@RequestMapping("/agent-memory")` |
| `AgentMemoryController.java:29` | `@GetMapping` |
| `AgentMemoryController.java:37` | `@PostMapping` |
| `AgentMemoryController.java:42` | `@PatchMapping("/{id}/toggle")` |
| `AgentMemoryController.java:48` | `@DeleteMapping("/{id}")` |
| `AgentMemoryController.java:55` | `@DeleteMapping` |
| `AnalyticsController.java:25` | `@RequestMapping("/analytics")` |
| `AnalyticsController.java:35` | `@GetMapping("/summary")` |
| `AnalyticsController.java:41` | `@GetMapping("/funnel")` |
| `AnalyticsController.java:59` | `@GetMapping("/time-series")` |
| `ApplicationPlannerController.java:30` | `@RequestMapping({"/api/v1/planner", "/planner"})` |
| `ApplicationPlannerController.java:40` | `@PostMapping("/plan")` |
| `ApplicationPlannerController.java:60` | `@PostMapping("/plan/async")` |
| `ApplicationPlannerController.java:80` | `@GetMapping("/plan/result/{jobId}")` |
| `AuthController.java:37` | `@RequestMapping({"/auth", "/v1/auth"})` |
| `AuthController.java:68` | `@GetMapping("/captcha/challenge")` |
| `AuthController.java:73` | `@PostMapping("/signup-intent")` |
| `AuthController.java:78` | `@PostMapping({"/register", "/signup"})` |
| `AuthController.java:85` | `@PostMapping("/login")` |
| `AuthController.java:92` | `@PostMapping("/google")` |
| `AuthController.java:99` | `@PostMapping("/google/link/confirm")` |
| `AuthController.java:106` | `@PostMapping("/forgot-password")` |
| `AuthController.java:112` | `@PostMapping("/reset-password")` |
| `AuthController.java:117` | `@PostMapping("/onboarding/check-email")` |
| `AuthController.java:124` | `@PostMapping("/onboarding/check-password")` |
| `AuthController.java:132` | `@PostMapping("/onboarding/send-verification-otp")` |
| `AuthController.java:139` | `@PostMapping("/onboarding/resend-verification-otp")` |
| `AuthController.java:146` | `@PostMapping("/onboarding/verify-email")` |
| `AuthController.java:156` | `@PostMapping(value = "/onboarding/parse-cv", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)` |
| `AuthController.java:195` | `@PostMapping("/refresh")` |
| `AuthController.java:214` | `@PostMapping("/logout")` |
| `AuthController.java:273` | `@GetMapping("/me")` |
| `AuthController.java:285` | `@PostMapping("/reauth")` |
| `AutoApplyController.java:21` | `@RequestMapping({"/applications/auto", "/auto-apply"})` |
| `AutoApplyController.java:33` | `@GetMapping("/answers")` |
| `AutoApplyController.java:38` | `@PostMapping("/answers")` |
| `AutoApplyController.java:43` | `@DeleteMapping("/answers/{id}")` |
| `AutoApplyController.java:51` | `@GetMapping("/history")` |
| `AutoApplyController.java:56` | `@GetMapping("/status/{runId}")` |
| `AutoApplyController.java:61` | `@PostMapping("/start/{userJobId}")` |
| `AutoApplyController.java:70` | `@PostMapping("/approve/{runId}")` |
| `AutoApplyController.java:76` | `@PostMapping("/retry/{runId}")` |
| `BillingController.java:34` | `@RequestMapping({"/billing", "/v1/billing"})` |
| `BillingController.java:43` | `@GetMapping({"/subscription", "", "/"})` |
| `BillingController.java:49` | `@GetMapping("/plans")` |
| `BillingController.java:54` | `@GetMapping("/usage")` |
| `BillingController.java:62` | `@PutMapping("/organization")` |
| `BillingController.java:69` | `@GetMapping("/invoices")` |
| `BillingController.java:75` | `@PostMapping({"/checkout-session", "/checkout"})` |
| `BillingController.java:81` | `@PostMapping({"/customer-portal", "/portal"})` |
| `BillingController.java:87` | `@PostMapping("/reactivate")` |
| `BillingController.java:93` | `@PostMapping("/cancel")` |
| `BillingController.java:99` | `@PostMapping("/webhook")` |
| `ConsentController.java:18` | `@RequestMapping("/consents")` |
| `ConsentController.java:25` | `@GetMapping` |
| `ConsentController.java:31` | `@PostMapping` |
| `CsrfController.java:16` | `@RequestMapping({"/csrf", "/v1/csrf"})` |
| `CsrfController.java:19` | `@GetMapping` |
| `CvController.java:26` | `@RequestMapping("/cv")` |
| `CvController.java:34` | `@GetMapping` |
| `CvController.java:40` | `@PostMapping(value = "/upload", consumes = "multipart/form-data")` |
| `CvController.java:52` | `@GetMapping("/{id}/download")` |
| `CvController.java:67` | `@PatchMapping("/{id}/activate")` |
| `CvController.java:75` | `@DeleteMapping("/{id}")` |
| `ExperimentAdminController.java:23` | `@RequestMapping("/experiments/admin")` |
| `ExperimentAdminController.java:50` | `@GetMapping("/results")` |
| `ExperimentAdminController.java:87` | `@PatchMapping("/{id}/status")` |
| `ExperimentAdminController.java:102` | `@PostMapping` |
| `ExperimentController.java:22` | `@RequestMapping("/experiments")` |
| `ExperimentController.java:31` | `@GetMapping("/variants")` |
| `ExperimentController.java:38` | `@GetMapping("/variant/{key}")` |
| `HealthCheckController.java:26` | `@RequestMapping("/health")` |
| `HealthCheckController.java:37` | `@GetMapping("/status")` |
| `HealthController.java:17` | `@GetMapping("/health")` |
| `InterviewController.java:24` | `@RequestMapping("/interviews")` |
| `InterviewController.java:54` | `@PostMapping("/generate-kit/{userJobId}")` |
| `InterviewController.java:71` | `@GetMapping("/kit/{userJobId}")` |
| `InterviewController.java:78` | `@PostMapping("/mock/start/{userJobId}")` |
| `InterviewController.java:91` | `@PostMapping("/mock/reply/{sessionId}")` |
| `InterviewController.java:103` | `@GetMapping("/history/{userJobId}")` |
| `InterviewController.java:110` | `@GetMapping("/history")` |
| `InterviewController.java:116` | `@GetMapping("/tracks")` |
| `InterviewController.java:122` | `@GetMapping("/tracks/{userJobId}")` |
| `InterviewController.java:128` | `@PatchMapping("/tracks/{userJobId}/stage")` |
| `JobEvaluationProgressController.java:23` | `@RequestMapping("/api/jobs")` |
| `JobEvaluationProgressController.java:39` | `@GetMapping(value = "/evaluation-progress", produces = MediaType.TEXT_EVENT_STREAM_VALUE)` |
| `JobsController.java:58` | `@RequestMapping("/jobs")` |
| `JobsController.java:108` | `@GetMapping` |
| `JobsController.java:164` | `@GetMapping("/{userJobId}")` |
| `JobsController.java:233` | `@DeleteMapping("/pipeline")` |
| `JobsController.java:243` | `@DeleteMapping("/{userJobId}")` |
| `JobsController.java:254` | `@PostMapping("/refresh-skills")` |
| `JobsController.java:265` | `@PostMapping("/{userJobId}/description")` |
| `JobsController.java:278` | `@PostMapping("/fetch")` |
| `JobsController.java:298` | `@PostMapping("/fetch-irishjobs")` |
| `JobsController.java:307` | `@PostMapping("/fetch-live")` |
| `JobsController.java:345` | `@PostMapping("/fetch-adzuna-live")` |
| `JobsController.java:352` | `@PostMapping("/fetch-indeed-live")` |
| `JobsController.java:358` | `@GetMapping("/limits")` |
| `JobsController.java:366` | `@GetMapping("/stats")` |
| `JobsController.java:372` | `@GetMapping("/recommended")` |
| `JobsController.java:378` | `@GetMapping("/search")` |
| `JwksController.java:23` | `@GetMapping("/.well-known/jwks.json")` |
| `KanbanController.java:23` | `@RequestMapping("/kanban")` |
| `KanbanController.java:39` | `@PatchMapping("/{userJobId}")` |
| `KanbanController.java:45` | `@PostMapping(value = "/{userJobId}/cv", consumes = "multipart/form-data")` |
| `KanbanController.java:61` | `@GetMapping("/columns")` |
| `MockInterviewController.java:31` | `@RequestMapping({"/api/v1/mock-interview", "/mock-interview"})` |
| `MockInterviewController.java:41` | `@PostMapping("/interview-kit")` |
| `MockInterviewController.java:61` | `@PostMapping("/interview-kit/async")` |
| `MockInterviewController.java:81` | `@GetMapping("/interview-kit/result/{jobId}")` |
| `NetworkingController.java:24` | `@RequestMapping("/networking")` |
| `NetworkingController.java:38` | `@PostMapping("/contact")` |
| `NetworkingController.java:45` | `@GetMapping("/contacts")` |
| `NetworkingController.java:53` | `@GetMapping("/contact/{contactId}")` |
| `NetworkingController.java:60` | `@PatchMapping("/contact/{contactId}/stage")` |
| `NetworkingController.java:69` | `@DeleteMapping("/contact/{contactId}")` |
| `NetworkingController.java:77` | `@PostMapping("/contact/{contactId}/log-interaction")` |
| `NetworkingController.java:86` | `@GetMapping("/contact/{contactId}/interactions")` |
| `NetworkingController.java:93` | `@GetMapping("/contacts/overdue")` |
| `NetworkingController.java:100` | `@PostMapping("/contacts/import")` |
| `OnboardingController.java:25` | `@RequestMapping("/onboarding")` |
| `OnboardingController.java:44` | `@GetMapping("/checklist")` |
| `OnboardingController.java:54` | `@PostMapping("/delivery/start")` |
| `OnboardingController.java:62` | `@GetMapping("/delivery/status")` |
| `OnboardingController.java:69` | `@PostMapping("/event")` |
| `OutreachController.java:19` | `@RequestMapping("/outreach")` |
| `OutreachController.java:29` | `@GetMapping("/campaigns")` |
| `OutreachController.java:34` | `@GetMapping("/campaigns/{id}")` |
| `OutreachController.java:39` | `@PostMapping("/campaigns")` |
| `OutreachController.java:45` | `@PostMapping("/campaigns/{id}/launch")` |
| `OutreachController.java:55` | `@DeleteMapping("/campaigns/{id}")` |
| `OutreachController.java:64` | `@PostMapping("/campaigns/{id}/sequences")` |
| `OutreachController.java:70` | `@PostMapping("/campaigns/{id}/messages")` |
| `OutreachController.java:77` | `@PatchMapping("/messages/{messageId}")` |
| `OutreachController.java:83` | `@PatchMapping("/messages/{messageId}/unsubscribe")` |
| `OutreachController.java:88` | `@GetMapping("/campaigns/{id}/send-time")` |
| `PermitAnalyticsController.java:32` | `@RequestMapping("/analytics/permits")` |
| `PermitAnalyticsController.java:42` | `@GetMapping("/summary")` |
| `PermitAnalyticsController.java:48` | `@GetMapping("/companies")` |
| `PermitAnalyticsController.java:63` | `@GetMapping("/companies/{normalisedName}/profile")` |
| `PermitAnalyticsController.java:69` | `@GetMapping("/companies/{normalisedName}/history")` |
| `PermitAnalyticsController.java:75` | `@GetMapping("/sectors")` |
| `PermitAnalyticsController.java:81` | `@GetMapping("/sectors/trend")` |
| `PermitAnalyticsController.java:96` | `@GetMapping("/counties")` |
| `PermitAnalyticsController.java:102` | `@GetMapping("/market/trend")` |
| `PermitAnalyticsController.java:110` | `@GetMapping("/reliability/top")` |
| `PermitAnalyticsController.java:121` | `@GetMapping("/domain/{domainKey}")` |
| `PermitAnalyticsController.java:130` | `@GetMapping("/watchlist")` |
| `PermitAnalyticsController.java:137` | `@PostMapping("/watchlist/{normalisedName}")` |
| `PermitAnalyticsController.java:146` | `@DeleteMapping("/watchlist/{normalisedName}")` |
| `PlannerController.java:21` | `@RequestMapping("/planner")` |
| `PlannerController.java:29` | `@GetMapping("/upcoming")` |
| `PlannerController.java:58` | `@GetMapping("/jobs/{userJobId}/tasks")` |
| `PlannerController.java:67` | `@PostMapping("/jobs/{userJobId}/tasks/generate")` |
| `PlannerController.java:76` | `@PatchMapping("/tasks/{taskId}/complete")` |
| `PlannerController.java:90` | `@GetMapping("/jobs/{userJobId}/deadlines")` |
| `PlannerController.java:99` | `@PostMapping("/jobs/{userJobId}/deadlines")` |
| `ProfileController.java:22` | `@RequestMapping("/profile")` |
| `ProfileController.java:45` | `@GetMapping` |
| `ProfileController.java:51` | `@PutMapping` |
| `ProfileController.java:59` | `@PostMapping(value = "/cv", consumes = "multipart/form-data")` |
| `ProfileController.java:74` | `@GetMapping("/cv/download")` |
| `ProfileController.java:83` | `@GetMapping(value = "/cv/download/{cvId}/content", produces = org.springframework.http.MediaType.APPLICATION_OCTET_STREAM_VALUE)` |
| `ProfileController.java:99` | `@GetMapping("/stats")` |
| `ProfileController.java:104` | `@PostMapping("/portfolio")` |
| `ProfileController.java:112` | `@PutMapping("/portfolio/{itemId}")` |
| `ProfileController.java:121` | `@DeleteMapping("/portfolio/{itemId}")` |
| `ProfileController.java:129` | `@GetMapping("/editor")` |
| `ProfileController.java:135` | `@PutMapping("/editor")` |
| `ProfileController.java:143` | `@PostMapping(value = "/editor/import", consumes = "multipart/form-data")` |
| `ProfileController.java:154` | `@PostMapping("/editor/import/{jobId}/apply")` |
| `ProfileController.java:165` | `@DeleteMapping("/editor/import/{jobId}")` |
| `ProfileController.java:172` | `@PostMapping(value = "/import/linkedin", consumes = "multipart/form-data")` |
| `ProgressController.java:20` | `@RequestMapping("/progress")` |
| `ProgressController.java:28` | `@GetMapping("/weekly-summary")` |
| `ProgressController.java:35` | `@GetMapping("/streaks")` |
| `ProgressController.java:42` | `@PostMapping("/activity")` |
| `ProgressController.java:49` | `@GetMapping("/history")` |
| `ProgressController.java:57` | `@GetMapping("/full")` |
| `PublicStatsController.java:23` | `@RequestMapping("/public")` |
| `PublicStatsController.java:36` | `@GetMapping("/stats")` |
| `ReferralController.java:22` | `@RequestMapping("/referrals")` |
| `ReferralController.java:39` | `@PostMapping` |
| `ReferralController.java:45` | `@GetMapping("/my")` |
| `ReferralController.java:58` | `@GetMapping("/validate/{token}")` |
| `ResumeVersionController.java:25` | `@RequestMapping("/resume-versions")` |
| `ResumeVersionController.java:37` | `@GetMapping` |
| `ResumeVersionController.java:42` | `@GetMapping("/{id}")` |
| `ResumeVersionController.java:47` | `@PostMapping` |
| `ResumeVersionController.java:54` | `@PostMapping(value = "/{id}/upload", consumes = "multipart/form-data")` |
| `ResumeVersionController.java:65` | `@GetMapping("/{id}/download")` |
| `ResumeVersionController.java:71` | `@DeleteMapping("/{id}/file")` |
| `ResumeVersionController.java:77` | `@PutMapping("/{id}")` |
| `ResumeVersionController.java:83` | `@PostMapping("/{id}/outcome")` |
| `ResumeVersionController.java:89` | `@GetMapping("/compare/{leftId}/{rightId}")` |
| `ResumeVersionController.java:94` | `@GetMapping("/recommend")` |
| `ResumeVersionController.java:99` | `@DeleteMapping("/{id}")` |
| `SecurityController.java:14` | `@RequestMapping("/account")` |
| `SecurityController.java:23` | `@GetMapping("/sessions")` |
| `SecurityController.java:30` | `@DeleteMapping("/sessions/{sessionId}")` |
| `SecurityController.java:39` | `@PostMapping("/sessions/revoke-others")` |
| `SecurityController.java:48` | `@GetMapping("/security/activity")` |
| `SkillsController.java:42` | `@RequestMapping("/skills")` |
| `SkillsController.java:80` | `@PostMapping("/start")` |
| `SkillsController.java:107` | `@PostMapping("/apply/answer")` |
| `SkillsController.java:118` | `@PostMapping("/outreach/draft")` |
| `SkillsController.java:129` | `@PostMapping("/conversation/reply")` |
| `SkillsController.java:151` | `@PostMapping("/run-all/{userJobId}")` |
| `SkillsController.java:167` | `@PostMapping("/run-all-async/{userJobId}")` |
| `SkillsController.java:182` | `@GetMapping("/run-all/{batchId}/status")` |
| `SkillsController.java:199` | `@GetMapping("/last-run/{userJobId}/{skillName}")` |
| `SkillsController.java:214` | `@GetMapping("/completed/{userJobId}")` |
| `SkillsController.java:224` | `@GetMapping("/run-history/{userJobId}/{skillName}")` |
| `SkillsController.java:244` | `@PostMapping(value = "/pdf/evaluation-report", produces = MediaType.APPLICATION_PDF_VALUE)` |
| `SkillsController.java:255` | `@GetMapping("/pdf/{userJobId}/{skillName}")` |
| `SkillsController.java:272` | `@GetMapping("/pdf/{userJobId}/all")` |
| `SkillsController.java:287` | `@GetMapping("/pdf/{userJobId}/resume")` |
| `SkillsController.java:302` | `@GetMapping("/resume/{userJobId}/preview")` |
| `SkillsController.java:315` | `@GetMapping(value = "/docx/{userJobId}/resume", produces =` |
| `SourceHealthController.java:35` | `@RequestMapping("/health/sources")` |
| `SourceHealthController.java:45` | `@GetMapping` |
| `SourceHealthController.java:54` | `@GetMapping("/{sourceName}")` |
| `UsageController.java:16` | `@RequestMapping("/usage")` |
| `UsageController.java:28` | `@GetMapping("/limits")` |
| `UsageController.java:36` | `@GetMapping("/tokens")` |
| `UserConsentController.java:17` | `@RequestMapping("/user/consent")` |
| `UserConsentController.java:24` | `@DeleteMapping("/ai")` |
| `WatchlistController.java:20` | `@RequestMapping("/watchlists")` |
| `WatchlistController.java:30` | `@GetMapping` |
| `WatchlistController.java:35` | `@PostMapping` |
| `WatchlistController.java:41` | `@GetMapping("/{id}")` |
| `WatchlistController.java:46` | `@PutMapping("/{id}")` |
| `WatchlistController.java:52` | `@DeleteMapping("/{id}")` |
| `WatchlistController.java:58` | `@PostMapping("/{id}/toggle")` |
| `WatchlistController.java:63` | `@GetMapping("/{id}/runs")` |
| `WatchlistController.java:68` | `@GetMapping("/suggestions")` |
| `WorkspaceController.java:21` | `@RequestMapping("/workspaces")` |
| `WorkspaceController.java:29` | `@PostMapping` |
| `WorkspaceController.java:38` | `@GetMapping` |
| `WorkspaceController.java:45` | `@GetMapping("/{id}")` |
| `WorkspaceController.java:53` | `@PostMapping("/{id}/invite")` |
| `WorkspaceController.java:67` | `@PostMapping("/invite/accept")` |
| `WorkspaceController.java:75` | `@PostMapping("/{id}/notes")` |
| `WorkspaceController.java:85` | `@GetMapping("/{id}/notes")` |
## Entity source files

<!-- generated entity inventory -->

- `AiTokenUsage.java`
- `AnalyticsEvent.java`
- `AnswerBank.java`
- `ApplicationCv.java`
- `ApplicationRun.java`
- `ApplicationRunStep.java`
- `ApplicationTask.java`
- `AuditLog.java`
- `BatchSkillRun.java`
- `CareerMemory.java`
- `CompanyReliabilityScore.java`
- `CompanyYearHistory.java`
- `ContactInteraction.java`
- `DailyActivity.java`
- `DailyFetchLog.java`
- `DeadLetterQueue.java`
- `DeadlineEvent.java`
- `EmailVerification.java`
- `Experiment.java`
- `ExperimentAssignment.java`
- `FeatureAdoptionEvent.java`
- `FeatureFlag.java`
- `IdempotencyKey.java`
- `InterviewQuestionBank.java`
- `InterviewSession.java`
- `InterviewTrack.java`
- `Job.java`
- `JobWatchlist.java`
- `NetworkContact.java`
- `OnboardingEvent.java`
- `Organization.java`
- `OrgInvitation.java`
- `OrgMember.java`
- `OrgTeam.java`
- `OutreachCampaign.java`
- `OutreachMessage.java`
- `OutreachSequence.java`
- `PasswordReset.java`
- `PermitCompany.java`
- `PermitCounty.java`
- `PermitSector.java`
- `PermitSnapshot.java`
- `RecommendationFeedback.java`
- `Referral.java`
- `ReferralOutbox.java`
- `RefreshToken.java`
- `ResumeVersion.java`
- `RevokedJwtJti.java`
- `SeenJob.java`
- `SharedNote.java`
- `SharedWorkspace.java`
- `SignupIntent.java`
- `SkillConversation.java`
- `SkillRun.java`
- `SsoProvider.java`
- `Subscription.java`
- `User.java`
- `UserConsent.java`
- `UserCv.java`
- `UserDomainMapping.java`
- `UserJob.java`
- `UserKey.java`
- `UserPermitWatchlist.java`
- `UserProfile.java`
- `UserSession.java`
- `UserStreak.java`
- `WatchlistRun.java`
- `WeeklyProgressSnapshot.java`
- `WorkspaceMember.java`
## Scheduler source files

<!-- generated scheduler inventory -->

| Source | Schedule annotation |
|---|---|
| `CompanyCareerScanScheduler.java:28` | `@Scheduled(cron = "${company.careers.scan-cron:0 0 */6 * * *}", zone = "Europe/Dublin")` |
| `InterviewReminderScheduler.java:25` | `@Scheduled(cron = "0 0 * * * *", zone = "Europe/Dublin") // every hour` |
| `PermitIngestionScheduler.java:55` | `@Scheduled(cron = "0 0 3 * * *", zone = "Europe/Dublin")` |
| `PermitIngestionScheduler.java:65` | `@Scheduled(cron = "0 0 2 1 1 *", zone = "Europe/Dublin")` |
| `PlannerReminderScheduler.java:37` | `@Scheduled(cron = "0 0 */6 * * *", zone = "Europe/Dublin")` |
| `PlannerReminderScheduler.java:78` | `@Scheduled(cron = "0 0 8 * * *", zone = "Europe/Dublin") // Every day at 08:00` |
| `WeeklyProgressScheduler.java:39` | `@Scheduled(cron = "0 0 8 * * MON", zone = "Europe/Dublin")` |


## DTO source inventory

- `AdminDtos.java`
- `AdminSaasDtos.java`
- `AnalyticsDtos.java`
- `ApplicationPlannerDtos.java`
- `ApplyQuestionRequest.java`
- `ApplyQuestionResponse.java`
- `AuthDtos.java`
- `AutoApplyDtos.java`
- `BatchRunStatusResponse.java`
- `BillingDtos.java`
- `CareerMemoryDtos.java`
- `ConsentDtos.java`
- `ConversationReplyRequest.java`
- `ExperimentDTO.java`
- `GdprExportDtos.java`
- `InterviewDTO.java`
- `JobCardProjection.java`
- `JobDtos.java`
- `JobEvaluationPdfRequest.java`
- `JobStatsDto.java`
- `LlmJsonResult.java`
- `LlmTextResult.java`
- `LlmTokenUsage.java`
- `MockInterviewDtos.java`
- `NetworkingDtos.java`
- `OnboardingDeliveryDtos.java`
- `OrganizationDtos.java`
- `OutreachDtos.java`
- `PagedResponse.java`
- `PermitAnalyticsDtos.java`
- `PlanLimitErrorResponse.java`
- `PlannerDTO.java`
- `ProfileDtos.java`
- `ProfileEditorDtos.java`
- `ProgressDTO.java`
- `ResumeVersionDtos.java`
- `RunAllSkillsResponse.java`
- `SearchParams.java`
- `SecurityDtos.java`
- `SkillExecutionContext.java`
- `SkillRunHistoryItem.java`
- `SkillRunResponse.java`
- `SkillStartRequest.java`
- `TailorResumePreviewResponse.java`
- `UsageDtos.java`
- `UserCvDTO.java`
- `UserJobStatsDto.java`
- `WatchlistDtos.java`
- `WorkspaceDTO.java`

## Repository source inventory

- `AiTokenUsageRepository.java`
- `AnalyticsEventRepository.java`
- `AnswerBankRepository.java`
- `ApplicationCvRepository.java`
- `ApplicationRunRepository.java`
- `ApplicationRunStepRepository.java`
- `ApplicationTaskRepository.java`
- `AuditLogRepository.java`
- `BatchSkillRunRepository.java`
- `CareerMemoryRepository.java`
- `CompanyReliabilityScoreRepository.java`
- `CompanyYearHistoryRepository.java`
- `ContactInteractionRepository.java`
- `DailyActivityRepository.java`
- `DailyFetchLogRepository.java`
- `DeadLetterQueueRepository.java`
- `DeadlineEventRepository.java`
- `EmailVerificationRepository.java`
- `ExperimentAssignmentRepository.java`
- `ExperimentRepository.java`
- `FeatureAdoptionEventRepository.java`
- `FeatureFlagRepository.java`
- `IdempotencyRepository.java`
- `InterviewQuestionBankRepository.java`
- `InterviewSessionRepository.java`
- `InterviewTrackRepository.java`
- `JobCardProjection.java`
- `JobRepository.java`
- `JobWatchlistRepository.java`
- `NetworkContactRepository.java`
- `OnboardingEventRepository.java`
- `OrgInvitationRepository.java`
- `OrgMemberRepository.java`
- `OrgRepository.java`
- `OrgTeamRepository.java`
- `OutreachCampaignRepository.java`
- `OutreachMessageRepository.java`
- `OutreachSequenceRepository.java`
- `PasswordResetRepository.java`
- `PermitCompanyRepository.java`
- `PermitCountyRepository.java`
- `PermitSectorRepository.java`
- `PermitSnapshotRepository.java`
- `RecommendationFeedbackRepository.java`
- `ReferralOutboxRepository.java`
- `ReferralRepository.java`
- `RefreshTokenRepository.java`
- `ResumeVersionRepository.java`
- `RevokedJwtJtiRepository.java`
- `SeenJobRepository.java`
- `SharedNoteRepository.java`
- `SharedWorkspaceRepository.java`
- `SignupIntentRepository.java`
- `SkillConversationRepository.java`
- `SkillRunRepository.java`
- `SsoProviderRepository.java`
- `SubscriptionRepository.java`
- `UserConsentRepository.java`
- `UserCvRepository.java`
- `UserDomainMappingRepository.java`
- `UserJobRepository.java`
- `UserKeyRepository.java`
- `UserPermitWatchlistRepository.java`
- `UserProfileRepository.java`
- `UserRepository.java`
- `UserSessionRepository.java`
- `UserStreakRepository.java`
- `WatchlistRunRepository.java`
- `WeeklyProgressSnapshotRepository.java`
- `WorkspaceMemberRepository.java`

## Migration file inventory

- `R__seed_irish_companies.sql`
- `U71__rollback_full_text_search.sql`
- `U72__rollback_comments_and_security.sql`
- `U73__rollback_seen_jobs_and_jsonb_constraints.sql`
- `U74__rollback_password_resets_active_index.sql`
- `U75__rollback_analytics_events_and_email_lower.sql`
- `U78__rollback_google_oauth_users.sql`
- `V1__base_schema.sql`
- `V10__referrals.sql`
- `V100__additional_performance_indexes.sql`
- `V100__permit_analytics_full.sql`
- `V101__application_cvs.sql`
- `V102__application_tasks_column_alignment.sql`
- `V103__jpa_schema_gaps.sql`
- `V144__drop_notifications.sql`
- `V105__user_profile_job_domain.sql`
- `V106__refresh_tokens.sql`
- `V107__resume_versions_file_columns.sql`
- `V108__skill_runs_entity_columns.sql`
- `V109__user_jobs_is_favorite.sql`
- `V11__profile_enhancements.sql`
- `V110__postgres_dev_user_seed.sql`
- `V111__backfill_onboarded_null.sql`
- `V112__add_work_types_to_user_profiles.sql`
- `V113__user_consents.sql`
- `V114__gdpr_ai_processing_consent.sql`
- `V115__widen_encrypted_pii_columns.sql`
- `V116__user_keys.sql`
- `V117__email_verifications.sql`
- `V118__e2e_test_user_seed.sql`
- `V119__profile_social_urls.sql`
- `V12__audit_logs.sql`
- `V120__signup_intents.sql`
- `V121__revoked_jwt_jti.sql`
- `V122__refresh_token_family.sql`
- `V123__refresh_token_remember_binding.sql`
- `V124__add_subscriptions.sql`
- `V125__refresh_token_ip.sql`
- `V126__user_two_factor.sql`
- `V127__drop_legacy_stripe_tables.sql`
- `V128__subscription_billing_integrity.sql`
- `V129__user_primary_billing_org.sql`
- `V13__refresh_tokens.sql`
- `V130__user_profiles_plan_tier.sql`
- `V131__subscription_cancel_at_period_end.sql`
- `V132__backfill_missing_user_consent_rows.sql`
- `V133__remove_trial_period.sql`
- `V134__skill_runs_eval_cache_constraint.sql`
- `V135__subscription_period_start.sql`
- `V136__skill_run_total_tokens.sql`
- `V137__drop_google_oauth.sql`
- `V138__profile_certifications.sql`
- `V139__dossier_profile_fields.sql`
- `V14__expired_refresh_cleanup.sql`
- `V140__drop_user_two_factor.sql`
- `V141__profile_dossier_arrays.sql`
- `V15__admin_tables.sql`
- `V16__interview_tracks.sql`
- `V17__interview_sessions.sql`
- `V18__interview_question_bank.sql`
- `V19__application_tasks.sql`
- `V2__skill_runs.sql`
- `V20__deadline_events.sql`
- `V21__jobs_salary_columns.sql`
- `V22__networking.sql`
- `V23__collaboration_workspace.sql`
- `V24__weekly_progress.sql`
- `V25__experiments.sql`
- `V26__phase4_batch1.sql`
- `V27__phase4_batch1_seeds.sql`
- `V28__phase4_batch2.sql`
- `V29__phase4_batch2_seeds.sql`
- `V3__cv_documents.sql`
- `V30__phase4_batch2_outreach.sql`
- `V31__phase4_batch2_outreach_seeds.sql`
- `V32__phase4_gaps.sql`
- `V33__phase6_orgs.sql`
- `V34__phase6_reliability_security.sql`
- `V35__phase6_seeds.sql`
- `V36__add_org_id_to_workspaces.sql`
- `V37__daily_activity_idempotency.sql`
- `V38__user_username_column_and_role_seed.sql`
- `V39__brute_force_protection.sql`
- `V4__user_profiles.sql`
- `V40__password_resets_and_otp_hardening.sql`
- `V41__referral_outbox.sql`
- `V42__shedlock_table.sql`
- `V43__ai_processing_consent.sql`
- `V44__task_reminder_indexes.sql`
- `V45__add_user_profile_fields.sql`
- `V46__job_indices.sql`
- `V47__notification_type_check.sql`
- `V48__notification_entity_id_uuid.sql`
- `V49__password_resets_user_id.sql`
- `V5__skill_conversations.sql`
- `V50__user_cv_active_partial_index.sql`
- `V51__user_jobs_matched_skills_gin_index.sql`
- `V52__user_jobs_expanded_fields.sql`
- `V52_1__add_deleted_at_to_notifications.sql`
- `V53__jobs_expanded_fields.sql`
- `V53_1__add_index_to_skill_conversations.sql`
- `V54__users_security_and_updated_at_triggers.sql`
- `V54_1__add_gin_index_to_analytics_events.sql`
- `V55__database_type_alignments_and_audit_logs.sql`
- `V55_1__add_vector_json_to_user_cvs.sql`
- `V56__database_numeric_precisions.sql`
- `V56_1__add_reminder_sent_to_interview_tracks.sql`
- `V57__vector_extension_support.sql`
- `V58__cascade_delete_hardening.sql`
- `V59__users_lockout_and_verification_columns.sql`
- `V59_1__org_invitation_token_hash.sql`
- `V6__skill_run_enhancements.sql`
- `V60__gin_indexes_for_jsonb_and_arrays.sql`
- `V61__daily_activity_log_auto_purge.sql`
- `V62__standardize_varchar_to_text.sql`
- `V63__composite_indices_for_large_tables.sql`
- `V64__database_hardening_and_constraints.sql`
- `V65__stripe_billing_schema.sql`
- `V66__password_history_schema.sql`
- `V67__soft_delete_support_for_jobs_and_watchlists.sql`
- `V68__currencies_reference_table.sql`
- `V69__add_salary_currency_to_user_profiles.sql`
- `V7__new_skills_constraint.sql`
- `V70__enable_pg_stat_statements.sql`
- `V71__full_text_search_and_trigram_fuzzy_matching.sql`
- `V72__schema_comments_and_security_hardening.sql`
- `V73__seen_jobs_index_and_jsonb_size_constraints.sql`
- `V74__password_resets_active_index.sql`
- `V75__analytics_events_check_and_users_email_lower.sql`
- `V76__onboarding_profile_fields.sql`
- `V77__profile_availability.sql`
- `V78__google_oauth_users.sql`
- `V79__onboarding_delivery_cv_markdown.sql`
- `V8__analytics_events.sql`
- `V80__backfill_ai_consent_for_onboarded_users.sql`
- `V81__ai_consent_default_true.sql`
- `V82__user_cvs_table_alignment.sql`
- `V83__batch4_hot_path_indexes.sql`
- `V9__interview_command_center.sql`
- `V9_1__notifications.sql`
- `V99__batch4_indexes.sql`

# Security report — Session 4 / Phase 6


## Session 6 targeted follow-up

The identified job-description fetch now disables redirects after initial URL validation, but no redirect-to-loopback fixture or DNS-rebinding test ran. ZIP import now has expanded-byte, entry and row caps; no hostile ZIP fixture ran. Authenticated isolated API calls verified retired Auto-Apply/workspace paths return 404 and invalid pipeline stage input returns 400; the mixed-stage clear preserved history. A credential-pattern source scan found no matches in its scanned paths, and offline npm audit found no cached advisories; neither replaces a current online or dedicated security scan. Cross-account, admin, storage, webhook and AI/tool boundaries remain untested dynamically. No HTTP 429 was observed.

## Scope and evidence standard

Read-only source review of the current working tree, plus Session 3 signed-out Chrome/API checks. No production target, external service, customer account, exploit payload or active network scan was used. The working tree changed concurrently during the audit, so source observations are tied to file paths/lines and need recheck before remediation. A confirmed runtime control is distinguished from a source-level risk. Registration failure AUD-010 prevented authenticated cross-account testing. No HTTP 429 was observed.

## Threat model

| Element | Boundary and attacker capability | Primary controls / residual risk |
|---|---|---|
| Assets | Account credentials, session/refresh tokens, CVs, profile and application history, tailored documents, AI prompts/outputs, billing data, job listings | User ownership, encryption and retention matter; cross-user access and data loss have high impact |
| Browser → API | Anonymous visitor can send arbitrary methods/JSON/uploads; signed-in user can alter IDs and fields | Stateless JWT filter, public-path allowlist, CSRF cookie/header, rate limits, validation; signed-out protected GETs returned 401 |
| API → database/storage | Authenticated user IDs and object IDs drive reads/writes to PostgreSQL/H2 and Supabase | Reviewed CV, job, Kanban and skill paths generally scope by current user ID; full IDOR proof blocked without two accounts |
| Job feeds/web → server | Upstream listing can supply title, description and URL; job text may be malicious | Initial URL validation exists, but redirect path is unvalidated in description enrichment (AUD-012) |
| Browser upload → parser | User can submit PDF/DOCX/ZIP and crafted metadata | Multipart cap, MIME/magic checks on CV, optional virus scan. ZIP expansion has no explicit budget (AUD-013) |
| Server → AI/tool APIs | CV, profile, job text and web snippets cross to external AI/search providers | Consent check, scoped tool data and tool allowlists; untrusted text shares prompt context, so output integrity and prompt injection remain unverified without AI sandbox tests |
| Billing/email/infrastructure | Webhooks, outbound mail and storage use secrets; attacker may forge requests or trigger repeated sends | Webhook signature and OTP/rate paths exist in source; production config, secret rotation and vendor permissions were not inspected |
| Admin boundary | Ordinary account might request administrative endpoints | Method annotations `hasRole('ADMIN')` on reviewed admin controllers; no authenticated role test due AUD-010 |

Attacker models considered: unauthenticated internet client; malicious authenticated job seeker; malicious upstream job feed/page; forged AI tool output; compromised third-party API response. A local developer with filesystem access is outside the web attacker model.

## Control review

| Area | Evidence and result | Remaining validation |
|---|---|---|
| Authentication/session | `SecurityConfig` defaults to authenticated requests. `JwtSessionFilter` validates signed JWT issuer/audience/revoked JTI and takes principal from token/cookie, not caller user ID. `AuthCookies` sets HttpOnly session/refresh cookies, Secure in prod/staging. | Cross-account and expired/revoked-token browser tests blocked by AUD-010; user deletion/token lifecycle needs targeted test. |
| Authorization/IDOR/privilege | Reviewed jobs, Kanban, CV and skill tool handlers use `AuthUtil.currentUserId()` or `findByIdAndUserId`. Admin controllers use `hasRole('ADMIN')`. Signed-out GET `/jobs`, `/jobs/recommended`, `/kanban/columns`, `/profile`, `/workspaces`, `/auto-apply/history` all returned 401. | Two-account BOLA and admin privilege tests not run. Workspace/Auto-Apply should be retired under AUD-005/006. |
| Recovery and brute force | OTP has attempt limits and rate limiting in source. Signup intent and verification are separate. | No real reset or lockout test; account registration fails in isolated H2. |
| Injection/deserialization | Reviewed repository queries use bound parameters; no confirmed SQL/command injection. JSON deserialization uses typed DTOs. `PermitIngestionService` uses `ProcessBuilder`; command inputs need a dedicated bounded review before claiming safe. | Broader sinks and parser fuzzing not exhausted. |
| XSS/open redirect/path traversal | React text rendering avoids direct HTML in reviewed pages; `SkillToolDispatcher` sanitizes AI resume HTML; file paths use sanitized names and user prefix. No confirmed XSS or open redirect from inspected paths. | Dynamic stored content and download rendering need two-account/browser verification. |
| CSRF/CORS | `CsrfCookieFilter` requires matching `X-CSRF-Token` for mutations; audit API call without token received 403. `CorsConfig` uses configured origins with credentials and no wildcard. | Production origin list and cookie SameSite need deployment check. Billing webhook is CSRF-exempt and depends on signature validation. |
| SSRF | `SafeUrlFetcher` blocks obvious local/private initial URLs. `SkillToolDispatcher.web_fetch` disables redirects and checks private/reserved IP ranges. `JobDescriptionEnrichmentService` validates initial URL then follows redirects (AUD-012). | Isolated redirect and DNS-rebinding tests. |
| Uploads | Onboarding CV checks size/extension/magic and accepted one synthetic PDF. `VirusScannerService` can be disabled by config. LinkedIn ZIP loops over decompressed entries/rows without budget (AUD-013). | Corrupt DOCX/PDF, ZIP expansion and antivirus deployment checks. |
| Headers, errors and logs | `SecurityConfig` configures CSP/HSTS/frame/referrer/permissions headers; `SecureHeadersFilter` adds nosniff and no-store on selected paths. API error from failed signup included a correlation ID and generic client message. Request log records method/path/status, not body. | Verify actual production headers, cache paths and log redaction. `RequestLoggingFilter` reads a client `X-User-Id` into MDC before JWT filtering; confirm it cannot influence security or downstream attribution. |
| Rate limits and data leakage | Public and authenticated rate-limit filters exist. No 429 occurred in the audit. Session 3 synthetic OTP appeared in dev server logs by design; no production log or secret was inspected. | Rate abuse and prod redaction tests. Never retry after 429 during this contract. |
| AI/tool boundary | Active Nvidia skill allowlist excludes `update_application_status`; tool dispatcher enforces user-job ownership and validates status if called. Job/CV/web text enters model context and can contain instructions. | Prompt-injection tests should assert no unauthorized mutation or fabricated job application. Legacy Claude tool definitions need review if ever activated. |
| Dependencies/supply chain/infrastructure | Lockfiles present. Semgrep, CodeQL, Gitleaks and Trivy executables were not available from PATH. No dependency vulnerability or container claim made. | Run approved current advisory/dependency checks and deployment/IaC review when environment permits; scanner-only signals remain probable. |

## Findings and disposition

- AUD-012: probable SSRF via redirected job description URL; high priority for isolated validation.
- AUD-013: probable ZIP expansion denial of service; medium priority for bounded parser test.
- AUD-004/005/006/007/008/009: existing business/data integrity and scope findings remain relevant to security or trust but were not reclassified without runtime proof.
- No authentication bypass, IDOR, privilege escalation, SQL injection, XSS, CSRF bypass, secret exposure or AI-driven unauthorized write was confirmed in this session. This statement describes reviewed coverage, not a clean bill for the entire application.

## Next validation gate

In Phase 8/9, first restore isolated synthetic registration (AUD-010) without changing an existing database, then use two fictional accounts for owner/non-owner requests and a local HTTP redirect fixture for AUD-012. Keep outbound vendor calls disabled. Add parser expansion limits and test only a small bounded compressed fixture for AUD-013. Recheck current source before edits because another actor has modified backend and frontend files during the audit.

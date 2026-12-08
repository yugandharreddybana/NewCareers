# Verification results — Session 6, 2026-12-07

All local account and pipeline data in this phase was fictional and stored under `.audit-runtime-20261207/careerops9`. Audit services used ports 18100 and 15173/15174 and were stopped afterward. No production account, application submission, shared workspace invitation, or external AI/job-source action was used. No HTTP 429 or quota exhaustion was observed.

## Build and test gates

| Gate | Command / artifact | Result | Limit |
|---|---|---|---|
| Formatting / whitespace | `git diff --check` | Pass; line-ending warnings only | No formatter script configured |
| Lint | `frontend/package.json` and tool availability review | No lint script or installed lint executable identified | Not a lint pass |
| Type check and frontend build | `npm run build` with process-only `VITE_RECAPTCHA_SITE_KEY=synthetic-audit-site-key` | Pass; TypeScript and Vite build, 3,739 modules, PWA precache 112 entries | Real deployment key/configuration not verified; >350 kB chunk warning |
| Frontend unit/component | `npm test -- --run`; `session6-vitest-final.log` | **356 passed / 356**, 96/96 files | Includes concurrent user edits and audit fixes; no production API substitute |
| Backend main compilation | `./mvnw.cmd compile -q`; `session6-java-compile.log` | Pass | Java tests not included |
| Backend unit/integration | `./mvnw.cmd '-Dmaven.test.skip=false' '-DskipTests=false' test -q`; `session6-maven-test.log` | **Blocked at test compilation; zero Java tests ran** | Obsolete AI provider, delivery and tailoring tests call removed/changed APIs. `mvn test` without both overrides skips tests by the default profile. |
| Browser/E2E | Chrome Playwright audit scripts against isolated Spring/Vite | Synthetic signup, login API, paused watchlist, retired endpoint and pipeline paths observed | No full authenticated onboarding, matching, tailored CV or cross-account E2E |
| Migration/database | Fresh H2 with normal `h2-init.sql`, entity identifier quoting, fictional mixed-stage rows | Signup 200, login 200; direct H2 query proves only Discovered soft-deleted | H2 startup still logs failed `section_order text[]` alteration; PostgreSQL migrations not executed |
| Security checks | Session 4 source review plus Session 6 authenticated 401/404 behavior, stage rejection, SSRF redirect setting, ZIP bounds source review | Targeted checks completed | No live SSRF redirect fixture, ZIP bomb fixture, DAST, admin or cross-account matrix |
| Dependency scan | `npm audit --offline --json`; `session6-npm-audit.json` | 0 advisories in local cache, 818 dependencies reported | Offline cache cannot establish current advisory status; Java dependency scan not run |
| Secret scan | Credential-shaped `rg --pcre2` against `backend/src`, `frontend/src`, audit text excluding logs/maps/JSON | No matches | Pattern scan only; Gitleaks/Trivy/Semgrep/CodeQL unavailable on PATH |
| Accessibility | `node docs/audit/a11y-public-probe.mjs`; `a11y-public-results.json` | 0 axe violations on login, signup, reset and billing; 200% login zoom no horizontal overflow | Three pages retain incomplete contrast nodes; no authenticated page or screen-reader claim |
| Performance | Production bundle report plus local Chrome timings from Session 3 | Build completed in 18.10 s; largest emitted JS chunks still 467 kB and 406 kB before gzip | No production load, throttled waterfall, server latency or database-scale benchmark |

## Isolated HTTP and database evidence

- With the normal H2 schema and `UserProfile.references` quoted in the entity mapping, `api-synthetic-account-session6-results.json` records OTP send 202, OTP verification 200, signup 200, browser login 200 and refresh 200. The earlier audit-only unquoted-schema experiment is preserved separately; it was diagnostic, not the final fix.
- `api-session6-auth-results.json` records authenticated `/auth/me`, `/jobs`, `/watchlists` and `/kanban/columns` at 200; retired `/auto-apply/history` and `/workspaces` at 404. The first attempt returned 500 because a generic exception handler treated missing static resources as server errors; a 404 handler corrected this.
- `api-session6-watchlist-results.json` records creation 201 despite requested alerts: status `paused`, both alerts false and matched total zero; toggle stays paused; run history is empty. Stored historical random run records were not deleted.
- `api-session6-pipeline-results.json` records favorite update 200 with `Applied` stage intact, invalid `favorite` stage 400, and discovery clear 204. `/jobs/search` still returned Applied and Interview. `session6-pipeline-db-result.txt` confirms the Discovered row has `deleted_at` set, while Applied and Interview remain active; Applied stays favorited.
- The standard `/jobs` listing did not show the fictional roles because desired-title filtering excludes their deliberately generic titles. The database query and search endpoint were used for the history assertion; the empty list was not counted as evidence of deletion.
- Browser login created valid cookies but landed on signup for an incomplete-onboarding account, so no full protected UI workflow was claimed. The direct authenticated API checks did pass.

## Finding verification decisions

**FIXED_AND_VERIFIED within tested scope:** AUD-002 frontend baseline suite (all 356 tests pass); AUD-014 four public pages (zero reported axe violations, with incomplete nodes explicitly retained). AUD-010's registration symptom is verified fixed on fresh H2, but the separate startup DDL warning keeps database compatibility partially open.

**Implemented with isolated API/DB evidence but below the contract's full verification bar:** AUD-004, AUD-005, AUD-006, AUD-007 and AUD-008. Java related tests cannot run; authenticated browser coverage is partial. **Source fix only or limited dynamic evidence:** AUD-009, AUD-012 and AUD-013. **Open:** AUD-001 backend test compilation and AUD-011 onboarding refresh. AUD-003 remains a deployment configuration recommendation.

The audit kept unrelated concurrent edits intact. Audit-only H2 files and diagnostic logs remain for review; no audit service is running.

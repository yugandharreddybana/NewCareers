# Accessibility, performance and reliability — Session 4 / Phase 7


## Session 6 post-fix observations

Fresh Chrome/axe 4.11.4 recheck on login, signup, forgot-password and billing reported zero WCAG 2.0/2.1 A/AA violations across all four pages; three retain incomplete contrast checks. Login keyboard sample and 200% zoom had no horizontal overflow. No authenticated-page accessibility conclusion is supported. The final synthetic-key frontend build passed but still emitted 467 kB and 406 kB JS chunks before gzip. False-success job fetch and fake watchlist runs have source fixes; paused watchlist behavior was verified in isolated HTTP. Onboarding refresh loss and the H2 `section_order text[]` startup warning remain. See `11_VERIFICATION_RESULTS.md`.

## Accessibility

Audit-only Vite on `127.0.0.1:15174`; Chrome headless; `axe-core` 4.11.4 injected from installed local dependency. `docs/audit/a11y-public-probe.mjs` tested four public routes using WCAG 2.0/2.1 A/AA rules. Raw nodes and failure summaries are in `a11y-public-results.json`. This is an automated subset, not a WCAG conformance certificate. Authenticated pages were blocked by AUD-010.

| Page | Axe violations | Passed rules | Manual observation |
|---|---:|---:|---|
| `/login` | 2 rules: contrast (2 nodes), inline-link distinction (1) | 25 | Tab reached brand, email, reset link, password, show password, remember checkbox, submit and signup link; no keyboard trap in sampled sequence. At 200% zoom/640px viewport, no horizontal overflow. |
| `/signup` | 2 rules: contrast (2 nodes), inline-link distinction (1) | 26 | Mobile route had no horizontal overflow in Session 3. Form labels and consent controls rendered. |
| `/forgot-password` | 2 rules: contrast (2 nodes), inline-link distinction (1) | 25 | Heading and email input rendered. |
| `/billing` | Contrast (8 sampled nodes) | 24 | Screenshot visually confirms dark navigation text is hard to read on dark background. |

The repeated auth color is teal `#0d9488` against white: 3.74:1 for normal text, below 4.5:1. Inline links differ from surrounding text by 2.08:1 and lack a persistent underline. Pricing navigation includes text around 2.51:1 and a current-tab item around 1.07:1. These are consolidated as AUD-014. Axe also marked 0–2 rules per page **incomplete** for manual review; they are not counted as passes or failures.

Manual gaps: screen reader output, focus restoration after dialogs, error association after form submission, keyboard upload activation, contrast in all themes/states, 400% zoom, and authenticated pages. Session 3 showed a cookie banner occupying part of a mobile form until dismissed; its actual blocking behavior needs a focused mobile interaction check. Form success/error status announcements and modal focus need later tests.

## Performance

| Area | Evidence | Assessment / limit |
|---|---|---|
| Initial local navigation | Session 3 Chrome route probe measured roughly 1.2 s for most routes, 3.9 s for initial login, on a development server | Not a production load metric; no cold-cache or throttled-network benchmark |
| Production bundle | Session 1 synthetic-key build succeeded with 3,732 transformed modules and a >350 kB chunk warning. Build artifact at 17:44 includes `index-CRVXQ3_A.js` 467,196 bytes, `chart-vendor-DScT3a3f.js` 406,072 bytes, `index-BKy90D5A.js` 222,669 bytes, `ui-vendor-eT5M58as.js` 180,573 bytes, `react-vendor-BSw0gRwa.js` 165,781 bytes | Transfer compression, actual route dependency graph and current concurrently modified source were not measured; chunk warning merits targeted budget review |
| Code splitting | `frontend/src/App.tsx` lazy-imports public and authenticated pages | Positive control; actual first-load waterfall needs production preview measurement |
| API requests | Browser probe saw repeated `/csrf` during fast protected-route redirects; two aborted `Login.tsx` fetches were navigation cancellations | No proven harmful duplicate record. Measure real requests with stable navigation before changing code |
| Query/pagination | `JobsController` uses `PageRequest` and batch `findAllById` for job cards; recommendations use SQL limits | No database profile or N+1 trace run; isolated H2 signup failure prevents realistic data-volume testing |
| External calls/caching | AI/search and job-source paths have timeouts; profile/evaluation caching exists in source | No vendor latency or cache hit-rate benchmark; external calls disabled for audit safety |

No performance percentage or speedup is claimed. Phase 8/9 should benchmark the intended job discovery and document-preparation routes with a fixed fixture size on a built frontend and repaired isolated database, then optimize only measured bottlenecks.

## Reliability

- **Partial failure:** `JobsController.fetch()` catch-all returns a normal zero-count summary after an exception (AUD-009), so an upstream outage can look like “no matches.” Reproduce with a stubbed failing source and assert a distinct UI/API state.
- **Restart/interruption:** Session 3 refresh from onboarding Experience returned to Basic Info at 0% (AUD-011). Back/refresh preservation across profile import and skills remains untested.
- **Database startup:** Audit-only fresh H2 emitted a `section_order text[]` DDL warning and signup failed on a missing `REFERENCES` column (AUD-010). This is a local test environment blocker; no production database result was observed.
- **Timeouts/retries:** Frontend API has per-operation timeouts and a one-time idempotent GET retry on 429 in source. The audit scripts intentionally stopped immediately on any 429, per contract; none occurred. AI provider client has bounded retries/circuit breaker in source. Slow network and cancellation behavior remain untested.
- **Background work:** `OnboardingDeliveryService` catches and records failures; watchlist scheduler fabricates alert counts via random generation (AUD-008). Restart recovery, duplicate scheduling and exactly-once behavior were not exercised.
- **Observability:** HTTP responses include `X-Correlation-Id`; the signup 500 provided a usable correlation ID and generic client error. Request logs include method/path/status/latency. Production tracing, alert routing, redaction and log retention remain unverified.
- **Resource use:** LinkedIn ZIP decompression has no explicit expanded-content cap (AUD-013). No stress test was run on shared infrastructure.

## Phase 7 exit status

Public-route axe and manual keyboard/zoom checks completed; concrete violations recorded. Performance is a source/build baseline rather than a production benchmark. Reliability hazards and missing failure-path tests are identified. Authenticated pages and data-scale scenarios are explicitly blocked by AUD-010 and carried to Phase 8/9.

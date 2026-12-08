# CareerOps / NewCareers

AI-powered career intelligence platform: job discovery, AI matching, Kanban pipeline, outreach, and interview coaching.

```
Browser (React + Vite)  →  http://localhost:5173
         ↓  /api proxy (same-origin cookies)
Java Spring Boot  →  http://localhost:8100/api   (default local: H2)
```

---

## Table of contents

1. [Software you must install](#1-software-you-must-install)
2. [Clone the repo](#2-clone-the-repo)
3. [Recommended: first-time setup on any laptop](#3-recommended-first-time-setup-on-any-laptop)
4. [How to run the backend (Java)](#4-how-to-run-the-backend-java)
5. [How to run the frontend](#5-how-to-run-the-frontend)
6. [How the browser session works](#6-how-the-browser-session-works)
7. [Configuration files (what to create and what to set)](#7-configuration-files-what-to-create-and-what-to-set)
8. [Login credentials (local seed)](#8-login-credentials-local-seed)
9. [Optional API keys (jobs, AI, email, OAuth)](#9-optional-api-keys-jobs-ai-email-oauth)
10. [Postgres / production-like backend](#10-postgres--production-like-backend)
11. [Troubleshooting](#11-troubleshooting)
12. [Project structure](#12-project-structure)
13. [More documentation](#13-more-documentation)

---

## 1. Software you must install

| Software | Version | Why | How to check |
|----------|---------|-----|--------------|
| **Git** | any recent | Clone / push | `git --version` |
| **Node.js** | **20+** (LTS) | Frontend | `node -v` |
| **npm** | comes with Node | Install JS deps | `npm -v` |
| **JDK** | **21+** | Java backend | `java -version` |
| **Maven Wrapper** | bundled | Build / run Spring Boot | `backend/mvnw.cmd -v` on Windows; `backend/mvnw -v` elsewhere |

**Not required for the default local stack**

| Software | When you need it |
|----------|------------------|
| PostgreSQL | Only if you run Spring profile `dev` / `prod` |
| Redis | Staging/prod rate limits; optional locally |
| Docker | Optional (compose files exist for prod-like runs) |
| Firecrawl API key | Job ingest + company careers scrape (`FIRECRAWL_API_KEY`) |

Install notes:

- **Windows:** install [Temurin or Microsoft JDK 21](https://adoptium.net/), [Maven](https://maven.apache.org/download.cgi), [Node 20 LTS](https://nodejs.org/). Add `java` and `mvn` to your `PATH`, then open a **new** terminal.
- **macOS:** `brew install openjdk@21 maven node` (link JDK into PATH as brew documents).
- **Linux:** use your distro packages or SDKMAN for JDK 21 + Maven; install Node 20 from NodeSource or nvm.

---

## 2. Clone the repo

```bash
git clone https://github.com/yugandharreddybana/NewCareers.git
cd NewCareers
```

---

## 3. Recommended: first-time setup on any laptop

This path uses the **`test` Spring profile**: file H2 database on port **8100**. No Postgres, no Redis, and **no filled `backend/.env` secrets** are required.

### Windows (PowerShell)

```powershell
# 1) Diagnose machine (Java, Maven, Node, port 8100)
.\scripts\doctor-local.ps1

# 2) One-time bootstrap (H2 folder)
.\scripts\bootstrap-local.ps1

# 3) Terminal 1 — Java backend
.\scripts\start-backend.ps1

# 4) Terminal 2 — React frontend
cd frontend
npm install
npm run dev
```

### macOS / Linux

```bash
chmod +x scripts/*.sh

./scripts/doctor-local.sh
./scripts/bootstrap-local.sh

# Terminal 1
./scripts/start-backend.sh

# Terminal 2
cd frontend && npm install && npm run dev
```

### Open the app

1. Wait until Java logs show `Started CareerOpsApplication` and `Tomcat started on port 8100`.
2. Open **http://localhost:5173**
3. Log in with the seed account (see [§8](#8-login-credentials-local-seed)).

Vite proxies `/api` to Java on port **8100**, so you do not start a third process.

---

## 4. How to run the backend (Java)

### Default local (recommended) — H2 on port 8100

| Item | Value |
|------|--------|
| Spring profile | `test` (+ `cache`) |
| Port | **8100** |
| API base | `http://localhost:8100/api` |
| Health check | `http://localhost:8100/api/health` |
| Database | File H2 under `%USERPROFILE%\.careerops\db\` (Windows) or `~/.careerops/db/` |

**Ways to start**

```powershell
# Windows — preferred
.\scripts\start-backend.ps1
```

```bash
# Any OS — from backend/
cd backend
./mvnw -Prun spring-boot:run
# Defaults to SPRING_PROFILES_ACTIVE=test via application.properties
```

```bash
# Explicit profile
cd backend
./mvnw -Prun spring-boot:run -Dspring-boot.run.profiles=test
```

**VS Code / Cursor:** use launch config **“CareerOps Backend (H2 test :8100)”** in `.vscode/launch.json`.

**Do not** set `SPRING_PROFILES_ACTIVE=dev` unless Postgres and real secrets are configured — that is the usual reason a second machine fails to start.

### What you should see when it works

- Log line: `The following 2 profiles are active: "cache", "test"` (order may vary)
- `Tomcat started on port 8100`
- `GET http://127.0.0.1:8100/api/health` → `{"status":"UP",...}`

### Optional: Firecrawl

Set `FIRECRAWL_API_KEY` in `backend/.env` for Firecrawl job search and company careers scraping. Without it, ATS APIs, Jsoup company pages, and free HTTP job boards still work.

---

## 5. How to run the frontend

| Item | Value |
|------|--------|
| Folder | `frontend/` |
| Dev URL | **http://localhost:5173** |
| Config | `frontend/.env.local` (optional; copy from `frontend/.env.example`) |

```bash
cd frontend
npm install
npm run dev
```

### Important frontend rules

1. **Leave `VITE_API_URL` unset** during `npm run dev`. Vite proxies `/api` to Java on `:8100`. Setting `VITE_API_URL` to a localhost API skips that proxy and the browser will not send the session cookies.
2. Only set `VITE_API_URL` for production builds or `vite preview` when the API is on another origin.
3. Optional local keys go in `frontend/.env.local` (never commit it):
   - `VITE_RECAPTCHA_SITE_KEY`
   - feature flags (`VITE_FEATURE_*`)

---

## 6. How the browser session works

The browser calls Java at `/api/v1/...`. Java checks the `co_session` access JWT (cookie or `Authorization: Bearer`), sets HttpOnly `co_session` / `co_refresh` / `co_remember` cookies, and checks the `co_csrf` double-submit cookie on mutating requests. The refresh token is never returned in JSON. Login responses are `{ user }` only; `POST /auth/refresh` returns `{ token, user }` for the in-memory access token.

---

## 7. Configuration files (what to create and what to set)

### Minimum for local H2 (portable)

| File | Action | Required? |
|------|--------|-----------|
| `backend/.env` | **Not required** for `test` profile. Blank secret lines are OK; defaults fill in. | No |
| `frontend/.env.local` | Optional; leave `VITE_API_URL` unset | No |

### Full matrix (all environments)

| File | Used by | Purpose |
|------|---------|---------|
| `backend/.env` | Java (loaded from `backend/` via `spring.config.import`) | Secrets, DB, NVIDIA, Firecrawl, Adzuna, Careerjet, Resend, Stripe, etc. Start from `backend/.env.example` |
| `frontend/.env.local` | Vite | Only `VITE_*` keys (reCAPTCHA, flags) |
| `frontend/.env.example` | Docs only | Template — do not rely on committing secrets |
| `backend/.../application.properties` | Java | Non-secret defaults. **Never put real passwords/API keys here.** |
| `backend/.../application-test.properties` | Java `test` | H2 URL, port 8100, local captcha/stripe knobs |

### Secrets

Java signs and verifies access tokens with `JWT_PRIVATE_KEY_PEM` and `JWT_PUBLIC_KEY_PEM`. The `test` profile fills local defaults when those are blank. `APP_INTERNAL_SECRET` is no longer required for browser calls.

### `backend/.env.example` note

The checked-in `backend/.env.example` documents **all** production-oriented variables. For laptop H2:

- Prefer **not** setting `SPRING_PROFILES_ACTIVE=dev`
- Prefer leaving secret lines blank **or** omitting `backend/.env` entirely
- Use `SPRING_PROFILES_ACTIVE=test` only if you override env explicitly

Deep detail: [docs/LOCAL_ENV.md](docs/LOCAL_ENV.md).

---

## 8. Login credentials (local seed)

After the H2 database is created the first time (same account for local UI, Playwright E2E, and CI checks — keep `VITE_DEV_BYPASS_GUARDS=false`):

| Field | Value |
|-------|--------|
| Email | `dev@careerops.ie` |
| Password | `password` |

Local H2 only, plus local Postgres when `SPRING_PROFILES_ACTIVE=dev` (V110). Staging and production rotate that password in V143 and demote the account if it still had the published password. Do not expect this login there.

If login fails after an old broken DB, stop Java, delete `%USERPROFILE%\.careerops\db\*.mv.db` (or `~/.careerops/db/`), restart the backend, then try again.

---

## 9. Optional API keys (jobs, AI, email, OAuth)

None of these are required to **boot** the stack. Add them to `backend/.env` (and restart Java) when you want the feature.

| Feature | Variables | Where to get |
|---------|-----------|--------------|
| AI match / skills | `NVIDIA_API_KEY` | https://build.nvidia.com |
| More IE jobs | `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | https://developer.adzuna.com |
| UK jobs | `REED_API_KEY` | https://www.reed.co.uk/developers/jobseeker |
| Careerjet aggregator | `CAREERJET_API_KEY`, `CAREERJET_LOCALE`, `CAREERJET_REFERER` | https://www.careerjet.com/partners (whitelist outbound IP) |
| Web search in skills | `SERPAPI_API_KEY` | https://serpapi.com |
| Real OTP email | `RESEND_API_KEY`, `RESEND_FROM`, `RESEND_DEV_MODE=false` | https://resend.com |
| Onboarding reCAPTCHA | `captcha.secret` + `VITE_RECAPTCHA_SITE_KEY` | https://www.google.com/recaptcha/admin |
| Stripe | `STRIPE_*` | Stripe Dashboard (mocked in local `test`/`dev` unless configured) |

**Free job sources with no key:** Remotive, Jobicy, WeWorkRemotely, Arbeitnow, RemoteOK (and others already wired).

---

## 10. Postgres / production-like backend

Only when you intentionally want Postgres:

1. Copy `backend/.env.example` → `backend/.env` and fill **all** required secrets (`APP_MASTER_KEK`, `APP_INTERNAL_SECRET`, JWT PEMs, `SPRING_DATASOURCE_*` / Supabase).
2. Set `SPRING_PROFILES_ACTIVE=dev` (Java port **8080**).
3. Start: `cd backend && ./mvnw -Prun spring-boot:run -Dspring-boot.run.profiles=dev`
4. Point the Vite proxy at `:8080` if you are not using the H2 port **8100** (`frontend/vite.config.ts`).

Staging/prod use Railway/Docker and platform-injected secrets — see `backend/.env.example` environment matrix and `docker-compose*.yml`.

---

## 11. Troubleshooting

Run this first on a new machine:

```powershell
.\scripts\doctor-local.ps1
```

| Symptom | Fix |
|---------|-----|
| Postgres / connection refused on boot | You activated `dev`. Use `.\scripts\start-backend.ps1` or `./mvnw -Prun spring-boot:run` with default **`test`**. |
| FATAL missing `APP_INTERNAL_SECRET` / `APP_MASTER_KEK` / JWT | Blank `backend/.env` overrides. Use `test` profile (defaults apply) or fill real values / remove blank lines. |
| Port 8100 already in use / H2 lock | Stop other Java processes; delete `~/.careerops/db/*.lock.db` only after Java is stopped. |
| 401 on API calls | Sign in again. The access cookie lasts 15 minutes; refresh uses the HttpOnly `co_refresh` cookie. |
| Frontend loads but API fails | Java must be up on `:8100`. Vite proxies `/api` there. |
| `Schema "careerops" not found` | Reset H2 files under `~/.careerops/db/`, restart backend. |
| Firecrawl disabled / empty results | Set `FIRECRAWL_API_KEY` in `backend/.env`, or rely on ATS/Jsoup/HTTP boards. |
| Vite on 5174 | Port 5173 busy. Java CORS allows any localhost origin outside production. |

---

## 12. Project structure

```
frontend/       React + Vite + TypeScript (UI)
backend/        Spring Boot (API, auth cookies, CSRF, jobs, AI, Flyway, H2/Postgres)
scripts/        bootstrap / doctor / start-backend (Windows + Unix)
docs/           LOCAL_ENV, GDPR, evaluation contract, limits
shared/         Shared fixtures (e.g. canonical mock job)
```

---

## 13. More documentation

| Doc | Purpose |
|-----|---------|
| [docs/LOCAL_ENV.md](docs/LOCAL_ENV.md) | Ports, secrets matrix, Resend/CAPTCHA, job fetch |
| [docs/GDPR.md](docs/GDPR.md) | Consent, export, erasure, retention |
| [docs/EVALUATION_CONTRACT.md](docs/EVALUATION_CONTRACT.md) | Job evaluation JSON schema |
| [docs/LIMITATIONS.md](docs/LIMITATIONS.md) | Quotas, rate limits, job-source caps |
| [docs/SECURITY_EXCEPTIONS.md](docs/SECURITY_EXCEPTIONS.md) | Known scanner false positives |
| [frontend/e2e/README.md](frontend/e2e/README.md) | Playwright E2E |

### Database migrations

Schema changes live in `backend/src/main/resources/db/migration` as Flyway scripts `V<N>__description.sql`. Do not reuse version numbers; deploy via Flyway (app startup or `mvn flyway:migrate`), not ad-hoc SQL.

---

## Quick checklist (print this)

- [ ] JDK 21+, Maven 3.9+, Node 20+ on PATH  
- [ ] `git clone` … `cd NewCareers`  
- [ ] `.\scripts\bootstrap-local.ps1` (or `.sh`)  
- [ ] Terminal 1: `.\scripts\start-backend.ps1` → health UP on `:8100`  
- [ ] Terminal 2: `cd frontend && npm i && npm run dev` → `:5173`  
- [ ] Login `dev@careerops.ie` / `password`  
- [ ] Do **not** use Spring `dev` profile unless Postgres + secrets are ready  

# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Vite + TypeScript frontend; Java Spring Boot backend on :8100 (H2 in test profile). Existing codebase — stack already answered by code.

## Users

Job seekers in Ireland. Primary situation: searching for jobs, tracking applications, preparing for interviews. Job: sign in to access a personal career dashboard (job Kanban, AI matching, outreach, interview coaching, profile/settings).

## Product Purpose

NewCareers is an AI-powered career intelligence platform for Ireland: job discovery, AI matching, Kanban pipeline, outreach, and interview coaching. Success means a signed-in user can manage their job search end to end from a personal dashboard.

## Positioning

AI-powered career intelligence for Ireland — combines job discovery, AI matching, application pipeline (Kanban), outreach, and interview coaching in one platform for the Irish market.

## Operating Context

Browser (React + Vite) at http://localhost:5173 → Vite /api proxy → Java Spring Boot at :8100. Session uses HttpOnly `co_session`/`co_refresh`/`co_remember` cookies with `co_csrf` double-submit on mutating requests. Login returns `{ user }`; refresh returns `{ token, user }`. Access JWT lasts 15 minutes. Public routes: /login, /signup, /forgot-password, /reset-password, /onboarding, legal pages, /billing. Protected routes require authentication.

## Capabilities and Constraints

- Email/password sign-in with optional word CAPTCHA (required in prod, opt-in in dev) and 2FA authenticator step
- Remember-me via `co_remember` cookie
- Demo one-click login (dev only, compile-time gated)
- Forgot password / reset password with OTP
- Session-expiry handling (`?reason=session_expired`)
- Email prefill from `?email` query param with validation
- Error states: generic login error, CAPTCHA required, 2FA required/invalid
- Split layout: sign-in form (left, max 400px) + AuthIntelligencePanel (right) on desktop; single column on mobile
- Dark mode supported via `.dark` class on `<html>`
- Accessibility: role=alert error banner with tabIndex=-1 and focus management, associated labels, required fields, autocomplete attributes, show/hide password

## Brand Commitments

Name: NewCareers. Tagline: "AI-powered career intelligence for Ireland." Support: support@newcareers.ai. Sales: sales@newcareers.ai. Legal pages: /privacy, /terms, /help, /accessibility.

## Evidence on Hand

- README.md — product description, routes, login credentials (dev@careerops.ie / password), project structure
- frontend/src/pages/Login.tsx — existing login page implementation
- frontend/src/components/auth/LoginPageShell.tsx — split-layout shell
- frontend/src/components/auth/loginCopy.ts — login copy strings
- frontend/src/styles/login-page.css — existing login visual tokens (warm desk neutrals, teal accent)
- frontend/src/context/authCtx.ts — auth context interface (signIn, completeTwoFactor, etc.)
- frontend/src/lib/brand.ts — brand name, tagline, emails, legal paths

## Product Principles

1. Guests reach login quickly; signed-in users never land on login unless session expired.
2. Login errors are generic (no account enumeration) and return focus to the error banner.
3. Dev-only demo login never ships to production.
4. Auth is cookie-based; no access tokens in JSON.
5. Visual identity: warm desk neutrals with teal accent; dark mode parity.

## Accessibility & Inclusion

Keyboard-navigable form, visible focus states, associated labels, error announcements via role=alert, color contrast per existing token scale, dark mode support. No product-specific standard beyond WCAG-aligned practice established by the incumbent code.

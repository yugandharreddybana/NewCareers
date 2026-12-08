# Role and permission matrix — Session 1 static reconstruction

## Session 6 observed roles

The guest and normal-user classes were exercised with synthetic browser/API flows. Fresh normal-user signup/login and `/auth/me` returned 200; signed-out protected calls from Session 3 returned 401, while authenticated retired Auto-Apply/workspace calls returned 404. The admin class and cross-account access were not dynamically tested. Final role coverage is 2/3 classes, with no blanket authorization-pass claim.

**User-confirmed scope (2026-12-07):** each job seeker is the sole user of a private account. No workspace, mentor, reviewer, member invitation or collaborative note role is part of the intended product. Rows below concerning workspaces document existing code for removal/safe retirement analysis only; they are not desired permissions.

## Desired product permission boundary

| Actor | Own profile/jobs/CVs/skills | Another user's records | Submit job applications from app | Create/share workspace |
|---|---|---|---|---|
| Guest | No | No | No | No |
| Individual account holder | Yes | No | No; may prepare materials and manually record stage | No |
| Platform administrator | Only documented platform operations; no general private-record access inferred | No blanket access assumed | No | No |

The existing workspace rows in the legacy-code matrix below are slated for retirement, not permission refinement. Manual job application tracking remains in scope; the application itself must not apply.

The UI guard is not a security boundary. API enforcement columns describe observed source patterns, not verified behavior. `?` means source-level detail or runtime test remains pending.

| Role | Resource/action | Read | Create | Update | Delete | Special action | UI enforcement | API enforcement | Test status |
|---|---|---:|---:|---:|---:|---|---|---|---|
| Guest | Public marketing/legal, plans, signup/login/reset | Yes | Signup intent/account | Reset flow | No | CAPTCHA/OTP | Guest/public routes | `PublicPathPolicy` allowlist | Browser pending |
| Guest | Personal dashboard and account data | No | No | No | No | — | `ProtectedRoute` redirects | `anyRequest().authenticated()` | Pending |
| User (onboarding incomplete) | Onboarding and profile | Own | Own | Own | ? | Finish onboarding | `OnboardingRoute` and protected gate | Authenticated routes; ownership checks vary | Pending |
| User | Jobs and pipeline | Own | Fetch/save | Stage/notes | Soft delete/clear | AI evaluate | Protected routes | `AuthUtil.currentUserId` and scoped lookup in `JobsController`; other endpoints pending | Pending |
| User | CVs, skills, interviews, outreach, billing | Own | Own | Own | Own | Upload, AI run, checkout | Protected routes and plan UI | Auth required; per-resource checks/plan gates pending | Pending |
| Admin | SaaS metrics and experiments | Yes | Experiments | Experiments | ? | Platform administration | `AdminRoute`, `user.role === 'ADMIN'` | `@PreAuthorize("hasRole('ADMIN')")` on examined admin controllers | Pending |
| Workspace owner | Workspace, members, notes | Yes | Workspace/invite/note | ? | ? | Invite members | Protected route | `WorkspaceService` member checks; precise rules pending | Pending |
| Workspace mentor | Shared workspace/notes | ? | ? | ? | ? | ? | Protected route | Service enforcement pending | Pending |
| Workspace reviewer | Shared workspace/notes | ? | ? | ? | ? | ? | Protected route | Service enforcement pending | Pending |

Account roles are `USER` and `ADMIN` (`model/User.java`). Workspace roles are `owner`, `mentor`, and `reviewer` (`model/WorkspaceMember.java`) but conflict with confirmed product scope. Admin promotion is described in source as out-of-band. Platform administration is distinct from the job seeker's individual account ownership.

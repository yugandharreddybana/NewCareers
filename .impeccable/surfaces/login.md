# Surface: /login

Scope: sign-in page for NewCareers (email/password, word CAPTCHA, 2FA, remember-me, demo login dev-only, forgot-password/reset-password links).
Visitor mode: Operate — the visitor came to complete a task (sign in) and reach their dashboard.
Audience: job seekers in Ireland. Job: authenticate to reach the personal career dashboard.
Constraints: all current auth flows stay identical; no features added or dropped; cookie-based session; dark mode parity; keyboard-navigable form.

## Direction contract

THESIS: The login page is a task screen, not a marketing page. It refuses the hero-metric template, kicker eyebrows above the heading, same-size card scaffolds, and any ornament that obscures the form. The visitor came to sign in; the page's one job is to make that fast, legible, and error-clear.

OWN-WORLD: State blue (#005EB8) shell ground; white form card; off-white (#F0F4F8) secondary surfaces; ink (#1A1A1A) primary text; muted (#5e554a) secondary text; Geist/Inter system sans at a real type scale (display 32px, body 14–16px); standard web controls (buttons, inputs, checkboxes, show/hide toggle, links); tight form groups with generous separation above the heading; signature move: the state-blue ground carries the brand and the white form card reads as the work area — colour does the job of distinguishing shell from form, no illustration, no gradient text, no glass.

STORY: The visitor understands this is NewCareers' sign-in screen, believes their credentials go to a trusted Irish state-aligned service, and does: enters email, enters password, optionally checks "Keep me signed in", clicks Sign in, or takes the demo / Google / forgot-password path.

FORM: State Wayfinding (IMPECCABLE'S PICK card); seed:55b2bc72e77772b6.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

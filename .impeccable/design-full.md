---
name: NewCareers
description: AI-powered career intelligence for Ireland — sign-in page design system
colors:
  state-blue: "#005EB8"
  white: "#FFFFFF"
  card-secondary: "#F0F4F8"
  ink: "#1A1A1A"
  secondary: "#475569"
  muted: "#64748B"
  hairline: "rgba(0,0,0,0.08)"
  error-bg: "#fbeae9"
  error-text: "#7a1f18"
  dark-bg: "#0a2a45"
  dark-card: "#1A1A1A"
  dark-card-secondary: "#2A2A2A"
  dark-ink: "#FFFFFF"
  dark-secondary: "#94a3b8"
  dark-muted: "#64748b"
  dark-hairline: "rgba(255,255,255,0.08)"
  dark-accent: "#2dd4bf"
  dark-accent-ink: "#001a1a"
  dark-error-bg: "#2a100e"
  dark-error-text: "#fca5a5"
typography:
  display:
    fontFamily: "Geist, Inter, system-ui, -apple-system, sans-serif"
    fontSize: "32px"
    fontWeight: 500
    lineHeight: "1.1"
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Geist, Inter, system-ui, -apple-system, sans-serif"
    fontSize: "14px"
    lineHeight: "20px"
    fontWeight: 400
  label:
    fontFamily: "Geist, Inter, system-ui, -apple-system, sans-serif"
    fontSize: "13px"
    lineHeight: "4"
    fontWeight: 500
    letterSpacing: "0em"
rounded:
  sm: "10px"
  md: "14px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "24px"
components:
  button-primary:
    backgroundColor: "{colors.state-blue}"
    textColor: "{colors.white}"
    rounded: "{rounded.sm}"
    padding: "0 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "color-mix(in srgb, {colors.state-blue} 85%, black)"
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    border: "1px solid {colors.hairline}"
    rounded: "{rounded.sm}"
    padding: "0 20px"
    height: "48px"
  button-secondary-hover:
    backgroundColor: "{colors.card-secondary}"
    borderColor: "color-mix(in srgb, {colors.ink} 18%, transparent)"
  input:
    backgroundColor: "{colors.card-secondary}"
    textColor: "{colors.ink}"
    border: "1px solid {colors.hairline}"
    rounded: "{rounded.sm}"
    height: "44px"
    padding: "0 14px"
  input-focus:
    borderColor: "{colors.state-blue}"
    boxShadow: "0 0 0 3px rgba(0, 94, 184, 0.15)"
---

# Design System: NewCareers

## Overview

**Creative North Star: "State Wayfinding"**

The login page is a task screen, not a marketing page. It treats sign-in as a state service interaction: a bold state-blue ground carries the brand, a white form card reads as the work area, and nothing ornamental sits between the visitor and the form. Colour does real work — it distinguishes shell from form — rather than decorating.

**Key Characteristics:**
- State-blue ground (#005EB8) on light, deep navy (#0a2a45) on dark
- White form card (light) / near-black card (dark) as the sole raised surface
- System sans (Geist → Inter → system-ui) at a real type scale
- Standard web controls only: buttons, inputs, checkbox, show/hide toggle, links
- Tight form groups, generous separation above the heading, more space above heading than below

## Colors

State blue carries the shell; white carries the form card. Neutral surfaces stay off-white/grey. The one accent is state blue itself — no secondary accent colours are invented.

### Primary
- **State Blue** (#005EB8): Shell ground on light mode; button primary background; focus rings; permit seal on the aside. Also the dark-mode accent tint (#2dd4bf). Used on ≤10% of the screen — its rarity is the point.

### Neutral
- **White** (#FFFFFF): Form card background on light mode.
- **Card Secondary** (#F0F4F8): Input field background and secondary surfaces on light mode.
- **Ink** (#1A1A1A): Primary text on light mode; dark-mode card background.
- **Secondary** (#475569): Secondary body text on light mode.
- **Muted** (#64748B): Placeholder, hint, and disabled text on light mode.
- **Hairline** (rgba(0,0,0,0.08)): Input and border colour on light mode.

### Dark mode
Flipped palette: deep navy ground (#0a2a45), near-black card (#1A1A1A), white ink (#FFFFFF), teal accent (#2dd4bf). All tokens invert under `.dark` on `<html>`.

**The One Accent Rule.** State blue is the only saturated colour on the screen. Error red (#7a1f18 / #fca5a5 dark) appears only on the error banner and carries meaning, not decoration.

## Typography

**Display Font:** Geist (with Inter and system-ui fallbacks)
**Body Font:** Geist (with Inter and system-ui fallbacks)

**Character:** A neutral, legible system sans. No display serif, no hand-lettering, no mono-as-costume. Weight and size carry hierarchy; tracking stays at −0.02em on display, 0em on labels.

### Hierarchy
- **Display** (500, 32px, 1.1, −0.02em): The "Sign in" heading; the brand link in the shell.
- **Body** (400, 14px, 20px, 0em): Error banner text, footer copy, caption text. Max measure ~65ch.
- **Label** (500, 13px, 20px, 0em): Field labels ("Email", "Password", "Keep me signed in"), security-check label.

## Layout

Split layout on desktop (≥1024px): sign-in form (left, max-width 400px) and AuthIntelligencePanel preview (right). Single column on mobile — the aside is hidden (`hidden lg:flex`). The form card is centered vertically and horizontally on its half; the page fills the viewport (min-h-screen). More space above the heading (mb-10) than below error banners (mb-5). Tight form groups (space-y-5 between fields, space-y-1.5 within label-input pairs).

## Elevation & Depth

Flat-by-default. The form card carries a single soft shadow (0 8px 24px rgba(0,0,0,0.06)) to read as a raised work area against the state-blue ground. No zero-offset halos, no hard block shadows, no glass. Depth comes from the card's border (1px hairline) plus shadow, never from a shadow alone.

## Shapes

- **Card radius:** 14px (form card)
- **Input/button radius:** 10px (field corners, primary/secondary buttons)
- **Badge/seal radius:** 4px (permit seal in the aside)
- No pills; radii stay in the 10–14px range. No one-sided borders; full borders only.

## Components

### Buttons
- **Shape:** 10px radius, 48px height, full width.
- **Primary:** State-blue background, white ink text, 500 weight. Hover darkens the blue (85% mix with black); active scales to 0.98; disabled at 60% opacity.
- **Secondary / Ghost:** Transparent background, hairline border, ink text. Hover fills with card-secondary (#F0F4F8) and tightens the border. Disabled at 60% opacity.
- **Focus:** outline-none; primary buttons rely on the state-blue fill for focus visibility.

### Inputs / Fields
- **Style:** 1px hairline border, 10px radius, card-secondary background, ink text, 44px height, 14px size.
- **Focus:** border shifts to state-blue; 3px ring at 15% opacity of state-blue.
- **Error:** Error banner uses error-bg (#fbeae9 light / #2a100e dark) with error-text (#7a1f18 light / #fca5a5 dark) text and a 30% hairline border in error-text.
- **Disabled:** 60% opacity on all fields and buttons.

### Checkbox
- **Style:** 4×4px, hairline border, accent colour when checked, cursor-pointer, disabled at 60% opacity.

### Show/Hide Password
- Eye / EyeOff icons (lucide), 18px, muted colour, hover to ink, disabled at 60% opacity.

### Navigation
- Brand link (NewCareers) in state-blue, hover darkens; no separate nav rail on this page. Forgot-password link in state-blue; footer "Create an account" link in state-blue.

## Do's and Don'ts

### Do:
- **Do** use state blue (#005EB8) as the only saturated colour; it owns the shell ground and primary actions.
- **Do** keep the form card white (#FFFFFF) on light mode and near-black (#1A1A1A) on dark — colour distinguishes shell from form.
- **Do** give the heading more space above than below (mb-10 above, error banners mb-5 below).
- **Do** keep all controls standard web controls: buttons, inputs, checkbox, toggle links.

### Don't:
- **Don't** add a kicker or eyebrow above the "Sign in" heading — the heading carries its own weight.
- **Don't** use gradient text, glass, or blur as decoration.
- **Don't** use same-size icon-plus-heading-plus-text cards as page structure.
- **Don't** use hard offset shadows (4px 4px 0) — this is not a neobrutalist world.

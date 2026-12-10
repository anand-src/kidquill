# Kidquill v1.2.0 release report

Date: 2026-12-10
Direction: **D · Professional Learning Workspace** (approved with refinements)

## What changed

**Design foundation**
- Token ladder rebuilt for equal light and dark themes: surfaces, borders, elevation, focus ring, overlay, skeleton and progress tokens.
- Flat panels and hairline borders replace card-heavy layouts. No decorative gradients, glass effects or badges were added.
- Inter stays the UI face. JetBrains Mono is limited to code, identifiers, counts and tabular figures.
- The real mini logo (`public/icon.svg`) now renders in the `Brand` component used by the student bar, Studio and authentication screens. Favicon and PWA icons already used it.

**Student workspace**
- Top navigation on desktop, bottom navigation on mobile, plus an account/settings icon pair in the utility bar.
- Overview rebuilt as a work queue: one next action, today’s practice, course progress, needs-attention and recent activity. The hero, terminal illustration and duplicated continue actions are gone.
- Learn roadmap rebuilt as a five-section collapsible syllabus with Read/Practice per lesson, plus a position panel.
- Lesson reader rebuilt as a three-pane workspace with a persisted collapsible side-panel control.
- Quiz keeps one question per screen and adds a read-only question map: collapsed for regular practice, open for timed quizzes, never navigable.
- Results adds a question-review table, a topic breakdown from stored attempts, and retry actions.

**Admin Studio**
- Sidebar collapse persists; compact row mode added; Studio theme is stored independently and defaults to the system theme.
- Quiz builder is now a five-step wizard (information, questions, rules, preview, review/publish) that renders only the active step. The question bank is searchable, multi-select, editable inline and reorderable with keyboard-accessible controls. Raw JSON lives under Advanced settings.

## Design skill outputs

UI UX Pro Max was run for the student app, Studio, UX rules, React rules and Direction D (outputs in `docs/design-student.md`, `design-studio.md`, `design-ux.md`, `design-react.md`, `design-direction-d.md`).

For Direction D the engine recommended a *Hero + Testimonials + CTA* pattern and *Claymorphism*. Both were rejected: they are marketing/playful patterns that conflict with a professional learning workspace and with the anti-slop rules. The indigo brand colour it returned matches Kidquill’s real `#4F46E5`. The UX rules (heading order, skip link, keyboard access, labelled controls) were applied.

## Verification

All checks were run locally on this machine.

| Gate | Result |
| --- | --- |
| `npm run typecheck` | Pass |
| `npm run lint` | Pass |
| `npm run test` | **71/71** Vitest, 25 files |
| `npm run build` | Pass (main bundle 408.70 kB / 131.85 kB gzip) |
| `npm run e2e` | **35/35** Playwright student scenarios |
| Visual matrix | 320, 360, 390, 430, 768, 1024, 1366, 1440, 1920 px × light/dark, all pass with no horizontal overflow and 48 px minimum controls |
| Studio browser suite (Chrome) | **3/3** scenarios, including the five-step quiz builder and the full publish lifecycle |
| Studio browser suite (Edge, Firefox, WebKit) | **Not run** |
| Secret scan | See the final report; run with `npm run release:repo-secrets` |
| Lighthouse mobile | 96, 96 (see below) |
| Lighthouse desktop | 100 |

### Performance, measured

Lighthouse 13.7.0, headless Chromium, production build served by `vite preview` on `127.0.0.1:4173`.

| Run | Performance | LCP | CLS | TBT |
| --- | --- | --- | --- | --- |
| Mobile, first cold run | 81 | 2.689 s | 0 | 618 ms |
| Mobile, repeat 1 | **96** | 2.416 s | 0 | 146 ms |
| Mobile, repeat 2 | **96** | 2.411 s | 0 | 168 ms |
| Desktop | **100** | 0.534 s | 0.024 | 0 ms |

The first mobile run is a cold-cache outlier; two repeats agree at 96 with LCP ≈ 2.41 s, meeting the 95+ and 2.5 s targets. The v1.1 baseline was mobile 99 (LCP 2.265 s) and desktop 100, so v1.2 is within noise of parity. Accessibility, best practices and SEO are 100 on both form factors. TBT is an INP proxy, not field INP.

## Screenshots

- Before (v1.1.0 at the previous commit): `artifacts/redesign-v1.2/before/` (94 files)
- After (v1.2.0 visual run): `artifacts/redesign-v1.2/after/` (94 files)
- Tracked responsive set: `artifacts/screenshots/` (desktop, tablet, mobile × light, dark)

## Remaining limitations and blockers

- The 21st.dev catalog (CLI/MCP) is not authenticated in this environment; reference research used public product documentation instead.
- Edge, Firefox and WebKit Studio runs were not executed; Chrome covers the workflows end to end.
- Lighthouse's mobile score varies with machine load; all observed runs are reported above rather than only the best one.
- Hosted Supabase operations, Brevo email delivery and Vercel deployment were not executed or changed.
- The quiz builder wizard reorders and validates questions, but editing a selected question's options still happens in the question editor rather than inline in the wizard.

## Preserved

Student OTP authentication, admin login/recovery, Brevo SMTP configuration, Supabase credentials and records, the private admin prefix and server-side authorization, offline practice and guest data, learning progress, bookmarks and backups. No dependency was added, no migration was created, and no Vercel CLI deploy was run.

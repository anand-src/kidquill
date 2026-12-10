# Kidquill v1.2 UX audit

Date: 2026-12-10
Scope: current `master` at `0bcc7e6`, local production build and dev server.
Method: route-by-route source inspection, live capture at 1440 px and 390 px, existing Playwright visual captures (`artifacts/screenshots/`), and the UI UX Pro Max rule sets saved in `docs/design-*.md`.

Severity: **Critical** blocks a task, **High** causes repeated confusion or lost work, **Medium** slows users or weakens trust, **Low** polish.

## What was inspected

| Area | Routes / files | Evidence |
| --- | --- | --- |
| Student shell | `/`, `/learn`, `/learn/c`, `/learn/c/:topic`, `/learn/c/lesson/:id`, `/library`, `/progress`, `/adaptive`, `/bookmarks`, `/settings`, `/account` | `src/app/App.tsx`, `AppShell.tsx`, live captures |
| Quiz loop | `/quiz/:sessionId`, `/results/:sessionId` | `Quiz.tsx`, `Results.tsx`, live captures |
| Studio | private admin prefix (login, recovery, overview, curriculum, lessons, quizzes, question bank, sets, daily, validation, import, history, reports, audit, settings) | `Studio.tsx`, `StudioEditor.tsx`, `studio.css` |
| Auth | admin login, OTP verify, reset password, callback | `AdminLogin.tsx`, `VerifyEmail.tsx`, `OtpInput.tsx`, `auth.css` |
| Offline | `sw.js` generation, fetch strategy, update path | `vite.config.ts`, `src/app/worker.js`, `main.tsx` |

Not inspected live: authenticated Studio screens and the hosted auth flows. They require a provisioned administrator account and the hosted Supabase project. Their structure was reviewed in source, and the Studio browser suites were not run in this pass.

## Student workspace findings

| ID | Severity | Screen | Issue | Proposed solution |
| --- | --- | --- | --- | --- |
| STU-01 | High | Student shell | Primary navigation exposes Overview, Learn, Progress, Saved, Settings. **Practice** (`/adaptive`) is unreachable from navigation, and **Account** is only an unlabeled-feeling icon in the top bar. | Six destinations: Overview, Learn, Practice, Progress, Saved, Account. Keep Settings reachable from Account. Mobile keeps five slots plus a "More" sheet. |
| STU-02 | High | Learn roadmap | The roadmap renders 14 lesson rows and then 14 topic rows that lead to overlapping destinations. There is no section structure, no current-lesson marker, and no distinction between "read" and "practice". | One curriculum outline grouped by course section, each lesson showing completion state and a current marker, with practice sets attached to the lesson they belong to. Never lock content. |
| STU-03 | High | Results | Results show only counts (correct, incorrect, elapsed) and two buttons. There is no per-question review, no topic breakdown and no explanation revisit. | Add a question-by-question review with the chosen answer, the correct answer and the explanation, a topic summary from the stored attempts, and retry for incorrect questions. |
| STU-04 | Medium | Quiz | Single-choice answers submit on the first click. There is no selected-but-unsubmitted state and no undo, so a mis-tap records an answer immediately. | Select first, then a clear submit action (or an undo window). Keep exactly one recorded answer per question. |
| STU-05 | Medium | Overview | The hero, the quick statistics and the course card repeat the same information and push the next action below the fold. The terminal illustration takes roughly 40% of the hero width. | One primary "continue" block, a compact progress line, then recent activity and one recommendation. Drop the decorative terminal from the dashboard. |
| STU-06 | Medium | Every student page | Each page opens with an uppercase eyebrow plus a large heading plus a subtitle, even for utility pages. This is the main "AI template" signal. | Reserve eyebrows for the three top-level areas. Utility pages use a plain heading and one line of context. |
| STU-07 | Medium | Progress | "Concepts to revisit" prints raw concept IDs (`item.id.replaceAll('-', ' ')`) and mixes mastery, misconceptions and recent sessions in one long card. | Human titles, separate sections with their own headings, and one clear next action. |
| STU-08 | Medium | All lazy routes | Route loading is a text line ("Loading page…", "Loading questions…"). Nothing reserves space. | Shape-stable skeletons for page, quiz and list loading. (The app shell now has one; the quiz and data views still do not.) |
| STU-09 | Low | Personalized practice | One screen carries mode, size, explanation, availability, difficulty split, revision groups and postponement. | Progressive disclosure: plan first, revision list collapsed below. |
| STU-10 | Low | Saved | The saved list is a single flat list with a filter field. | Group by topic and show the question's difficulty and last result. |

## Admin Studio findings

| ID | Severity | Screen | Issue | Proposed solution |
| --- | --- | --- | --- | --- |
| ADM-01 | High | Quiz editor | The quiz form is one long page. Most fields are raw JSON textareas (`questions`, `options`, `correctOptionIds`), so normal administrators must edit JSON. | Real five-step wizard: information, questions, configuration, student preview, review/publish. Hide JSON under Advanced. Keep the existing schema and lifecycle. |
| ADM-02 | High | Content list | Row actions appear only after opening a row. The only bulk operation is export; there is no quick publish, archive or bulk transition. | Row action menu plus supported bulk actions, each guarded by the existing validation and confirmation. |
| ADM-03 | Medium | Studio shell | Collapsing the sidebar hides the navigation entirely (`hidden={collapsed}`) and the state resets on reload. | Icon rail with tooltips, persisted preference, full labels on hover/focus. |
| ADM-04 | Medium | Studio shell | Loading is a single status line. There is no retry next to the error. | Skeleton rows and an inline retry action. |
| ADM-05 | Medium | Studio shell | No global search or command palette. Search exists per section only. | `Ctrl/Cmd+K` palette for sections and content, reusing the existing filter logic. |
| ADM-06 | Medium | Content editor | Validation appears as one list after clicking Check or Save. Fields are not marked. | Inline field errors plus a review summary on the final wizard step. |
| ADM-07 | Low | Studio shell | Thirteen text-only sidebar links with no grouping. | Group into Learn, Author, Operate; add 16 px icons. |
| ADM-08 | Low | Studio header | Theme control is a single cycling button labelled with the current theme. | Explicit light / dark / system segmented control, matching the student setting. |

## Authentication findings

| ID | Severity | Screen | Issue | Proposed solution |
| --- | --- | --- | --- | --- |
| AUT-01 | Low | Admin login, auth cards | A decorative radial gradient fills the background of both standalone portals. | Flat `--bg` with a quiet brand mark; no gradient. |
| AUT-02 | Low | Verify email | The OTP card is visually disconnected from the account page that leads to it. | Keep the same card rhythm and back link as the account screen. Logic unchanged. |

## Offline and update mechanism

| ID | Severity | Issue | Proposed solution |
| --- | --- | --- | --- |
| SW-01 | Medium | The service worker caches the shell and assets but never calls `skipWaiting`/`clientsClaim`, and there is no "new version available" prompt. A learner can stay on an old shell until every tab is closed. | Add an explicit update prompt that posts `SKIP_WAITING`, then reloads once. Keep the current cache-first asset strategy. |
| SW-02 | Low | `sw.js` registration does not set `updateViaCache: 'none'`, so update checks depend on server cache headers. | Set `updateViaCache: 'none'` or verify the deployed `sw.js` cache-control header. |
| SW-03 | Good | Studio and AdminLogin chunks are deliberately excluded from the precache (`vite.config.ts`), so admin code is never stored for offline use. | Preserve. |

## Strengths to preserve

- Real, honest empty and error copy instead of fake data. Statistics are derived from stored sessions, not invented.
- One question per screen, no auto-advance, feedback with icon and text, 48 px controls, visible focus, reduced-motion support.
- Quiz answers are recorded once; repeated clicks cannot duplicate XP.
- Private administrator prefix and server-side authorization; admin code is excluded from the offline cache.
- Draft → validated → reviewed → published lifecycle with immutable published versions and an audit log.
- Unsaved-change protection in the Studio editor (`beforeunload` and link interception).

## Summary

| Severity | Student | Admin | Auth | Offline |
| --- | --- | --- | --- | --- |
| High | 3 | 2 | 0 | 0 |
| Medium | 6 | 4 | 0 | 1 |
| Low | 2 | 2 | 2 | 1 |

The largest UX cost is not visual. It is navigation (Practice and Account are buried), the flat roadmap, the results dead end, and the JSON-dependent quiz editor. Those four drive the v1.2 rebuild.

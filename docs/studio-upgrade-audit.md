# Kidquill Studio Upgrade Audit

## Studio 2.1 authentication follow-up

| Issue | Severity | Verified behavior and root cause | Acceptance evidence |
| --- | --- | --- | --- |
| ADM-16 | P0 | Reproduced locally before the fix: a fresh student tab restored the administrator after Studio sign-in. `src/services/cloud/client.ts` created one Supabase client and `account.ts` used one project storage key and account store. Thus a logout broadcast or account switch targeted the shared session. | `tests/studio-browser/auth-isolation.spec.ts` keeps two distinct accounts open in one Playwright context, reloads both, signs out of each workspace independently, and switches the student account. |
| ADM-17 | P0 | Reproduced invalid credentials, offline/network failure, and the successful login followed by a server-side non-admin denial in the isolated fixture. The screenshot’s `gmai.com` is a visible typo. The actual hosted administrator failure was not reproduced; the repository could not establish whether there was any other cause. The existing form already trimmed email and preserved password; it lacked typo guidance and a password-reveal control, and shared the student session. | The isolated login/recovery suite and existing Studio authorization test exercise the actual forms and RPC role check. No hosted administrator credentials or email delivery were tested. |

See [Studio 2.1 release verification](studio-release-verification.md) for current statuses and test evidence. The rest of this document records the original upgrade baseline.

Date: 11 December 2026
Repository: `C:\Users\anand\OneDrive\Desktop\Quiz`
Baseline commit: `c4763cf` (`docs: record v1.3.0 hosted migration and production verification`)
Git status at audit start: clean (no unrelated user changes to preserve).

## 1. Baseline verification

| Gate | Command | Baseline result |
| --- | --- | --- |
| Type check | `npm run typecheck` | Pass |
| Lint | `npm run lint` | Pass |
| Unit/integration tests | `npm run test` | 32 files, 93 tests passed |
| Production build | `npm run build` | Pass; Studio chunk 57.36 kB JS (gzip 16.87), Studio CSS 10.17 kB (gzip 2.38) |
| Studio browser suite | `playwright.studio.config.ts` | Not run before the audit; later run after the upgrade |
| Student browser suite | `playwright.config.ts` | Not run before the audit; later run after the upgrade |

## 2. Stack and architecture observed

- React 19, TypeScript 5.9, Vite 7, Tailwind CSS v4, Motion, Zustand, Dexie/IndexedDB, Zod, Supabase JS, Vitest + Testing Library + Playwright.
- Studio lives in `src/features/studio`, is lazy-loaded from `src/app/App.tsx`, and is guarded by the server-side `kidquill_is_admin()` RPC in `Studio.tsx`.
- `src/features/studio/engine/content.ts` is the source of truth for the `Document` discriminated union (`language`, `topic`, `lesson`, `question`, `set`, `settings`, `quiz`, `daily`).
- Persistence is in `src/features/studio/repository.ts`; the UI never talks to Postgres directly. RPCs: `kidquill_studio_change`, `kidquill_studio_import`, `kidquill_resolve_report`, `kidquill_is_admin`.
- Supabase migrations include `20261208000200_kidquill_studio.sql` and `20261209000100_kidquill_publishing.sql`; RLS and publishing functions are already in place. No migration was added or applied.
- Question types: `single_choice`, `true_false`, `output`, `error`, `fill`, `multiple`.
- Studio routes: `/:section?` in `App.tsx`; sections are defined in `Studio.tsx`. The upgrade adds `/:section?/:action?/:id?` for dedicated question routes.

## 3. Issue verification

### ADM-01 — Question editor exposes technical JSON fields

- **Severity:** P0
- **Affected route/component:** Question bank → content editor, `src/features/studio/StudioEditor.tsx`
- **Existing behavior:** The generic field list for questions included `options`, `correctOptionIds`, `tags`, `references`, `misconceptions` and `verification`, all rendered as raw JSON textareas (`jsonFields`).
- **Expected behavior:** An administrator can create and edit a normal question through labelled form controls.
- **Root cause:** One generic field renderer served every document kind; question-specific structure had never been modelled in the UI.
- **Proposed fix:** Add a dedicated visual question editor with type-aware answer controls and move technical metadata into a collapsed Advanced settings section.
- **Relevant source files:** `src/features/studio/StudioEditor.tsx`, `src/features/studio/engine/content.ts`, `src/data/schema.ts`
- **Acceptance criteria:** A single-choice question can be created, previewed and saved without writing JSON; existing questions keep their IDs.
- **Verification status:** **Confirmed by source inspection.** Fixed in `QuestionEditor.tsx`; covered by `studio-question-tools.test.ts` and `question-workflows.spec.ts`.

### ADM-02 — Stable IDs require manual entry

- **Severity:** P0
- **Affected route/component:** All content editors (`Stable ID` input)
- **Existing behavior:** New documents started with `id: ''` and the administrator had to type a lowercase-hyphenated ID.
- **Expected behavior:** IDs are generated from the content, collisions are resolved, and existing IDs are preserved when editing.
- **Root cause:** IDs were just another string field in the generic editor.
- **Proposed fix:** Deterministic slug generation with collision suffixes; lock the field for existing content.
- **Relevant source files:** `src/features/studio/engine/ids.ts`, `QuestionEditor.tsx`, `engine/question.ts`
- **Acceptance criteria:** Saving a new question produces a valid unique ID; editing a published or bundled question never changes its ID.
- **Verification status:** **Confirmed.** Covered by ID unit tests and the browser workflow (readonly after save).

### ADM-03 — Bulk question import is not beginner-friendly

- **Severity:** P0
- **Affected route/component:** Import and export (`ImportPanel`)
- **Existing behavior:** Only JSON documents and a CSV with mandatory `id`, `language`, `topic`, `option_a`, `option_b`, `correct`, `explanation` columns. There was no way to paste questions written by an AI assistant.
- **Expected behavior:** Paste plain questions, review them, and import only after confirmation.
- **Root cause:** Import was designed around the internal export format rather than around authoring.
- **Proposed fix:** Deterministic paste parser, review stage with editing/selection/duplicate resolution, TXT/Markdown import mode, templates and error report.
- **Relevant source files:** `engine/paste.ts`, `AddQuestions.tsx`, `ImportWizard.tsx`
- **Acceptance criteria:** The documented example parses into two valid questions; missing answers are flagged, never guessed; no write occurs before confirmation.
- **Verification status:** **Confirmed.** Covered by `studio-paste.test.ts` (including 10/50/100 batches) and `question-workflows.spec.ts`. XLSX remains unsupported.

### ADM-04 — Technical validation errors exposed to administrators

- **Severity:** P0
- **Affected route/component:** Question editor, content validation, generic Studio editor
- **Existing behavior:** `validateDocument` returned strings such as `id: Invalid` and the UI printed them verbatim.
- **Expected behavior:** Actionable sentences, inline where possible, with a summary and focus on the first invalid field.
- **Root cause:** Zod and content-engine diagnostics were passed straight through.
- **Proposed fix:** A translation layer that keeps the field association, plus inline errors and an error summary in the question editor.
- **Relevant source files:** `engine/messages.ts`, `QuestionEditor.tsx`, `StudioEditor.tsx`, `Studio.tsx`
- **Acceptance criteria:** `id: Invalid` becomes a readable message; the administrator's input is preserved after a failed save.
- **Verification status:** **Confirmed.** Covered by message unit tests. Import-row diagnostics still show the underlying validation text.

### ADM-05 — Forms and tables overflow the viewport

- **Severity:** P1
- **Affected route/component:** Studio shell, tables, forms
- **Existing behavior:** The shell used a fixed 232 px sidebar plus `minmax(0, 1fr)`, tables had their own `overflow: auto`, and form grids used `auto-fit`/`minmax`. Page-level overflow was mitigated by these rules, but narrow-screen navigation still consumed layout space and there was no drawer.
- **Expected behavior:** The page never scrolls horizontally; tables scroll inside their own containers; mobile navigation is a drawer.
- **Root cause:** Desktop-first sidebar layout; no explicit mobile navigation pattern.
- **Proposed fix:** Single-column shell under 900 px, off-canvas drawer with scrim, scoped table scrolling, `minmax(0, 1fr)` everywhere, wrapping header actions.
- **Relevant source files:** `src/features/studio/studio.css`, `Studio.tsx`
- **Acceptance criteria:** `document.documentElement.scrollWidth <= viewport width` at 320–1920 px.
- **Verification status:** **Partially confirmed by source inspection.** After the upgrade the Studio viewport loop passed at 320/360/390/430/768/1024/1366/1440/1920 in `studio.spec.ts` and in the quiz preview loop of `publishing.spec.ts`.

### ADM-06 — Excessive form complexity and nesting

- **Severity:** P1
- **Affected route/component:** Generic content editor
- **Existing behavior:** Every field for a kind rendered in one grid, including technical JSON, with no grouping or progressive disclosure.
- **Expected behavior:** Logical steps, only relevant controls, technical fields collapsed.
- **Root cause:** Schema-driven rendering without a task model.
- **Proposed fix:** Three-step question editor (basic information, answer configuration, explanation) plus collapsible advanced settings. Other document kinds keep the existing generic editor.
- **Relevant source files:** `QuestionEditor.tsx`, `StudioEditor.tsx`
- **Acceptance criteria:** A beginner can complete a question without encountering JSON.
- **Verification status:** **Confirmed for questions; other kinds remain generic.**

### ADM-07 — Sidebar navigation lacks grouping and hierarchy

- **Severity:** P1
- **Affected route/component:** Studio sidebar
- **Existing behavior:** A flat list of 13 sections.
- **Expected behavior:** Grouped navigation with clear labels, active state and a student-workspace exit.
- **Root cause:** Sections were appended as product areas grew.
- **Proposed fix:** Workspace / Learning content / Quiz management / Content operations / Administration groups with Lucide icons, collapsible rail and mobile drawer.
- **Relevant source files:** `Studio.tsx`, `studio.css`
- **Acceptance criteria:** Every existing route is reachable; active route is highlighted; collapse preference persists.
- **Verification status:** **Confirmed.** Navigation e2e flows pass.

### ADM-08 — Theme and row-density controls occupy page space

- **Severity:** P2
- **Affected route/component:** Studio header
- **Existing behavior:** Two full-size buttons in the header on every page.
- **Expected behavior:** Density belongs to table settings or global preferences; theme is a global control.
- **Root cause:** Controls were added where they were easiest to reach.
- **Proposed fix:** Row density moved into each table's “Table settings”; theme remains a compact global header control because it applies to the whole workspace.
- **Relevant source files:** `Studio.tsx`, `QuestionBank.tsx`
- **Acceptance criteria:** No duplicated per-page density control; preference persists.
- **Verification status:** **Partially confirmed.** Theme remains in the header by design.

### ADM-09 — Weak typography, spacing and visual hierarchy

- **Severity:** P1
- **Affected route/component:** All Studio pages
- **Existing behavior:** Generic card/table styles with limited hierarchy and no Studio-specific tokens.
- **Expected behavior:** Compact, consistent typography and spacing with an accessible light and dark theme.
- **Root cause:** Studio reused the student design system without an admin-specific layer.
- **Proposed fix:** Studio-scoped design tokens, 30 px page headings, 16–19 px section headings, 13–14 px table text, consistent spacing and subtle motion.
- **Relevant source files:** `studio.css`
- **Acceptance criteria:** Both themes are readable, consistent and responsive; contrast meets WCAG AA.
- **Verification status:** **Partially confirmed.** Contrast measured: lowest key pair 4.58:1 (light success), all others ≥5.55:1. Visual quality is subjective and screenshots are in `artifacts/phase7/studio/`.

### ADM-10 — Large content editors appear below existing content tables

- **Severity:** P1
- **Affected route/component:** Question bank
- **Existing behavior:** Selecting a row rendered the editor below the table, causing long scroll and lost context.
- **Expected behavior:** Complex editors use dedicated routes; drawers only for small edits.
- **Root cause:** One page component owned list and editor.
- **Proposed fix:** `/questions/new`, `/questions/new/manual`, `/questions/new/paste`, `/questions/new/import`, `/questions/edit/:id`.
- **Relevant source files:** `App.tsx`, `Studio.tsx`
- **Acceptance criteria:** Question authoring never appears below the bank table.
- **Verification status:** **Confirmed for questions.** Lessons, sets, quizzes and other kinds still use the inline generic editor.

### ADM-11 — Autosave and unsaved-change protection

- **Severity:** P1
- **Affected route/component:** Question editor
- **Existing behavior:** `beforeunload` warning plus a confirm dialog on internal links; no autosave, no recovery.
- **Expected behavior:** Debounced local autosave, explicit status, recovery after refresh, retry on failure, account-scoped storage.
- **Root cause:** No draft persistence layer existed.
- **Proposed fix:** `engine/drafts.ts` keyed by owner + kind + ID; 700 ms debounced writes; recovery banner; status text; unsaved-change confirm.
- **Relevant source files:** `engine/drafts.ts`, `QuestionEditor.tsx`
- **Acceptance criteria:** Refresh after typing offers the draft; another account can never read it; autosave never publishes.
- **Verification status:** **Partially confirmed.** Storage isolation is unit-tested; the recovery banner is implemented but not browser-automated.

### ADM-12 — Student-facing content preview

- **Severity:** P1
- **Affected route/component:** `StudioPreview`
- **Existing behavior:** Static preview existed for lessons, questions, sets, quizzes and daily quizzes.
- **Expected behavior:** Preview represents the student experience without affecting scores.
- **Root cause:** Preview reused reading components rather than the quiz runner.
- **Proposed fix:** Kept the safe static preview, added it to the visual question editor, and kept quiz preview inside the five-step builder. No score or progress is written.
- **Relevant source files:** `StudioEditor.tsx`, `QuestionEditor.tsx`
- **Acceptance criteria:** Preview is read-only and shows the authored content.
- **Verification status:** **Partially confirmed.** It does not yet reuse the interactive student quiz components.

### ADM-13 — Duplicate question detection

- **Severity:** P1
- **Affected route/component:** Content validation
- **Existing behavior:** `validateDocument` already reported exact normalized duplicates as errors and ≥82% word overlap as warnings.
- **Expected behavior:** Confirmed and possible matches are distinguished and presented for a decision.
- **Root cause:** Detection existed only as validation strings.
- **Proposed fix:** `engine/duplicates.ts` reusable matcher; surfaced in the question editor and paste review with Keep anyway / Remove; imports block confirmed duplicates.
- **Relevant source files:** `engine/duplicates.ts`, `QuestionEditor.tsx`, `AddQuestions.tsx`, `ImportWizard.tsx`
- **Acceptance criteria:** Nothing is deleted or overwritten automatically; code normalization never changes code meaning.
- **Verification status:** **Already resolved in the engine; presentation improved.** Covered by duplicate unit tests.

### ADM-14 — Empty states and publication prerequisites are unclear

- **Severity:** P1
- **Affected route/component:** Daily quizzes, question bank, overview, question editor
- **Existing behavior:** An empty quiz `<select>` for daily scheduling; minimal empty text; publication actions scattered.
- **Expected behavior:** Explain what is missing and offer the next action.
- **Root cause:** Empty collections rendered as empty controls.
- **Proposed fix:** Explicit daily-quiz prerequisite message with a create-quiz link, bank empty states, publishing pipeline, and a Review and publish panel on the question route.
- **Relevant source files:** `StudioEditor.tsx`, `QuestionBank.tsx`, `Studio.tsx`
- **Acceptance criteria:** An administrator always knows the next required step.
- **Verification status:** **Partially confirmed.** Daily scheduling and question publication are covered; other kinds rely on the existing inline actions.

### ADM-15 — Responsive behavior and accessibility

- **Severity:** P1
- **Affected route/component:** All Studio pages
- **Existing behavior:** Global 48 px buttons, focus-visible outlines and semantic tables existed, but navigation was not mobile-friendly and many new controls had no explicit labels.
- **Expected behavior:** WCAG 2.2 AA target, keyboard access, focus management, no page overflow.
- **Root cause:** Desktop-first Studio layout; accessibility was inherited incidentally.
- **Proposed fix:** Drawer navigation, aria-labels on icon actions, labelled form controls, inline error associations, status/alert regions, reduced-motion support, contrast-tuned tokens.
- **Relevant source files:** `studio.css`, `Studio.tsx`, `QuestionEditor.tsx`, `QuestionBank.tsx`
- **Acceptance criteria:** Keyboard reachable controls, visible focus, no horizontal page scroll at supported widths.
- **Verification status:** **Partially confirmed.** Responsive loops and navigation pass; contrast is measured; no automated axe/WCAG audit was run and no full screen-reader review was performed.

## 4. Summary

| ID | Severity | Independent verification |
| --- | --- | --- |
| ADM-01 | P0 | Confirmed |
| ADM-02 | P0 | Confirmed |
| ADM-03 | P0 | Confirmed |
| ADM-04 | P0 | Confirmed |
| ADM-05 | P1 | Partially confirmed |
| ADM-06 | P1 | Confirmed |
| ADM-07 | P1 | Confirmed |
| ADM-08 | P2 | Confirmed |
| ADM-09 | P1 | Confirmed (subjective quality) |
| ADM-10 | P1 | Confirmed |
| ADM-11 | P1 | Confirmed |
| ADM-12 | P1 | Existing preview; partially improved |
| ADM-13 | P1 | Already implemented in the engine |
| ADM-14 | P1 | Confirmed |
| ADM-15 | P1 | Confirmed |

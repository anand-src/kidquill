# Kidquill Studio 2.1 — Release verification

**Environment:** Windows, installed Chrome, Playwright with isolated PGlite for Studio; local Vite production preview for student tests and Lighthouse. The starting working tree already contained the Studio upgrade. No hosted accounts, production data, or production configuration were used for the acceptance tests. No deployment or production migration was performed.

## Issue verification

| Issue | Original behavior and confirmed cause | Solution and source files | Reproduction and automated evidence | Limitations and status |
| --- | --- | --- | --- | --- |
| ADM-16 — Session isolation | **Reproduced before implementation:** opening the student account tab after Studio sign-in restored the administrator as the learner. Both workspaces shared the Supabase client, storage key, PKCE verifier, and auth store; logout and identity changes targeted that session. | `src/services/cloud/{account,client}.ts`, `src/app/App.tsx`, Studio repository and auth routes now choose an explicit session workspace. Supabase cross-tab coordination still applies within each workspace. Studio does not start learner sync. Ordinary sign-out still uses Supabase local scope. The application has no separate “sign out everywhere” UI; no backend revocation policy changed. | Sign into Studio, open the student account tab in the same browser context, sign in as a different identity, refresh, sign out from Student, switch to a second student, sign out from Studio, and refresh the student tab. `tests/studio-browser/auth-isolation.spec.ts` verifies both independent sessions. | **FIXED** in the isolated browser. SDK refresh uses the per-workspace client/key; hosted OAuth and token refresh were not exercised. Storage namespacing is not an authorization boundary. |
| ADM-17 — Studio sign-in | **Reported hosted failure not reproduced.** The screenshot shows `gmai.com`. Incorrect credentials, a network failure, and successful authentication followed by non-admin denial were independently reproduced with fixture identities. Email trimming already existed. Account state was shared per ADM-16, and the form lacked typo feedback and password visibility. | `src/features/admin/AdminLogin.tsx` and `src/features/auth/{errors,AuthCallback,ResetPassword,VerifyEmail,routing}.*` distinguish auth errors, show a non-blocking domain hint, expose an accessible reveal control, block duplicate submissions, and route Studio recovery through the Studio client. No administrator was provisioned outside the test fixture. | `auth-isolation.spec.ts` exercises the typo without modifying the entered address, a password with an extra space, network error, workspace-marked recovery URL, and password update. `studio.spec.ts` covers rejection of an authenticated non-admin. | **PARTIALLY FIXED**: locally verified UI and session changes; the specific hosted incident cannot be attributed to an app defect, and live SMTP, OAuth, and rate limits were not tested. |
| ADM-10 / quiz builder | The five-step editor already existed but rendered beneath the quiz table. IDs were manually entered; paste or file additions could truncate at the cap. | `Studio.tsx`, `StudioEditor.tsx`: dedicated `/quizzes/new` and `/quizzes/edit/:id` routes, generated ID, in-place reordering, bounded batch additions, and preserved review and publication. | New quiz → select questions → reorder → preview → save. `release-workflows.spec.ts` and existing `publishing.spec.ts`. | **FIXED** for quiz routing and IDs. Bulk authoring inside a quiz accepts text, CSV and JSON; Excel goes through the question bank. |
| ADM-12 — Interactive preview | The original quiz preview displayed a static list. | `StudioQuizPreview.tsx`, `src/features/quiz/Quiz.tsx`: the learner question surface and grading engine use a transient in-memory session. | Answer → feedback → Continue → results; `release-workflows.spec.ts` checks focus on completion and zero persisted learner attempts/evidence. | **FIXED** for core question and feedback behavior. Preview does not simulate the published timer or server submission. |
| ADM-11 — Draft recovery | Only the question editor saved a local recovery copy. It was keyed by ID only and so could offer a copy from an earlier revision. | `StudioEditor.tsx`, `Studio.tsx`, `QuestionEditor.tsx`, `engine/drafts.ts`: local recovery scoped by project/account, content version and sequence; server edits still supply the expected sequence. | Edit quiz fields, reorder questions, reload, restore, and verify ordering; `release-workflows.spec.ts`. `studio-draft.test.ts` verifies account isolation. | **PARTIALLY FIXED**: lesson and practice-set editors share the implementation, but dedicated per-editor recovery tests are pending. Old question recovery copies without revision metadata are not restored against newer content. |
| ADM-14 — Daily scheduling | Studio already listed eligible published quizzes and explained an empty list. The server enforced published slot uniqueness but the editor did not flag existing schedules before saving. | `StudioEditor.tsx`, `engine/content.ts`: selected quiz summary, published prerequisites, date/timezone validation and conflict detection against loaded schedules. Existing SQL publication constraints remain authoritative. | Open Daily quizzes with no published quiz, then use a published quiz and the date/timezone of an existing schedule; `release-workflows.spec.ts` and `studio-schedule.test.ts`. | **FIXED** for supported scheduling paths. Concurrent unpublished drafts can claim the same slot; only one can publish. |
| ADM-03 — Excel import | The 2.0 import workflow lacked XLSX support. | `ImportWizard.tsx`, `engine/spreadsheet.ts`, `repository.ts`, and migration `20261211000100_kidquill_import_new_questions.sql`: lazy values-only Excel parser, an actual spreadsheet template, common header aliases, row errors, draft preview and confirmation. Import is create-only and exact retry returns the original result without another content or audit write. | Upload 10, 50 and 100 rows from the template; reject a formula by cell; confirm draft-only writes and replay. Tests: `release-workflows.spec.ts`, `studio-release.test.ts`. | **FIXED** for the supported single-sheet template and common header aliases. Arbitrary header mapping and multiple worksheets are unsupported. |
| Version history | The version list had no side-by-side content comparison. | `VersionComparison.tsx`, `Studio.tsx`, `QuestionBank.tsx`: compare saved versions, surface title/question/answers/explanation/metadata, timestamps and authorized actor IDs. | Open the draft version of an edited fixture question in Version history; compare against its archived version. `release-workflows.spec.ts`. | **FIXED** for version comparisons. An edit made in place within one working version is not stored as a separate historical revision. No new rollback mechanism. |
| ADM-15 — Focus and contrast | Mobile navigation allowed focus outside the drawer. Automated axe initially flagged dark primary text contrast. | `Studio.tsx` and `studio.css`: focus moved inside the drawer, wrapped on Tab, restored on Escape; background is inert. Dark button contrast adjusted. | `release-workflows.spec.ts`: keyboard-only drawer test, reduced-motion transition check, axe on the overview and manual editor in both themes. | **PARTIALLY FIXED**. No interactive screen-reader session or full WCAG conformance audit. |

## Verification results

**Automated gates**

| Gate | Measured result |
| --- | --- |
| Type check | Pass |
| Lint | Pass |
| Unit/integration (Vitest) | 37 files, 119 tests passed |
| Production build | Pass |
| Database check | Pass; 8 migrations, 440 question keys, 85 lesson sets, 34 readings |
| Studio browser suite | 11 tests passed in Chrome against isolated Postgres |
| Student browser suite | 39 tests passed |
| Cloud account browser suite | 3 tests passed |
| Responsive | Studio, publishing and the student visual suite passed at 320, 360, 390, 430, 768, 1024, 1366, 1440 and 1920 px in light and dark where applicable |

The cloud browser suite was updated because the student account screen now uses email OTP instead of the password form the old test assumed. Assertions were moved to the current flow, not removed.

One parallel run that overlapped the production build produced a timeout in `python-content` (`py-for-02`). The test passed when run alone, and the full suite then passed 119/119 with no source change. It is recorded here as an environment-sensitive test, not hidden as a pass.

**Lighthouse** (installed Chrome, local production preview, no throttling overrides)

| Surface | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Student app, mobile | 94 | 100 | 100 | 100 | 3.0 s | 0.039 | 70 ms |
| Student app, desktop | 100 | 100 | 100 | 100 | 0.7 s | 0.024 | 0 ms |
| Studio sign-in, mobile | 95 | 100 | 100 | 66 | 2.9 s | 0.039 | 0 ms |
| Studio sign-in, desktop | 100 | 100 | 100 | 66 | 0.6 s | 0.024 | 0 ms |

The Studio sign-in SEO score is expected for a `noindex` administrator portal. The student mobile score is 94, one point below the aspirational 95; the main opportunity reported was 142 KiB of unused JavaScript, and no score was manipulated.

**JavaScript and route loading**

| Asset | Previous report | Now |
| --- | --- | --- |
| Student entry JS | 730.28 kB (216.01 gzip) | 732.59 kB (216.81 gzip) |
| Studio route JS | 147.71 kB (39.37 gzip) | 156.16 kB (42.40 gzip) |
| Lazy Excel/parser chunk | Not present | 78.98 kB (25.39 gzip) |
| Lazy interactive preview | Not present | 1.30 kB (0.73 gzip) |

The spreadsheet parser is a separate lazy chunk and is excluded from the offline student pre-cache. Measured in the isolated Studio fixture: Studio overview ready 1,713 ms, question editor ready 1,886 ms, editor input round-trip 296 ms, and Excel upload-to-preview 185 ms / 309 ms / 507 ms for 10 / 50 / 100 questions. These are local fixture measurements, not production latency.

**Accessibility and motion**

- axe (`wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`) reported zero violations on the Studio overview and the manual question editor in light and dark themes.
- Keyboard-only drawer test: focus enters the drawer, Tab/Shift+Tab stay inside, Escape closes it and restores the trigger.
- Reduced motion: the drawer’s computed transition duration is 0.001 s when reduced motion is requested.
- All measured token pairs meet 4.5:1; the adjusted dark primary button is 5.95:1 with white text.
- No screen-reader application was available in this environment, so an interactive screen-reader session was not performed.

**Upgrade note:** a Studio session saved under the previous shared storage key needs one fresh sign-in after deployment. Student sessions are unchanged.

## Release readiness

**READY FOR STAGING**

ADM-16 was reproduced locally and is **FIXED**. ADM-17’s hosted failure was **not reproduced**; its verified UI and session improvements are **PARTIALLY FIXED** because live email delivery, OAuth, rate limits and the original hosted credentials could not be examined.

All local gates pass: typecheck, lint, 119 unit/integration tests, 11 Studio browser tests, 39 student browser tests, 3 cloud account browser tests, production build, database checks, Lighthouse measurements and axe. No deployment, production migration or push was performed. Staging verification still requires authorized test identities, the new migration, the Studio callback allowlist and hosted email/OAuth checks as described above.

## Database and deployment verification

- The new migration adds a create-only Excel RPC. It verifies `auth.uid()`, ownership and `kidquill_is_admin()`, uses the existing question identity locks and write RPC, and preserves prior content, history and RLS. Isolated tests cover rejecting the student and rejecting a collision without a partial write.
- A staging release needs the migration before using Excel import. Allow the Studio recovery/OAuth return URLs that include `workspace=studio` in the staged Supabase redirect configuration; if the stage uses token-hash email templates, ensure the template preserves that marker. Use a new Studio recovery link for tests; links created before the change may not carry the workspace marker.
- Supabase email delivery, provider redirects, deployed policies and account privileges must still be verified with authorized staging test identities.
- No new production advisory was introduced by the added MIT-licensed packages (`read-excel-file`, `fflate`); `npm audit --omit=dev` still reports the pre-existing high advisory for the installed Zod 3 line, which is not changed by this work.

## Course and Daily Quiz publishing

- The hosted catalog audit was read-only: Java (`java`) is version 1, draft. The two registered student courses have 340 C and 100 Python canonical grading keys. Studio has 10 additional published question records and two published quizzes. The previous **Courses** tile included a course draft alongside the two bundled courses; the new **Student courses** and **Working courses** counts describe those separately.
- **Curriculum → Create course** or a row’s **Manage** action opens the draft and its publication controls. Validate the saved content, submit review notes, and publish once eligible. Course metadata for a registered course appears with its published quizzes; the built-in practice registry and its question banks stay intact. Archiving the metadata version falls back to the bundled course. Java supports authoring and review only. The generic question format can describe Java, but that does not provide a Java practice registry, quality-checked bank, or server grading keys.
- **Daily quizzes → Create daily quiz** selects a published quiz, date and IANA timezone (default `Asia/Kolkata`). Save, validate, submit the review and publish the schedule. The existing versioned linked quiz remains independently accessible in the regular library. Only the daily assignment is date-gated. The server returns the current schedule and time remaining; the library refreshes and rechecks eligibility on start. Cached quiz versions still allow the existing resume behavior. Scheduled attempts use the same published quiz assignment and server grading, with the existing XP and daily-goal policies.
- **Migration to review separately:** `supabase/migrations/20261212000300_kidquill_studio_publication_eligibility.sql`. It adds publication guards, verifies daily dependencies in the existing lifecycle, and adds an expiry field for currently eligible daily rows to the student catalog RPC. It does not migrate or rewrite course, question, progress, assignment, XP, or audit records. Apply it before enabling the updated Daily Quiz listing on an approved staging release; the new client requires the authoritative expiry field. Existing RLS, admin role checks, publication locks, version sequence checks, and grading functions remain in effect.
- The fix branch starts from production commit `3b80f81`; the local authentication redesign commits `eea4adf` and `db1b042` are not ancestors and must not be promoted with it.
- Browser fixtures exercise the publication UI and real SQL migrations in isolated PGlite. Course and schedule screenshots are saved to `artifacts/studio-publishing/`. The offline Studio regression now waits for the exact answered session before opening the second workspace; the sign-out regression waits for the existing login screen instead of competing with its redirect. The Studio browser suite uses the built application. Its mobile drawer regression exposed a focus attempt while inherited CSS visibility was still hidden. The drawer now uses `inert` when closed on mobile and moves focus before disabling the rest of Studio.

# Kidquill v1.3.0 execution journal

Last updated: 2026-12-10 · Version: **1.3.0** · Hosted migrations applied and production verified.

Status: **Released.** The migration ledger was reconciled, the two v1.3.0 migrations were applied to `xjnjusihusezvrkskvle`, and commit `65bdef3` is pushed to `origin/master`. Remaining owner-only acceptance: student OTP sign-in and account synchronization with an authorized test account.

## Requirement tracking

| Area | Status | Evidence / notes |
| --- | --- | --- |
| Header consolidation, profile menu, sound toggle, mobile More sheet | **Verified** | `AppShell.tsx`; 38 student Playwright scenarios pass |
| Typography tokens and glass surfaces | **Verified** | `tokens.css`, `global.css`; visual matrix 320-1920 px light/dark |
| Centralized course state (`useCourse`) | **Implemented** | `src/stores/course.ts`; strict id validation; C fallback only for missing/obsolete preferences |
| Course switcher | **Implemented** | `CourseSwitcher` in `AppShell.tsx`; hidden when only one course exists; dev fixture verification |
| Language-aware lesson routes and indexes | **Verified** | `lesson-index.ts`, `LessonPage.tsx`, `App.tsx`; invalid course shows “Lesson unavailable” (e2e) |
| Learning model per course | **Implemented** | `use-learning-model.ts` scopes sessions and lessons by course |
| Progress and Saved filters | **Implemented** | `Progress.tsx`, `Bookmarks.tsx`; per-course filter + labelled all-course total |
| Studio catalog multi-language composition | **Implemented** | `studio/engine/catalog.ts` loops the course registry; C counts preserved (studio test passes) |
| Python course registration | **Pending** | Requires the complete curriculum; only a dev fixture exists |
| Python lessons (20) | **Pending** | Not authored |
| Python questions (100: 70/25/5) | **Pending** | Not authored |
| Python sets (20 + 6 + 1) | **Pending** | Depends on lessons/questions |
| Python execution verification (CPython 3.13.17) | **Pending** | Interpreter confirmed available |
| Backup compatibility tests (10 scenarios) | **Pending** | Phase 3 left this unfinished |
| Additive evidence-function migration | **Blocked** | `20261208000100_learning_evidence.sql:54` rejects non-C; needs owner-approved migration and isolated verification |
| Hosted Supabase inspection | **Blocked** | No authorized hosted session in this environment |
| Studio language filters and dependent selectors | **Pending** | Validator already rejects cross-language associations (tested) |
| Mobile LCP investigation | **Pending** | Last measured 2.79-2.81 s in v1.2.1 |
| Studio sync / 1440 px dark flake | **Investigating** | Intermittent under parallel load; passes isolated. Not claimed fixed. |
| Full quality gates | **Partial** | Typecheck, lint, Vitest, Playwright, build, visual matrix pass as of the last run |

## Completed batches

### Batch 1 - UI refinements (previous sessions)
Changed: `src/styles/tokens.css`, `src/styles/global.css`, `src/components/layout/AppShell.tsx`, `src/components/ui.tsx`.
Tests: 75 Vitest, 37 Playwright, visual matrix. Verified.

### Batch 2 - Multi-language foundation
Changed: `src/data/curriculum.ts` (`resolveCourse`, `hasCourse`, `registerCourse`), `src/data/lesson-index.ts` (`lessonsFor`, `registerLessonIndex`, language-aware `lessonPath`), `src/data/languages.fixture.ts`, `src/data/dev-courses.ts`, `src/features/learn/LessonPage.tsx`, `src/features/adaptive/use-learning-model.ts`, `src/app/App.tsx`.
Tests: `tests/unit/multi-language.test.ts` (4), e2e unknown-course route. Verified.

### Batch 3 - Course selection and isolation
Changed: `src/stores/course.ts`, `src/components/layout/AppShell.tsx`, `src/features/learn/Learn.tsx`, `src/features/dashboard/Dashboard.tsx`, `src/features/progress/Progress.tsx`, `src/features/bookmarks/Bookmarks.tsx`, `src/features/adaptive/{AdaptivePage,DashboardRecommendations}.tsx`, `src/features/assistance/AssistancePanel.tsx`, `src/styles/global.css`.
Tests: typecheck, lint, 82 Vitest, 38 Playwright, build. Verified. Switcher screenshots: `artifacts/redesign-v1.3.0/course-switcher/`.

### Batch 4 - Studio catalog composition
Changed: `src/features/studio/engine/catalog.ts`.
Summary: `bundledCatalog()` now iterates the course registry instead of `languages[0]`; C lesson bodies, references and GCC verification stay C-specific; non-C courses contribute topics, questions and practice sets.
Tests: `tests/unit/studio.test.ts` (340 questions, 14 lessons, 65 sets preserved), `multi-language.test.ts`. Verified.

## Resume instructions

1. Complete backup/restore tests, then the Studio language filters.
2. Prepare the additive evidence migration and verify it against the isolated Postgres fixture; request hosted approval.
3. Author and verify the Python curriculum in batches, registering the course only when complete.
4. Investigate performance and synchronization flakes with repeated runs.
5. Run every gate, update version/changelog, and prepare `docs/RELEASE_V1_3_0.md`.

### Batch 5 - Additive multi-language evidence migration
Changed: `supabase/migrations/20261210000100_kidquill_multi_language_evidence.sql` (new).
Summary: replaces `kidquill_private.adaptive_session` with language-aware validation. The course is derived from stored `question_versions` (never from the client), all questions in a session must share one language, unknown or mixed languages are rejected, and the returned session carries the derived language. Signature, stability, `search_path`, error codes and revokes are preserved. No hosted change was made.
Tests: `tests/integration/evidence-sync-draft.test.ts` applies all migrations, including the new one, to the isolated Postgres fixture and passes (C evidence accepted, invalid events rejected, replay deduplicated, account deletion cascaded).
Remaining: a dedicated Python-evidence integration test (needs Python question versions inserted in the fixture), review of `kidquill_write_evidence()` topic routing, and owner approval before hosted application.

### Batch 6 - Multi-language evidence tests and canonical routing
Changed: `tests/integration/evidence-multi-language.test.ts` (new), `supabase/migrations/20261210000100_kidquill_multi_language_evidence.sql`.
Summary: proved registered Python adaptive evidence is accepted and graded with the Python key, a client-declared wrong language is rejected, mixed C/Python question ids are rejected, unknown ids are rejected and C still works. Replaced the hard-coded C topic routing in `public.kidquill_write_evidence()` with routing derived from registered `kidquill_private.lesson_sets` rows; canonical_session still validates language, versions and set membership. Privileges and security-definer behavior are unchanged.
Tests: `evidence-sync-draft.test.ts` and `evidence-multi-language.test.ts` both pass against the isolated Postgres fixture.
Remaining: canonical Python session integration test (requires Python lesson sets and reading objectives), then Python content authoring.

### Next exact task
Author Python lesson 1 (`python-introduction`) in `src/features/learn/content/python.ts` using the existing `Lesson` interface, together with its validated question ids, then continue lesson by lesson. Register nothing publicly until all 20 lessons and 100 questions validate.

### Batch 7 - Python curriculum authoring started
Changed: `src/features/learn/content/python.ts` (new), `src/data/questions/python/index.ts` (new).
Authored: lessons 1-2 (`python-introduction`, `python-syntax-indentation`) and 9 questions (all beginner, topic `py-getting-started`), each lesson listing its associated question ids.
Executed with CPython 3.13.17: lesson 1 example prints `Hello, World!` / `5`; `py-gs-expression-output` prints `5`; `py-gs-unterminated-string` raises `SyntaxError: unterminated string literal`; lesson 2 example prints `Kidquill` / `Indented block`; `py-syn-if-output` prints `big`; `py-syn-missing-indent` raises `IndentationError: expected an indented block`.
Not registered: the Python course, lesson index and question bank stay out of the shipped app until all content validates.
Remaining: 18 lessons and 91 questions, then sets, registration and integration.

### Next exact task
Author lesson 3 (`python-input-output`) with its 5 questions in the same files, verify the examples with CPython 3.13.17, then continue lessons 4-20 in order.

### Batch 8 - Complete Python question bank and set definitions
Changed: `src/data/questions/python/index.ts`, `src/data/python-sets.ts` (new), `tests/integration/python-content.test.ts` (new).
Summary: integrated the owner-supplied 91 questions with the existing 9 (100 total, 70 beginner / 25 intermediate / 5 advanced), using deterministic option rotation and stable ids. Defined 20 lesson sets, 6 revision sets and the 20-question final assessment from canonical question ids.
Tests: `python-content.test.ts` passes: 100 schema-valid unique questions with the required split; every output/error question executed with CPython 3.13.17 and matched the authored answer; every set resolves to existing unique ids.
Remaining: 18 lessons (2 of 20 authored), course registration, Studio language filters, server-side Python keys/objectives, backup tests, performance work.

### Next exact task
Author lesson 3 (`python-input-output`) in `src/features/learn/content/python.ts`, then lessons 4-20, each listing its already-verified question ids.

### Batch 9 - Complete Python curriculum content
Changed: `src/features/learn/content/python.ts` (20 lessons), `tests/integration/python-content.test.ts`.
Summary: integrated lessons 3-20 from the owner-supplied material into the existing Lesson interface, preserving lessons 1-2, all 100 question ids and the 27 set definitions. Each lesson lists its verified question ids and a documentation reference.
Tests: 5/5 in `python-content.test.ts`: 100 unique schema-valid questions with the 70/25/5 split; every output/error question executed on CPython 3.13.17 and matched; all 27 sets resolve; 20 lessons with resolving topics and questions; every lesson example executed on CPython 3.13.17 and matched its authored output.
Not done: public course registration, server-side Python keys/objectives/lesson sets, Studio language filters, backup tests, performance work, release.

### Batch 10 - Server-side Python content seed
Changed: `scripts/generate-python-seed.ts` (new), `supabase/migrations/20261210000200_kidquill_python_content.sql` (generated), `tests/integration/python-seed.test.ts` (new).
Summary: reproducible generator reads the verified TS bank, lessons and set definitions and emits an additive, replay-safe migration: 100 question keys, 100 question versions, 20 reading-objective rows and 20 canonical lesson sets using exact question-id arrays. Conflicts with existing non-Python ids are detected and raised instead of replaced; a verification block fails if any row is missing.
Tests: the migration applies cleanly in the isolated Postgres fixture; `python-seed.test.ts` proves keys, versions, objectives and lesson-set arrays match the TypeScript source exactly; evidence and Python content tests still pass (7/7).
Remaining: canonical/revision Python session tests, course registration behind the release gate, Studio filters, backup tests, performance, release.

### Batch 11 - Python course registration, language-aware surfaces and release candidate
Changed: `src/data/python-course.ts` (new), `src/data/curriculum.ts`, `src/data/lesson-index.ts`, `src/data/course-sections.ts` (new), `src/data/practice.ts`, `src/features/learn/content/index.ts` (new), `src/features/learn/{Learn,LessonPage}.tsx`, `src/features/adaptive/*`, `src/features/dashboard/Dashboard.tsx`, `src/features/progress/Progress.tsx`, `src/features/quiz/Quiz.tsx`, `src/components/{CodeBlock,CourseMark}.tsx`, `src/components/layout/AppShell.tsx`, `src/services/{backup,database}`, `src/features/studio/*`, `src/styles/global.css`.
Summary: Python is the second registered course with 6 topics, 20 lessons and a lazy 100-question bank. Practice uses the 20 canonical lesson sets plus 6 revision sets and the final assessment. Backup validation and Studio filters are multi-language. Adaptive sessions carry their course.
Tests: 93 Vitest in 32 files; 39 student Playwright scenarios; typecheck, lint, build, db:check (440 keys / 440 versions / 85 sets / 34 readings), phase5 grading, release headers and secret scan pass. New: `backup-multi-language.test.ts`, `python-canonical.test.ts`.
Remaining owner gate: approve and apply the two hosted migrations, then push to `origin/master` for the existing Vercel integration. See `docs/RELEASE_V1_3_0.md`.

### Batch 11 - Canonical Python session verification
Changed: `tests/integration/evidence-multi-language.test.ts`.
Summary: added a canonical lesson session test using the generated Python seed and a real lesson set. It proves correct/incorrect attempt grading, wrong-language rejection and rejection of an unregistered question-id array. The C canonical path remains covered by the existing publishing test, and mixed-language rejection by the adaptive test.
Tests: 2/2 in the file pass against the isolated Postgres fixture.
Remaining: Python course registration behind the release gate, Studio language filters, backup tests, performance and release.

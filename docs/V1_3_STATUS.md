# Kidquill v1.3.0 implementation status

Date: 2026-12-10
Release: **not complete, not committed, not pushed.** Version remains 1.2.1.

## Delivered and verified in the working tree

### Header and profile menu (approved)
- Standalone volume and settings buttons removed from the student header.
- Theme switcher kept; profile trigger (initials avatar, first name, chevron) for students; visible Sign in / Sign up for guests.
- Sound toggle moved into the profile menu and wired to the existing `useSettings` preference, so it changes the real app sound immediately.
- Settings reachable from the profile menu, the desktop tab row and the mobile More sheet.
- Mobile navigation now has four primary links plus a More sheet (Saved, Settings, Account), with Escape handling and focus on open.
- Profile menu: Escape closes and restores focus to the trigger, outside click closes, `role="menu"` with `menuitem`/`menuitemcheckbox`, sync status row.

### Typography
- Central typography tokens in `tokens.css`: `--type-page`, `--type-section`, `--type-card`, `--type-article`, `--type-body`, `--type-nav`, `--type-support`, `--type-meta`, `--type-code`, plus line-height tokens.
- Body raised to 16 px, article text 17 px with 1.72 line height, metadata 12.5 px, tables and navigation at 14 px.
- Applied to headings, body, buttons, navigation, quiz answers, feedback, reading sections, Studio tables and statistics.
- Uppercase eyebrows removed from Progress, Saved and Personalized practice. Functional completion labels (for example "REVISION COMPLETE") were kept because they carry meaning and are asserted by tests.
- Mobile page titles are capped at 26 px.
- Inter stays the UI font; JetBrains Mono stays limited to code and technical values.

### Glass surfaces
- A `.glass` utility with 12 px blur, a translucent border and a solid fallback.
- Applied to the profile dropdown (14 px), the mobile More panel (16 px) and dialogs (near-solid). Menus and popovers only; no glass on lessons, answers, code or dashboards.
- `@supports not (backdrop-filter)` and `prefers-reduced-transparency` both fall back to solid surfaces.

### Evidence
- Typecheck, ESLint: pass.
- Vitest: **75/75**.
- Production build: pass.
- Student Playwright: **37/37**, including the full 320-1920 px visual matrix in light and dark.
- UI previews (dev-only, 28 captures) in `artifacts/redesign-v1.3.0/ui-preview/`, with no overflow, no console errors and WCAG AA text contrast in both themes.

## Not delivered

| PRD area | Status | Why |
| --- | --- | --- |
| Multi-language refactor (`languages[0]`, C-only lesson index, C routes) | Not started | Requires a coordinated change across curriculum, lesson index, adaptive engine, progress, practice, assistance, Studio catalog and backups, with language-isolation tests |
| Python course registration | Not started | The approved strategy is to release the complete course together; registering an empty course would ship a broken path |
| 20 Python lessons | Not started | Substantial original content; must be authored and validated, not generated as filler |
| 100 Python questions (70/25/5) | Not started | Same; every output question needs CPython 3.13.17 execution evidence |
| 20 lesson sets, 6 revision sets, 1 assessment | Not started | Depend on the lessons and questions |
| Studio language filters and cross-language validation | Not started | Depends on the multi-language foundation |
| Admin table density, import/export language filters | Not started | v1.2.0 already has compact mode; language filters remain |
| Mobile LCP investigation | Not resolved | v1.2.1 measured 2.79-2.81 s mobile LCP; no new measurement was taken after the typography change |
| Studio sync flake investigation | Not resolved | Intermittent under full-suite load; passes in isolation |
| Version 1.3.0 / changelog / commit / push | Deliberately not done | The Definition of Done is not met; pushing would present an incomplete release as complete |

## Next steps (in order)

1. Multi-language foundation: `courseFor()` helpers, language-keyed lesson index, keep `/learn/c/...` and add `/learn/python/...`, filter progress/practice/mastery by language, add isolation tests and a legacy-backup test.
2. Python curriculum: author lessons and questions section by section, validate with the existing Zod schema, execute every example with CPython 3.13.17, build the sets and assessment.
3. Studio: language filters, dependent selectors, cross-language validation, Python preview highlighting.
4. Performance: measure the typography build, investigate LCP, and re-check the Studio sync test.
5. Full gates, before/after screenshots, version 1.3.0, changelog, commit and push.

## Working tree

The changes above are uncommitted on `master` (which remains at `23d8b07`, v1.2.1). The dev-only preview route `#/__v13/...` and its capture scripts are present but excluded from production builds and are not committed.

## Phase 2 update (multi-language foundation, verified)

- Added `resolveCourse()` in `src/data/curriculum.ts` and replaced single-course lookups in the adaptive model, practice page, progress page, dashboard recommendations and assistance panel.
- Lesson indexes are now language-keyed (`lessonsFor`, `registerLessonIndex`) while `cLessons` and its ids are unchanged; `lessonPath()` still emits `/learn/c/...` by default and accepts another language.
- The lesson route is now `learn/:language/lesson/:lessonId`, so existing C links keep working and another language can use the same reader.
- `useLearningModel` accepts an optional language, scopes sessions and lessons to that course and reloads the correct bank.
- Added `src/data/languages.fixture.ts` (dev/test only) with a Python fixture course, 4 questions and 2 lesson entries. It is never registered in the shipped `languages` list.
- Added `tests/unit/multi-language.test.ts`: course resolution and C fallback, language-keyed lesson indexes, and rejection of a Python question attached to a C topic.
- Verified: typecheck, lint, 78 Vitest, production build, 36/37 Playwright (the 1440px dark visual scenario is intermittent under parallel load and passes alone).
- Not done yet: visible course switcher, per-course Progress/Saved filters, backup round-trip test, server-side function inspection, Python curriculum.

## Phase 3 update (course selection and isolation, verified)

- Added `src/stores/course.ts`: persisted active course, strict id validation, safe fallback for missing/obsolete preferences. Invalid explicit ids are never resolved to C.
- Added `CourseSwitcher` to the header; it renders a plain label when only one course is available and an accessible menu when more are registered.
- Added `hasCourse()` and `registerCourse()` plus a dev-only registration module (`src/data/dev-courses.ts`) used to verify the two-course UI. The Python fixture is never in a production build.
- Dashboard and Learn now read their lesson entries from `lessonsFor(course)`; Learn links carry the language in `lessonPath()`.
- Progress is scoped to the selected course and shows a labelled all-courses total. Saved has an All courses / C / Python filter when more than one course is available.
- The lesson route validates its language: an unknown course shows "Lesson unavailable" instead of a C lesson.
- New tests: `multi-language.test.ts` (4) and an e2e unknown-course route test. 38/38 Playwright pass, 82 Vitest pass, typecheck/lint/build pass.

### Supabase compatibility findings (repository migrations, read-only)

- `20261208000100_learning_evidence.sql:54` rejects any evidence whose `language` is not `'c'` (`if v->>'language' is distinct from 'c'`), and lines 71/87 also pin C. Python evidence synchronization would need an additive migration and isolated verification.
- `20261209000100_kidquill_publishing.sql:77` and `:212` have C-specific output-question verification rules. They are conditional and do not block other languages, but they need review.
- Hosted function inspection was not possible in this environment (no authorized Supabase session). Hosted verification is pending.

### Remaining

- Migration proposal for the evidence function (not applied).
- Backup/restore compatibility tests.
- Studio catalog language composition and language filters.
- Active-quiz switching test.
- Python lessons and questions.

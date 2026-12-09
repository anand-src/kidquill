# Kidquill Phase 3 — local learning experience

Phase 3 is local work on the C curriculum. The [Phase 2 live email gate](PHASE_2_FINAL_ACCEPTANCE.md) still blocks a public release. No hosted migrations, hosted account tests, or public deployment were run for Phase 3.

## Curriculum and navigation

- **14 original readings** covering the requested progression, with objectives, definitions, syntax, compiler-checked examples, expected output, mistakes, takeaways, related practice and references. Every reading is revisitable and no prerequisite is a lock.
- **61 existing ordered sets and 320 existing questions**, with exact equivalence to the checked-in cloud grading snapshot. The [coverage audit](PHASE_3_CURRICULUM_AUDIT.md) identifies repeated concepts, difficulty concerns, the changed reading order and remaining coverage gaps. The [machine-readable map](../artifacts/phase3/curriculum-map.json) resolves readings and questions to stable set IDs.
- The course roadmap is at `/#/learn/c` and the first article at `/#/learn/c/lesson/program-structure`. Existing practice URLs and quiz session URLs still work. Related question links highlight the published set that contains them. Course completion and overview history use actual checked objectives, recent readings and attempted sessions.
- Code is readable before highlighting arrives, stays in a keyboard-focusable scrolling region, and can be copied. All lesson content is built locally and cached with the app. External reference links require connectivity.

## Study evidence and compatibility

The additive Dexie v3 migration creates `lessons` and `attemptHints` in each existing guest or account database. Reading progress stores the stable lesson ID, checked objective IDs, latest visit and completion date. A recorded attempt and its observed hint usage are committed together. Hint evidence matches the session, question, answer time and selection, so a different answer accepted from sync cannot inherit it. Historical and remotely restored attempts without corresponding local evidence report `null`. Hint observations before submitting are in memory; leaving or reloading the question before submitting discards them.

`src/features/learn/engine.ts` projects a versioned study profile from actual sessions, stable topics, supplemental tags derived from question IDs and local evidence. It retains selected answers, incorrect attempts, difficulty, candidate misconception concepts, completed objectives, topic accuracy and last practice time. Candidate misconception tags indicate concepts to revisit, not a diagnosis. No external AI calls are made.

Reading completion and hint evidence are device-local and scoped to the current workspace. The existing Supabase replication contract for quiz sessions, bookmarks and preferences is unchanged. New local records are included as optional fields in v1 backups; historical v1 backups still restore without them. Account deletion removes the scoped local database, including the new tables. No cloud schema or grading migration was added.

## Verification and screenshots

[Desktop course roadmap](../artifacts/screenshots/desktop/light/roadmap.png) · [Mobile lesson, light](../artifacts/screenshots/mobile/light/reading-lesson.png) · [Mobile lesson, dark](../artifacts/screenshots/mobile/dark/reading-lesson.png) · [Mobile practice](../artifacts/screenshots/mobile/light/lesson.png)

The connected browser inspected the course, a reading with saved objectives, the topic practice page, overview, progress, bookmarks, settings and Account on an isolated localhost origin. Automated checks cover the reading route, copy, keyboard focus, persistence, lesson-to-quiz transitions, offline reopening, and both themes. The existing GCC checks still verify the 37 output questions; a second C17 check compiles and executes all 14 worked examples.

Evidence: [Vitest](../artifacts/phase3/vitest.json) · [Production Playwright](../artifacts/phase3/playwright.json) · [Account fixtures](../artifacts/phase3/cloud-browser.json) · [Browser matrix](../artifacts/phase3/browsers/matrix.json) · [Performance](PERFORMANCE.md#phase-3-local-regression)

The production suite checks major screens at 320, 360, 390, 430, 768, 1024, 1366, 1440, and 1920 px in light and dark themes. The separate browser matrix adds Chrome, Edge, Firefox, WebKit and a Chromium 200% zoom check.

## Limitations

Structures and file handling have introductory reading plus related items in other sets; there is no dedicated graded set for those topics. Some unrelated W3Schools chapters are explicitly unavailable. Moving a question between difficulty groups would change published sequences; the flagged examples are documented rather than changed. The sync compatibility evidence uses local HTTP fixtures and isolated PostgreSQL, preserving previously verified hosted behavior.

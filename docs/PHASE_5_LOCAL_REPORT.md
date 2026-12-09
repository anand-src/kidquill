# Phase 4.1 and Phase 5 — local implementation and verification

Kidquill Studio is available locally at `/#/admin`. An authorized workspace exposes the bundled curriculum, working content versions, approved exports and reports. Unprovisioned accounts receive an access-denied state. Student content remains the 14 readings, 340 questions and 65 ordered sets: the original 320 questions and 61 sets plus the 20 supplemental questions and four sets. No fixture-authored record is in the student bundle.

| Area | Main locations |
| --- | --- |
| Local and cloud evidence | `src/services/database/evidence.ts`, `src/services/database/index.ts`, `src/services/cloud/evidence-replica.ts`, `src/services/cloud/sync.ts` |
| Studio and reports | `src/features/studio/`, `src/features/quiz/QuestionReport.tsx`, `src/features/learn/LessonBody.tsx` |
| Migrations and operations | `supabase/migrations/20261208000100_learning_evidence.sql`, `supabase/migrations/20261208000200_kidquill_studio.sql`, `supabase/operations/phase5-*.sql` |
| Validation and delivery | `src/features/studio/engine/content.ts`, `scripts/check-content-release.ts`, `vite.config.ts` |
| Local acceptance | `tests/integration/phase5-security.test.ts`, `tests/unit/studio.test.ts`, `tests/studio-browser/`, `tests/e2e/studio-offline.spec.ts` |

## Final local verification

| Gate | Result |
| --- | --- |
| TypeScript, ESLint, production build | Passed on the final source and configured build |
| [Vitest](../artifacts/phase5/vitest.json) | **14 files, 41 tests passed**, including 40 C17 output questions, 14 lesson examples, workspace/backup integrity, evidence replay and isolated PostgreSQL authorization |
| [Student Playwright](../artifacts/phase5/playwright.json) | **35 passed**, including offline diagnostic and reading, adaptive evidence, revision, all nine widths in both themes, and the offline Studio boundary |
| [Account fixtures](../artifacts/phase5/cloud-browser.json) | **3 passed**, including explicit guest transfer, cross-device sync, recovery links, offline queue and confirmed deletion |
| [Studio/evidence fixtures](../artifacts/phase5/studio-browser.json) | **2 passed**, covering role denial, lesson and question editing, import, approval/export, set reordering, reports, mobile editor widths and cross-profile objective/hint/offline adaptive sync |
| [Browser matrix](../artifacts/phase5/browsers/matrix.json) | Chrome 158, Edge 158, Firefox 159 and WebKit 27.2 in light and dark at 320/360/390/430/768/1024/1366/1440/1920 px plus 844 px landscape; keyboard, touch, reload, long prompts and 200% Chromium zoom passed |
| [Secret scan](../artifacts/phase5/frontend-secret-scan.json) | 41 production assets scanned; no privileged credential findings |
| Performance | Mobile Lighthouse **99 median**, desktop **100**, mobile LCP at most **2.281 s**, feedback **26.2/24.9 ms p95**, guest startup **130,173 bytes gzip**; see [details](PERFORMANCE.md#phase-41-and-phase-5-local-regression) |

The final automated set contains **81 scenarios** across the four reports. It retains the 72-scenario Phase 4 baseline and adds six database/unit tests, one student browser test and two Studio/evidence browser tests.

One earlier matrix pass timed out on a WebKit tap. The unchanged rerun and the final matrix completed with no issues; both the failed [initial report](../artifacts/phase5/browsers/matrix-initial.json) and the passing final report are retained. Evidence synchronization now also rechecks its queue every five seconds while offline, so a missed browser `online` event cannot leave pending records stopped indefinitely.

## Evidence

- Studio: [overview](../artifacts/phase5/studio/overview-light.png) · [lesson editor](../artifacts/phase5/studio/lesson-editor-light.png) · [question editor](../artifacts/phase5/studio/question-editor-dark.png) · [mobile editor](../artifacts/phase5/studio/question-editor-mobile.png) · [import preview](../artifacts/phase5/studio/import-preview-dark.png) · [publication approval](../artifacts/phase5/studio/publication-light.png) · [fixture export manifest](../artifacts/phase5/studio/fixture-publication.json) · [unauthorized](../artifacts/phase5/studio/unauthorized.png)
- Student: [desktop light overview](../artifacts/phase5/student/desktop/light/overview.png) · [desktop dark feedback](../artifacts/phase5/student/desktop/dark/quiz-feedback.png) · [tablet light reading](../artifacts/phase5/student/tablet/light/reading-lesson.png) · [mobile dark adaptive](../artifacts/phase5/student/mobile/dark/adaptive.png) · [mobile light settings](../artifacts/phase5/student/mobile/light/settings.png)
- Performance: [final Lighthouse HTML reports](../artifacts/phase5/performance/) · [raw feedback batches](../artifacts/phase5/performance/feedback/playwright-metrics.json) · [startup inventory](../artifacts/phase5/performance/startup-js.json)

Connected-browser checks exercised a normal answer and reviewed the dashboard, reading, diagnostic planner, revision, saved progress and unauthorized Studio route. Privileged browser tests were run against explicitly provisioned local accounts, with the RPCs and RLS executed in isolated PostgreSQL; those identities exist only in the fixtures.

## Delivery and remaining gates

On 2026-12-08 the owner authorized the two reviewed migrations. Both were re-hashed and applied verbatim, in order, after the logical backup and isolated dry run matched. The post-apply verify returned **340** pinned keys, **340** version-1 keys, **65** sets and **14** reading records with zero administrators; **20/20** disposable-account assertions passed for RLS isolation, all five evidence kinds, cross-account and direct-write denial, and Auth deletion cascade, and the fixtures plus the temporary results table were removed. Advisors report no errors. See the [apply log](../artifacts/phase5/hosted-migration-apply.json) and [acceptance record](../artifacts/phase5/hosted-acceptance.json). First-administrator assignment remains a separate approval, and `VITE_KIDQUILL_EVIDENCE_SYNC` stays false until signed-in hosted acceptance is approved.

The supported [publication workflow](CONTENT_PUBLICATION.md) exports reviewed versions for a separately verified source build. There is no online publisher or remote cache activation. Historic graded content remains pinned; replacing delivered versions requires loader support for the retained variant before the replacement is shipped. New evidence synchronization and question reports are behind `VITE_KIDQUILL_EVIDENCE_SYNC` and require hosted acceptance before enablement. Studio approval never exposes grading keys.

The guest startup gate is met, but the signed-in fixture remains **8,086 bytes** above the preferred 200,000-byte target. Live email confirmation, delivery, resend and recovery acceptance remain mandatory before public release. No manual screen-reader speech audit, physical-device audio check or field INP sample was collected, and Playwright WebKit is not physical Safari.

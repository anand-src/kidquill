# Kidquill Phase 4 — adaptive learning and smart revision

Open [Personalized practice](http://127.0.0.1:4177/#/adaptive) or [Progress](http://127.0.0.1:4177/#/progress) in the local preview. Choose a 5-, 10-, 15- or 20-question plan. The actual available count, difficulty, and selection rationale are visible before starting.

Phase 4 preserves the 14 readings and the original 320 questions and 61 ordered sets. The expanded shared reading covers the prerequisites for 20 original questions in four new structures and file-handling sets. There are 340 questions in 65 fixed sets, apart from generated adaptive sessions. Authenticated legacy quiz sync, guest mode, offline use, backup compatibility, themes, animation and audio remain in place.

## Decisions and limitations

- [Learning evidence and mastery](LEARNING_ENGINE.md) · [Adaptive selection](ADAPTIVE_ALGORITHM.md) · [Revision](REVISION_SYSTEM.md) · [AI context v1](AI_CONTEXT_SCHEMA.md)
- Mastery is an estimate from retained first answers. Historical hint and version gaps remain unknown; a learner's completion checkboxes are separate. Mistake patterns are suggestions for review.
- Adaptive sessions, new-topic practice and new evidence stay scoped to the current device/workspace. The draft Supabase migration was prepared for isolated tests; hosted grading for the new bank, event outbox and cross-device reconciliation require a separately approved rollout. No hosted migration or deployment was made.
- Live email acceptance is still a [public-release gate](PHASE_2_FINAL_ACCEPTANCE.md). The new local workflow requires no external AI or provider login.

## Evidence

Typecheck, lint, build, and **72 automated tests** passed: 35 Vitest, 34 production Playwright, and three local account fixtures. GCC validated the original 37 output questions, three new output questions and all 14 worked lesson examples. The browser matrix passed at all nine established widths, both themes, and 200% Chromium zoom.

Production lab gates passed: mobile Lighthouse median **95**, desktop **98**, maximum mobile LCP **2.27 s**, CLS below **0.04**, and initial JavaScript **129.8 KB gzip**. Feedback measured **86.4 ms p95** in the published quiz and **37.6 ms p95** in the diagnostic. One mobile run scored 86, the published quiz missed the preferred 60 ms feedback target, and total signed-in fixture startup remains above the longer-term target at **207.2 KB gzip**.

- [Automated QA](QA_REPORT.md#phase-4-local-regression) · [Performance](PERFORMANCE.md#phase-4-local-regression)
- [Adaptive practice, desktop](../artifacts/phase4/screenshots/desktop/light/adaptive.png) · [Adaptive practice, mobile](../artifacts/phase4/screenshots/mobile/dark/adaptive.png)
- [Progress with saved attempts, desktop](../artifacts/phase4/screenshots/populated-progress-light.png) · [Progress with saved attempts, mobile](../artifacts/phase4/screenshots/populated-progress-dark.png)

The connected browser was used to start a diagnostic, submit an answer, inspect the resulting evidence, open the new structures practice, and verify a postponed revision after reopening the page.

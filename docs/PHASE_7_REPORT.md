# Phase 7 report — database-driven Studio and published delivery

**Status:** local candidate implemented and verified. **No hosted migration, role assignment or learner rollout has been performed.** Hosted acceptance remains blocked on explicit owner approval, a verified backup and a real administrator.

Phase 7 removes the Phase 6 AI integrations and makes Kidquill Studio the authoring system for quizzes, daily schedules, questions, courses, topics, lessons and practice sets. Published content is delivered through a published-only catalogue, and signed-in quiz attempts are graded against the immutable version assigned when the run starts.

## What changed

### AI removal

Removed:

- `server/ai`, `src/features/ai`, `src/stores/ai.ts`
- Gemini, OpenRouter and Ollama adapters, brokers, credential handling, invitations, budgets and live-run tooling
- `tests/ai-browser`, `tests/pilot-browser`, `tests/fixtures/ai-provider.ts`
- `tests/unit/ai.test.ts`, `tests/unit/gemini.test.ts`, `tests/unit/ai-pilot.test.ts`
- `tests/integration/ai-api.test.ts`, `tests/integration/ai-settings.test.tsx`
- `scripts/benchmark-assistance.ts`, `scripts/run-ai-live-acceptance.ts`, `scripts/run-ai-pilot.ts`
- `playwright.ai.config.ts`, `playwright.pilot.config.ts`

Retained and re-authored:

- Five authored assistance cards and their exact-card validation.
- Authored hints, explanations and lesson takeaways in English, Hindi and Hinglish.
- Deterministic exercise templates in `src/features/assistance/engine/exercises.ts`.
- Similar-question practice and progressive hint tracking.
- The 340-question C bank, 65 practice sets, 14 lessons, stable IDs, attempts, XP, mastery, bookmarks, mistakes, offline learning and backup compatibility.

`AssistancePanel` now renders authored content only. It makes no network request and has no provider switch. The former assistance browser suite became the study suite and still passes in four browsers.

### Studio CMS

- **Quizzes** and **Daily quizzes** sections.
- Quiz builder: add from the published/bundled question bank, write an inline question with prompt, correct answer, distractor and explanation, reorder and remove items.
- Question CRUD with preview, search, filters, pagination, bulk select, bulk export, archive and restore.
- Duplicate question and quiz actions.
- Draft-by-default authoring, dirty-state guard and `beforeunload` warning.
- JSON and CSV import with templates, preview, per-row validation, duplicate detection, explicit confirmation, import history and one-transaction commit.
- Uploads are treated as untrusted: HTML is never rendered from imported content, CSV formula prefixes are quoted on export, and CSV parsing rejects unterminated or malformed quoting.
- Real-record overview only: courses, topics, questions, lessons, bundled sets, published/working/archived quizzes, validation issues and open reports. No synthetic charts.
- Audit log with actor, action, content, version and timestamp.
- Empty sections distinguish a genuinely empty collection (`No daily quizzes yet.`) from filtered results (`No content matches your filters.`).
- Lesson Markdown is optional and rendered by a bounded renderer that keeps raw HTML and links as text.

### Publishing and versioning

`supabase/migrations/20261209000100_kidquill_publishing.sql` is additive. It:

- Extends content kinds with `quiz` and `daily`.
- Adds validation for questions, topics, quizzes and daily schedules.
- Rewrites `kidquill_studio_change` so restore creates a **new** version and a daily schedule is unique per timezone/date while published.
- Adds `kidquill_studio_import` for atomic batched imports.
- Adds `kidquill_published_catalog`, a published-only, private-metadata-free student view. A daily schedule is visible only on its configured local date.
- Adds private `published_quiz_runs`, `kidquill_start_published` and `kidquill_grade_published` with ownership, order, option and time-limit enforcement.
- Writes audit rows for create, edit, import, validate, review, publish, archive and restore.

Published versions are immutable. Attempts stay pinned to the version assigned when the run starts, even after a replacement, archive or restore. Restores never mutate or re-activate an old snapshot.

Daily quizzes default to `Asia/Kolkata`. The assignment is served only when the configured IANA timezone's current local date matches the schedule. Future schedules are absent from the catalogue rather than merely hidden in the UI.

### Student delivery

- `src/services/content/index.ts` loads and caches the published catalogue.
- `PublishedLibrary.tsx` shows the Daily Quiz, published quizzes, courses, topics and lessons; cached copies remain available offline.
- `PublishedQuizRun.tsx` loads the assigned version, enforces the optional timer and delegates signed-in grading to the server.
- Guests grade locally from the cached snapshot. Their answer keys are visibly extractable from the catalogue, IndexedDB or a backup. Published quizzes are low-stakes practice, not secret-key exams. This is documented in [Studio security](STUDIO_SECURITY.md).
- Dexie v6 adds `publishedContent`, `contentSync` and `importHistory`.
- Backups add optional `publications` snapshots. Restore validation checks that a published attempt still matches its retained immutable version. Restored snapshots are not re-activated in discovery.

## Verification

All commands below were run on the local Windows workspace on 2026-12-09. The guest build excluded the local `.env.local` cloud configuration (restored afterwards) and was verified to contain no hosted project reference; the emitted assets have no Supabase URL or key. `VITE_KIDQUILL_EVIDENCE_SYNC=false` unless a fixture supplied intercepted endpoints. No hosted request was made.

| Gate | Result |
| --- | --- |
| `npm run typecheck` | Passed |
| `npm run lint` | Passed |
| `npm run test` | **51 passed in 18 files** |
| `npm run build` | Passed; guest entry **403.79 kB raw / 130.73 kB gzip** |
| `npm run e2e` | **35 / 35 passed** |
| `npm run e2e:study` | **4 / 4 passed** (Chrome, Edge, Firefox, WebKit) |
| `npm run e2e:cloud` | **3 / 3 passed** |
| `npm run e2e:studio` | **12 / 12 passed** (3 specs × Chrome, Edge, Firefox, WebKit) |
| Secret scan | 53 assets, **0 findings** |

Vitest includes the new `tests/integration/publishing.test.ts` (published-only visibility, admin-only writes, version assignment, immutable grading after replacement/archive, daily future invisibility, restore-as-new-version, invalid quiz rejection, import rollback and audit) and `tests/integration/published-backup.test.ts` (guest attempt retention against an archived version and tamper rejection). It also includes CSV parser, template and formula-injection checks.

The Studio fixture runs a disposable isolated PostgreSQL database behind intercepted Supabase HTTP endpoints. Admin and learner identities are explicitly seeded only in that fixture. It exercises import → preview → confirm → publish → guest discovery → signed-in authoritative grading → revision → guest offline replay against the retained version → archive → removal from discovery.

All browser counts above were re-run against the delivered source and guest artifact at the end of this pass; the Studio suite runs against the Vite dev server with the isolated fixture environment.

### Retired AI tests

The Phase 6.4.1 inventory included **193 scenarios** (129 Vitest and 64 browser). Phase 7 retired **102** of them:

| Retired item | Cases | Why |
| --- | ---: | --- |
| `tests/unit/ai.test.ts` | 20 | Provider request shaping, snapshots and generated-question rules no longer exist |
| `tests/unit/gemini.test.ts` | 15 | Gemini discovery, keys, budgets and transport removed |
| `tests/unit/ai-pilot.test.ts` | 17 | Pilot ceilings, ledger and live gate removed |
| `tests/integration/ai-api.test.ts` | 9 | AI broker API removed |
| `tests/integration/ai-settings.test.tsx` | 5 | AI settings/onboarding UI removed |
| `tests/unit/assistance.test.ts` | 14 of 19 | Model/provider cases retired; 5 authored-card and deterministic-exercise cases rewritten and retained |
| `tests/unit/c-output.test.ts` | 2 of 4 | AI-rule cross-checks retired; the 2 GCC C17 curriculum checks retained |
| `tests/ai-browser/ai.spec.ts` | 16 | 4 tests × 4 browser projects |
| `tests/pilot-browser/preview.spec.ts` | 4 | 1 test × 4 browser projects |

The remaining Phase 6.4.1 scenarios are not claimed to be unchanged: the Studio suite expanded from 2 to 3 specs, the assistance browser suite became the study suite, and several assertions changed with the published library. Phase 7's applicable suite is the table above, not a one-to-one continuation of 193.

Historical AI documents are retired in place with a pointer to this report. Their original text remains in the [pre-Phase 7 checkpoint](../artifacts/phase7/checkpoint/kidquill-pre-phase7-20261209-120956.zip), SHA-256 `3E9AA0B25AD244345E63A4C6BA0408395836B6134B239D3FDC466AC960891768`.

## Performance

Measured on the production preview with Lighthouse 13.7.0 and Chrome 158. Guest build; no service worker; cold isolated contexts.

| Metric | Result | Target |
| --- | ---: | ---: |
| Mobile Lighthouse | 98 / 99 / 98 | ≥95 |
| Desktop Lighthouse | 100 | ≥95 |
| Mobile LCP | 2.409 / 2.108 / 2.466 s | ≤2.5 s |
| Desktop LCP | 0.550 s | ≤2.5 s |
| Mobile / desktop CLS | 0.0389 / 0.0240 | ≤0.1 |
| Feedback commit p95 | 21.6 ms | — |
| Feedback paint proxy p95 | 60.6 ms (max 61.7) | ≤100 ms |
| Guest startup JavaScript | 131,014 bytes gzip (measured entry) | <200,000 bytes |
| Signed-in fixture startup JavaScript | 209,318 bytes gzip | <200,000 preferred |

All mandatory thresholds pass. Feedback is click-to-second-frame after the explanation commits, across 20 cold contexts at 390 × 844 with 4× CPU throttling. It is a lab paint proxy, not field INP. The signed-in fixture is still **9,318 bytes** above the preferred total because it loads the separate account SDK, validation types and modes; it makes one intercepted learning-data pull and contacts no hosted identity.

The entry is 1,214 bytes smaller than Phase 6.4.1's 132,228 guest total, and the signed-in fixture is 825 bytes smaller than 210,143.

The final guest build excludes the local `.env.local` cloud configuration and was verified to contain no hosted project reference; `.env.local` was restored unchanged afterwards. It produces `index-BnBZ9PMx.js` at **403.79 kB raw / 130.73 kB gzip** (about 130,730 bytes), **284 bytes below** the entry used for the startup trace. The Lighthouse and feedback traces were not re-run for this text-only change; the measured student entry path and lazy chunk boundaries are otherwise unchanged.

## Migration readiness

Local SQL verification uses PGlite and exercises real roles, RLS and function permissions. It is not a hosted acceptance test. This machine has no `supabase`, `psql`, `pg_dump` or Docker on `PATH`, so the backup and restore runbook could not be rehearsed here.

Before any hosted action, the owner must approve the exact migration, rollout window and first administrator. The required sequence is:

1. Record the hosted project reference, current migration versions, backup/PITR availability and row counts for learning, evidence and Studio tables. The last verified hosted state was 4 applied migrations, 340 keys, 65 sets, 14 readings and 0 admins/users.
2. Create an encrypted off-host `pg_dump --format=custom` backup, verify it with `pg_restore --list`, and record its checksum and timestamp.
3. Rehearse restore on a disposable Supabase project. Confirm Auth identities, managed configuration and grants outside the dump are accounted for separately.
4. Run `supabase migration list --linked` and `supabase db push --linked --dry-run` in a separately linked workspace. Confirm the only pending Phase 7 file is `20261209000100_kidquill_publishing.sql`.
5. Apply only after approval, then verify preserved counts, retained attempts, RLS, student denial on draft tables, catalogue privacy and grading with a separate verified learner.
6. Provision the first administrator only by the exact owner-approved Auth UUID, using the separate SQL in [Studio security](STUDIO_SECURITY.md). Never assign an admin automatically and never change email verification.

The migration is additive and transactional. If it fails before commit it is unapplied. After commit, prefer a reviewed forward migration or frontend rollback that preserves private runs, versions and audit rows. Restore production only as a separately approved incident operation. Never reset the production database.

## Known limits and blockers

- **No hosted Phase 7 changes.** Publishing, daily scheduling, signed-in grading, RLS and audit are verified only against the isolated fixture.
- **No real administrator.** The fixture seeds a role explicitly; no hosted account has been promoted.
- **No hosted backup rehearsal.** Required client tools are absent on this machine.
- Guests can read published answer keys; this is deliberate for offline grading and documented.
- Signed-in quiz submission requires a connection. Offline guest attempts remain local.
- Existing release blockers remain: Phase 5 signed-in hosted acceptance, Phase 2 live email acceptance, human educational card review, a manual screen-reader pass, physical-device audio and field INP.
- No Git repository exists; all changes are on disk. Nothing was pushed or deployed.
- No AI key ever existed, no live AI request ever ran and no AI charge was incurred. The removal does not change that historical fact.

## Evidence

- [Pre-Phase 7 checkpoint](../artifacts/phase7/checkpoint/kidquill-pre-phase7-20261209-120956.zip)
- [Lighthouse mobile 1](../artifacts/phase7/performance/lighthouse-mobile-1.json) · [2](../artifacts/phase7/performance/lighthouse-mobile-2.json) · [3](../artifacts/phase7/performance/lighthouse-mobile-3.json) · [desktop](../artifacts/phase7/performance/lighthouse-desktop.json)
- [Feedback samples](../artifacts/phase7/performance/playwright-metrics.json) · [Startup inventory](../artifacts/phase7/performance/startup-js.json)
- [Studio screenshots](../artifacts/phase7/studio/) · [Studio browser results](../artifacts/phase7/studio-browser.json)
- [Implementation plan](PHASE_7_IMPLEMENTATION_PLAN.md) · [Admin guide](STUDIO_ADMIN_GUIDE.md) · [Publishing guide](QUIZ_PUBLISHING_GUIDE.md) · [Import schema](QUESTION_IMPORT_SCHEMA.md) · [Content versioning](CONTENT_VERSIONING.md) · [Studio security](STUDIO_SECURITY.md)

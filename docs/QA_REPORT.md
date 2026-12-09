# Kidquill QA

## Phase 7 publishing candidate

- **Local candidate verified; no hosted Phase 7 change.** The Gemini, OpenRouter and Ollama code, credential flows, broker routes, generated-question path and their tests were removed. Authored cards, localized hints and deterministic templates remain. See the [Phase 7 report](PHASE_7_REPORT.md).
- **51 / 51 Vitest in 18 files** passed. New coverage exercises published-only catalogue reads, admin-only writes, version assignment, immutable grading after replacement and archive, future daily invisibility, restore-as-new-version, invalid quiz rejection, import rollback without audit leakage, guest backup retention against an archived version, tamper rejection, CSV quoting and formula-prefix defence.
- **35 / 35 student Playwright**, **4 / 4 study**, **3 / 3 account** and **12 / 12 Studio** scenarios passed on the delivered bundle. The Studio suite runs in Chrome, Edge, Firefox and WebKit against an isolated PostgreSQL fixture behind intercepted Supabase endpoints. It covers import preview, explicit confirmation, publishing, guest discovery, signed-in authoritative grading, revision, offline replay of a retained version, archive, removal from discovery and the audit log.
- Final Studio verification hardened two harness issues rather than hiding them: the WebKit route-transition race now waits for the destination list instead of typing into a list that is about to unmount, and `playwright.studio.config.ts` rejects ports such as 4190 that Firefox and WebKit block with "This address is restricted".
- Typecheck, lint and build passed. The guest entry is **403.79 kB raw / 130.73 kB gzip**, contains no hosted project reference, and `.env.local` was restored unchanged after the build. A 53-asset scan found **0 credential findings**.
- [Mobile Lighthouse](../artifacts/phase7/performance/lighthouse-mobile-1.json) scored **98 / 99 / 98**; desktop scored **100**. Maximum mobile LCP was **2.466 s**, desktop LCP **0.550 s**, and CLS **0.0389 / 0.0240**. Feedback p95 was **60.6 ms** paint proxy (**21.6 ms** commit) over 20 cold contexts.
- Guest startup was **131,014 bytes gzip** on the measured `index-D3X35ZXS.js`; the final guest entry `index-BnBZ9PMx.js` is **130.73 kB gzip** (about 130,730 bytes, 284 bytes less), well below the 200,000-byte gate and **1,498 bytes** smaller than Phase 6.4.1. The intercepted signed-in fixture was **209,318 bytes gzip**, 825 bytes smaller but still **9,318 bytes** above the preferred total.
- **102 of the 193 Phase 6.4.1 scenarios were retired**, not silently retained: 82 Vitest and 20 browser cases covering provider transport, discovery, credentials, budgets, pilot ceilings, the AI API/settings UI and generated-question rules. Five assistance cases and two C17 curriculum cases were rewritten and kept. The Studio suite also expanded, so the remaining scenarios are not a one-to-one continuation.
- Daily quizzes default to `Asia/Kolkata`; a schedule is visible only when its configured IANA timezone's local date matches. Published answer keys are readable by guests by design for offline grading; this is documented as low-stakes practice, not a secret-key exam.
- **Blocked:** the hosted migration, backup rehearsal, real first administrator, hosted publishing/grading acceptance, Phase 5 signed-in hosted acceptance and Phase 2 live email acceptance. No hosted database, role or learner record changed. The local machine has no Supabase CLI, `psql`, `pg_dump` or Docker, so the backup/restore runbook could not be rehearsed here.

## Phase 6.4.1 preflight (historical)

The Phase 6 provider work was retired in Phase 7. The entries below record what was preflighted at the time; none of their provider code or live tooling ships now.

- **Preflight complete; live acceptance not run.** No key was supplied and no inference request was made (**0 requests, $0**). The approved envelope (one discovered Flash-Lite, 10 requests, one in flight, 512 output tokens, 30-second deadline, free tier, no paid fallback) is enforced, but the live result remains blocked. See the [preflight report](PHASE_6_4_1_PREFLIGHT_REPORT.md) and [plan](PHASE_6_4_1_LIVE_ACCEPTANCE_PLAN.md).
- **129 / 129 Vitest** passed in 20 files, one more than Phase 6.4. The new case proves the process-wide pilot ceiling survives disconnect and reconnect. The adapter now caps output at **512** tokens, sends no tools/grounding/history/cache fields, and selects only a discovered stable Flash-Lite with no full-Flash/Pro fallback.
- The [Gemini browser suite](../artifacts/phase6.4/browser.json) was rerun against the tightened server and passed **16 / 16** in Chrome, Edge, Firefox and WebKit. The 48 other browser scenarios are unchanged from Phase 6.4, giving a combined inventory of **193** scenarios (129 Vitest + 64 browser).
- Typecheck, lint and build passed; the entry is still **132.23 kB gzip**. The secret scan covered **45 assets with 0 findings**. No client bundle, question bank, lesson, grading path, preference schema or hosted Supabase object changed.
- `npm run ai:live` was invoked without approval and stopped at the gate with exit 2 before starting the server. The harness refuses without a key, project ID, free-tier attestation and approval; it writes a durable ledger before inference and aborts if a key or token appears in its report.
- Live connection, model identity, token usage, latency, charges, Hindi/Hinglish quality and educational comparison are **not measured**. Cancellation/timeout and credential lifecycle remain fixture/browser-covered; a live disconnect is planned but not run.

## Phase 6.4

- **192 scenarios passed**: 128 Vitest and 64 browser scenarios. All 147 Phase 6.3 scenarios are retained; the new suite adds 29 Vitest and 16 browser cases across Chrome, Edge, Firefox and WebKit.
- [Vitest](../artifacts/phase6.4/vitest.json) covers model discovery/filtering/ranking, current opaque key shapes and header-breaking rejection, the bounded non-stored Interactions request, malformed/oversized output, cancellation and network failure without key leakage; API capability and kill switch, connect/status/verify/model/budget/disconnect, authentication, one-in-flight, daily limits, idle and absolute expiry and disconnect cleanup; and the Settings/onboarding UI, persistence of non-secret preferences, workspace-change revocation and absence of runtime capability.
- The [Gemini browser suite](../artifacts/phase6.4/browser.json) passed **16/16** in four browsers. It verifies optional first launch, skip that never repeats, the one-time existing-learner invitation, masked key entry, discovery-based verification, model change, key removal, responsive widths, both themes, zero external requests and authored-card-only assistance that cannot change scoring. Hindi preference persistence and per-feature controls are covered by the settings integration test; Hinglish remains covered by the assistance suite.
- Retained suites passed: [35 student](../artifacts/phase6.4/student.json), [three account](../artifacts/phase6.4/account.json), [two Studio](../artifacts/phase6.4/studio.json), [four pilot](../artifacts/phase6.4/pilot.json) and [four assistance](../artifacts/phase6.4/assistance.json). The student suite used the guest build for its unconfigured-cloud scenario; the performance build used the configured project.
- The production build scanned **45 assets with 0 credential findings**. Client JavaScript contains only the expected `/api/ai/*` broker routes; there is no Gemini SDK, Gemini endpoint, `x-goog-api-key`, `Api-Revision`, `KIDQUILL_AI_` or `server/ai/` marker. The only `AIza` text is the masked-field placeholder.
- [Mobile Lighthouse](../artifacts/phase6.4/performance/lighthouse-mobile-1.json) scored **98 / 98 / 98**; desktop scored **100**. Maximum mobile LCP was **2.462 s**, desktop LCP **0.498 s**, and CLS **0.039 / 0.024**. Feedback p95 was **26.3 ms** published and **24.0 ms** diagnostic across 20 cold contexts.
- Guest startup was **132,228 bytes gzip**; the signed-in fixture was **210,143**, still 10,143 above the preferred total. The optional capability probe was moved 1.2 s past mount and the onboarding chunk is gated on capability, restoring mobile LCP under 2.5 s without changing tests or onboarding.
- No live Gemini key was entered and no inference ran (**0 requests, $0**). Owner approval for key, model, privacy policy, budget and environment is still required, as are hosted credential storage, public availability review, human card review, Phase 5 signed-in hosted acceptance and Phase 2 live email acceptance. See the [local report](PHASE_6_4_LOCAL_REPORT.md).

## Phase 6.3

- **147 scenarios passed**: 99 Vitest, 35 student, three account, two Studio, four pilot-browser and four assistance-browser. All 124 existing scenarios are retained.
- [Vitest](../artifacts/phase6.3/vitest.json) adds 19 assistance cases: the 60-case deterministic set, hint progression and leakage, card tampering and prompt injection, answer consistency, language, similar-question determinism, fixed loopback routing, digest/GGUF/remote rejection, unsafe configuration, missing service, resource failure, malformed and truncated output, concurrency, cancellation, timeout, external-provider isolation and safe fallback.
- The [assistance preview](../artifacts/phase6.3/browser.json) passed in Chrome, Edge, Firefox and WebKit. It walked English and Hinglish hints, checked no answer leak, answered incorrectly, explained the mistake, opened similar unscored practice, verified nine widths without overflow in both themes, and recorded zero external HTTP requests.
- The [offline benchmark](../artifacts/phase6.3/cases.json) built 60 cases (20 per type, 30 per language) with no model and no network.
- The production build contains **no** assistance, Ollama or preview marker in 36 client JavaScript assets. Typecheck, lint and build passed.
- [Mobile Lighthouse](../artifacts/phase6.3/performance/lighthouse-mobile-1.json) scored 99 / 98 / 98; desktop scored 100. Feedback p95 was 25.8 ms published and 23.5 ms diagnostic across 20 cold contexts. Guest startup was 130,177 bytes gzip; the signed-in fixture was 208,089, still 8,089 above the preferred total.
- Live model inference, human card review, student rollout, Phase 5 signed-in hosted acceptance and Phase 2 live email acceptance are not done. See the [local report](PHASE_6_3_LOCAL_REPORT.md).

## Phase 5 hosted acceptance continuation

The [acceptance runbook](PHASE_5_HOSTED_ACCEPTANCE.md) separates hosted read-only checks from pending signed-in workflows. The hosted canonical grader passed 130 complete sessions covering all 340 questions and all 65 sets, with zero mismatches. The deployed deletion endpoint passed origin and missing/invalid authentication checks. The 164-session grading RPC sweep and the revoked-role/deleted-owner claim scenario passed in isolated PostgreSQL. Vitest passed all 80 tests and both Studio browser fixtures passed locally. A student browser test issued a new navigation before the prior quiz had reached results; the test now waits for the results URL before changing topics, and all 35 student browser tests passed on the rerun.

## Phase 6.2

- **123 scenarios passed**: 79 Vitest, 35 student, three account, two Studio and four pilot-browser scenarios. All 102 existing scenarios are retained. Typecheck, lint and production build passed.
- The [local preview](../artifacts/phase6.2/preview.json) passed in Chrome, Edge, Firefox and WebKit. It restored an answered fixture snapshot after reload, switched themes, fit nine widths, and opened curated fallback with zero external HTTP requests. An initial cross-browser assertion expected the abbreviated “C” instead of the existing “C Programming” label; the unchanged interface passed after correcting the assertion.
- Existing suites passed: [35 student](../artifacts/phase6.2/student.json), [three account](../artifacts/phase6.2/account.json), and [two Studio](../artifacts/phase6.2/studio.json). Student tests used the guest build for the unconfigured-cloud scenario. RLS, sync, and deletion run against fixtures.
- The [production browser matrix](../artifacts/phase6.2/browsers/matrix.json) passed across Chrome, Edge, Firefox and WebKit in both themes at all nine widths and landscape, with keyboard/touch, session reload and 200% Chromium zoom.
- The [pilot tests](../artifacts/phase6.2/vitest.json) exercise exact model/key/budget gating, endpoint privacy, zero-cost enforcement, single concurrency, the request cap, error redaction, fallback and snapshot restoration. Fixed GCC C17 source independently evaluates the 100 seeded proposals in addition to the 25 template cases and the existing published corpus.
- The production scan covered 41 assets with no privileged credential findings. There was no pilot HTML or OpenRouter adapter/credential marker in the production JavaScript. The [provider report](PHASE_6_2_PROVIDER_REPORT.md) records the blocked live run.

## Phase 6.1

The [local report](PHASE_6_LOCAL_REPORT.md) links 102 passing scenarios: 62 Vitest, 35 student browser, three account fixtures and two Studio fixtures. The AI fixture tests cover missing credentials, unsupported model metadata, normalized auth/quota failures, cancellation and timeout, malformed or oversized response, invalid options and answers, unsafe payloads, curriculum limits, duplicates and curated fallback. Independent C17 fixtures check the five template rules. The four-browser student matrix passed in both themes and at 200% Chromium zoom.

AI storage, hosted authorization, atomic usage reservations and provider billing have no acceptance results in this stage. Existing account isolation and deletion tests still cover the existing learning records.

## Phase 4.1 and Phase 5

See the [local implementation and verification report](PHASE_5_LOCAL_REPORT.md), the [hosted readiness package](PHASE_4_1_HOSTED_READINESS.md), and [Studio security](ADMIN_SECURITY.md). Studio browser verification uses a disposable local PostgreSQL database behind intercepted Supabase HTTP endpoints, with roles deliberately seeded only in that fixture.

| Check | Result |
| --- | --- |
| TypeScript, ESLint, production build | Passed |
| [Vitest](../artifacts/phase5/vitest.json) | 14 files, 41 tests passed, including C17 execution and isolated PostgreSQL |
| [Student Playwright](../artifacts/phase5/playwright.json) | 35 passed, including offline adaptivity, revision, both themes at nine widths and the Studio cache boundary |
| [Account fixtures](../artifacts/phase5/cloud-browser.json) | 3 passed |
| [Studio/evidence fixtures](../artifacts/phase5/studio-browser.json) | 2 passed, including authorization, editing, approval/export, reports, editor widths and offline evidence recovery |
| [Browser matrix](../artifacts/phase5/browsers/matrix.json) | Chrome, Edge, Firefox and WebKit in both themes; 320/360/390/430/768/1024/1366/1440/1920 px, landscape, keyboard, touch, reload and 200% zoom passed |
| [Production secret scan](../artifacts/phase5/frontend-secret-scan.json) | 41 assets, no findings |
| [Performance](PERFORMANCE.md#phase-41-and-phase-5-local-regression) | Mobile Lighthouse 99 median, desktop 100, LCP ≤2.281 s, CLS ≤0.039, feedback 26.2/24.9 ms p95, 130,173 bytes gzip guest startup |

The final suite has 81 scenarios, retaining the 72-scenario Phase 4 baseline. One earlier browser-matrix pass timed out on a WebKit tap; the unchanged rerun and final matrix passed, and both JSON reports are retained. Evidence synchronization was hardened to recheck its queue while offline after the Studio fixture exposed a missed-`online`-event flake; two consecutive Studio reruns passed. The automated suites did not contact hosted Auth or data services. Separately, the owner-authorized hosted rollout applied the two reviewed migrations to `xjnjusihusezvrkskvle`:

| Hosted check (2026-12-08) | Result |
| --- | --- |
| Reviewed file digests before apply | Both matched the published SHA-256 |
| Reviewed verify file | 340 keys, 340 version-1 keys, 65 sets, 14 readings, 0 admins |
| Disposable-account RLS/evidence/deletion assertions | **20/20 passed** |
| Security and performance advisors | 0 errors; five intentional private-RLS notices, six intentional definer notices, three informational unindexed Studio foreign keys |
| Cleanup | 0 users, 0 learning, 0 evidence, 0 admins; temporary results table dropped |

No administrator was assigned and `VITE_KIDQUILL_EVIDENCE_SYNC` stayed false. See the [apply log](../artifacts/phase5/hosted-migration-apply.json) and [acceptance record](../artifacts/phase5/hosted-acceptance.json).

## Phase 4 local regression

The previous 58 scenarios remain in the suite. Progress assertions now verify first-answer estimates instead of the old latest-answer mastery label. New coverage exercises deterministic and undersized plans, difficulty thresholds, stable distractors, UTC revision boundaries, persistence, backup validation, workspace isolation, and the append-only evidence migration in isolated PostgreSQL.

| Check | Result |
| --- | --- |
| TypeScript, ESLint, production build | Passed |
| [Vitest](../artifacts/phase4/vitest.json) | 35 passed, including 40 C17 output questions and 14 worked lesson examples |
| [Production Playwright](../artifacts/phase4/playwright.json) | 34 passed, including offline diagnostic, revision and populated progress |
| [Local account browser fixtures](../artifacts/phase4/cloud-browser.json) | 3 passed |
| [Browser matrix](../artifacts/phase4/browsers/matrix.json) | Passed in Chrome, Edge, Firefox and WebKit, light and dark, at 320/360/390/430/768/1024/1366/1440/1920 px and 844 px landscape; 200% zoom in Chromium |

Browser tests verified keyboard navigation, accessible controls and feedback states, reduced motion and no page overflow for long content. The configured build scan found no privileged credential patterns. Tests did not contact the hosted service for Phase 4 acceptance.

See [Phase 4 local evidence](PHASE_4_LOCAL_REPORT.md) for the final quality gates, browser matrix and screenshots.

## Phase 2 completion and QA

**Status:** Implemented locally and deployed to the owner-approved temporary Supabase acceptance project. Mandatory hosted email acceptance is still open.

See the [Phase 2 final acceptance report](PHASE_2_FINAL_ACCEPTANCE.md) for the current evidence and owner configuration. The [Phase 2.3 hosted report](PHASE_2_3_HOSTED_ACCEPTANCE.md) records the migration and deployment. The sections below describe the original Phase 2 local checkpoint.

## Verified starting point and checkpoint

Before editing, the fresh CodeQuiz baseline passed type checking, lint, build, **12 Vitest and 28 Playwright tests**. It already contained 320 C questions and 37 executable output checks. The [source checkpoint](../artifacts/kidquill-baseline/source-before-rebrand.tar.gz) includes the original source, configs, lockfile, docs and `dist/`; SHA-256 `e9f01b760410f7ca7a0857fae6c33b68fe5144689d7b41d6d53c6018f5c54962`. It does not contain user browser data or secrets.

Used the connected browser at the same production preview origin before and after the rebrand. The rebranded app displayed the existing fundamentals session at **1/6 answered**, without a restore or storage reset. New [guest account](../artifacts/screenshots/mobile/dark/account.png), [overview](../artifacts/screenshots/desktop/light/overview.png), and [fixture-only synced account](../artifacts/kidquill-browser/account-synced.png) screenshots are available alongside the [baseline screenshots](../artifacts/kidquill-baseline/screenshots/).

## What changed

| Area | Files |
| --- | --- |
| Rebrand | `index.html`, `public/icon.svg`, `public/icons/`, `public/manifest.webmanifest`, `src/components/`, `src/features/dashboard/`, `src/features/settings/` |
| Account UI and client | `src/features/account/`, `src/services/cloud/`, `src/app/App.tsx`, `.env.example` |
| Local replication | `src/services/database/`, `src/stores/settings.ts`, `src/services/backup/` |
| Database, seed and delete function | `supabase/migrations/`, `supabase/functions/delete-account/`, `supabase/config.toml` |
| Reproducible checks | `scripts/isolated-postgres.ts`, `scripts/generate-cloud-types.ts`, `tests/integration/`, `tests/cloud-browser/`, and the Playwright configs |

Two additive migrations were applied to disposable PGlite only: the protected schema, RLS, read grants and write RPC, followed by the versioned snapshots of 320 answer keys and published set sequences. The generated types came from that schema. The existing cloud project ref, region, migration history, permissions and data have not been verified. No remote rollback is required.

## Test results

| Check | Result |
| --- | --- |
| TypeScript, ESLint, production build, schema type generation | Passed |
| Vitest | [20 passed](../artifacts/test-reports/vitest.json), including GCC C17 and isolated PostgreSQL permissions |
| Production Playwright | [29 passed](../artifacts/test-reports/playwright.json), including both themes at all nine widths and offline reload |
| Account Playwright | [3 passed](../artifacts/test-reports/cloud-browser.json), against local HTTP fixtures |
| Browser compatibility | [Matrix](../artifacts/phase2-browser/matrix.json): Chrome, Edge, Firefox, WebKit, touch/keyboard, reduced motion, aria snapshots and 200% Chromium zoom |
| Performance | [Baseline and current comparison](PERFORMANCE.md) |

SQL tests use anonymous, Student A, Student B and admin identities. They deny cross-account reads and writes, direct grade updates, student role assignment and access to the private answer keys. Admin status does not bypass student privacy. Replay preserves revisions, divergent attempts conflict, and stale bookmark updates cannot undo tombstones. The deletion handler checks caller identity, origin and confirmation. The fixture tests exercise PKCE recovery, optional Google UI visibility, confirmation before guest transfer, idempotence, a second browser context, offline synchronization, account switching and account deletion UI. SMTP, Google OAuth and the hosted Edge Function were not exercised against a real Supabase project.

The Windows GCC output fixture hit its previous 15-second execution limit twice during this phase. The authored snippets and expected output stayed unchanged; the check still bounds compile, execution and output size. All 37 outputs passed with the adjusted Windows launch limit.

## Remaining acceptance and owner inputs

- Supply the exact Kidquill project reference, project URL and **publishable key**, plus approved read-only schema/migration access or an exported inventory. Do not send a service-role key in chat.
- Confirm an approved **isolated** Supabase test environment and application origin. Configure and verify email confirmation, recovery, optional Google OAuth and the server-only deletion function there. Then verify RLS and cross-device sync through the actual PostgREST gateway.
- No manual screen-reader speech audit, physical-device audio check or field INP sample was collected. Playwright WebKit is not physical Safari. If a cached account session expires before a cold offline reopen, the browser may need to reconnect before it can open that account namespace; guest practice remains available and pending account records are retained.
- The [database runbook](DATABASE.md) documents approval, migration, and non-destructive rollback. Phase 3 remains gated on hosted Phase 2 acceptance.

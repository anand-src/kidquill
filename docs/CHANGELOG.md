# Changelog

## Kidquill v1.2.1 — Authentication, student profile and onboarding

- Added dedicated passwordless routes for sign-up, sign-in, email verification and optional welcome onboarding, sharing the existing Supabase OTP service. Sign-in requests never create accounts, and both flows return generic public messages to limit account enumeration.
- Added explicit Sign in and Sign up actions for guests in the desktop and mobile header, a stable placeholder while a stored session is restored, and an accessible profile menu (profile, settings, sync status, sign out) for signed-in students.
- Rebuilt the account page as a student profile: initials avatar, verified email, editable display name stored in Supabase user metadata and never used for authorization, human-readable learning-sync states, guest transfer with explicit consent, preference links, privacy and data actions, and session controls.
- Added optional onboarding persisted in account metadata (no migration), intended-destination preservation across authentication, dismissible non-intrusive account prompts, and unchanged guest learning.
- Preserved the Direction D design system, the Kidquill logo, light/dark/system themes, administrator authentication, private admin routes, Brevo SMTP configuration and offline learning behavior.
- Verified typecheck, lint, 75 Vitest, 37 student Playwright scenarios, the Chrome Studio suite, the production build and the secret scan. Lighthouse: desktop 100 (LCP 0.63 s); mobile 91/95/96 with LCP 2.79–2.81 s, so the mobile performance score passed but the 2.5 s LCP budget did not on this machine. The intermittent Studio sync scenario failed twice under full-suite load and passed in isolation and in the latest full run; it is not claimed as fixed.

## Kidquill v1.1.0 — Premium UI/UX redesign

- Adopted the **Quiet Focus** direction after comparing it with a playful learning path and an editorial reading layout: low-noise chrome, one indigo accent reserved for action and status, hairline borders and a monochrome surface ladder informed by Linear and Vercel Geist, with Brilliant's single-submission quiz flow and Duolingo's bite-sized path structure kept in a restrained form.
- Rebuilt the token layer (`tokens.css`): a three-step surface ladder, soft elevation scale, focus ring, overlay, skeleton colours and progress gradient for light and dark themes. No component introduces an ad-hoc colour.
- Upgraded the shared UI layer (`global.css`): tighter display tracking, 48 px navigation targets, active-route indicator, sticky translucent top bar, layered card elevation, refined answer/feedback states, scrollbars, selection colour, dialog backdrop blur, skeleton loaders, `prefers-contrast`, `forced-colors` support and a single reduced-motion switch that honours both the OS setting and the in-app preference.
- Added keyboard fast paths to the quiz (number keys answer, Enter checks or continues) with a visible shortcut hint, and an accuracy ring on the results emblem.
- Admin Studio: Linear-shaped sidebar with active indicator, denser tables, consistent form controls and focus rings, plus a guided five-step quiz builder (information, questions, rules, preview, review) that keeps the existing validation and publication lifecycle. The question bank is searchable, supports multi-select addition, inline question editing and keyboard-accessible reordering; raw JSON moved under Advanced settings.
- Replaced text-only route loading with shape-stable skeleton states.
- Verified `npm run typecheck`, `npm run lint`, **71 Vitest** and **35 student Playwright** scenarios (320, 360, 390, 430, 768, 1024, 1366, 1440 and 1920 px in both themes), a production build and the repository secret scan (**0** findings). Lighthouse in isolated headless Chromium: **mobile 99/100/100/100**, LCP **2.265 s**, CLS **0.039**, TBT **46 ms**; **desktop 100/100/100/100**, LCP **0.54 s**, CLS **0.024**. Lighthouse TBT is an INP proxy, not field INP. Studio browser suites (`e2e:studio`) were not run because they require the hosted fixture.

## Phase 7.1 — Production backend readiness and release preparation

- Removed the student-facing “Beyond these lessons … Not yet available” coming-soon block and corrected Learn copy from “All languages” to “All courses”, keeping the v1.0 interface C-only while preserving the extensible course model.
- Added a Privacy section to Settings covering local guest data, optional signed-in sync, no advertising trackers, no AI requests and account-deletion guidance.
- Added release configuration: `vercel.json` with security and cache headers, `.vercelignore`, `.nvmrc`, Node engine metadata, repository secret scanning, isolated migration checking and release-header verification.
- Completed a read-only hosted inspection of `xjnjusihusezvrkskvle`: PostgreSQL 17.12, 12 MB, four applied migrations, 340 question keys/versions, 65 practice sets, 14 readings, zero Auth users, zero Studio versions and zero admin roles. No hosted data, migration, role or setting changed.
- Reviewed the pending Phase 7 migration and added preflight, post-migration verification, first-administrator and forward-disable runbooks. Tool installation, backup creation and restore rehearsal remain blocked on owner approval and missing local client tools.
- Public email registration remains blocked: the default Supabase mailer cannot deliver to public addresses. [Email delivery](EMAIL_DELIVERY.md) compares zero-cost SMTP options and recommends a verified domain or a guest-first beta with restricted administration.
- Final release-candidate checks pass: **51 Vitest + 54 browser scenarios** (35 student, 12 Studio, 4 study, 3 account); mobile Lighthouse **99/100/100/100** with a **2.264 s** maximum LCP, desktop **100**; feedback p95 **37.5 ms**; guest startup **130.7 kB gzip** and signed-in fixture **209,358 bytes**. Both secret scans found **0** issues and the header/CSP check passed.
- See the [Phase 7.1 report](PHASE_7_1_REPORT.md) and [deployment guide](DEPLOYMENT.md).

## Phase 7 — Studio publishing candidate

- Removed the Gemini, OpenRouter and Ollama integrations, broker, provider configuration, credential handling, invitations and live-run tooling. Authored hint cards, localized guidance and deterministic template exercises remain available on device.
- Added quiz and daily-schedule authoring, ordered snapshots, draft-only JSON/CSV import, database audit records and published library delivery.
- Added version-pinned signed-in grading and local snapshot retention, including guest backups for published attempts. The bundled C curriculum and existing learning data remain in place.
- Empty Studio sections now say `No … yet.` instead of claiming a filter mismatch, and published quiz cards use correct singular/plural question counts.
- Verified **51 Vitest**, **35 student Playwright**, **12 Studio**, **4 study** and **3 account** scenarios; mobile Lighthouse 98/99/98, desktop 100, maximum mobile LCP 2.466 s, feedback p95 60.6 ms, and a guest entry of **403.79 kB raw / 130.73 kB gzip** (131,014-byte measured startup).
- Hosted rollout and acceptance are pending owner approval. See the [Phase 7 report](PHASE_7_REPORT.md).

## Kidquill — Phase 6.4.1 preflight (historical)

> The Phase 6 provider code, tooling and tests were removed in Phase 7. These entries are retained as history. Authored assistance and deterministic exercises remain.

- Tightened Gemini assistance to the owner's pilot envelope: **512** output tokens, a process-wide **10**-request ceiling that reconnecting cannot reset, and a stable **Flash-Lite** selected only from runtime discovery with no full-Flash/Pro fallback.
- Added `npm run ai:live`, an approval-gated discovery preflight and bounded live harness. It requires a key from an owner-restricted file/environment, a dedicated project ID and a free-tier attestation; it writes a durable request ledger before inference, locks against concurrent runs, removes the session in `finally`, and refuses to write a report containing the key or token.
- Re-verified **129 Vitest** and the **16**-case four-browser Gemini suite. Typecheck, lint, build and the 45-asset secret scan passed. No client or learning surface changed.
- **No live Gemini request was made (0 requests, $0).** The key, project and free-tier attestations were not supplied, so the live acceptance is still blocked. See the [preflight report](PHASE_6_4_1_PREFLIGHT_REPORT.md).

## Kidquill — Phase 6.4 local

- Added optional Google Gemini BYOK assistance behind the Phase 6.3 contract: runtime model discovery, stable Flash/Flash-Lite selection, an Interactions API adapter with structured output, and exact authored-card validation.
- Added an isolated in-memory server session vault with opaque tokens, idle/absolute expiry, one request in flight, bounded tokens and timeouts, daily limits, connect rate limiting and a kill switch. Keys never enter localStorage, IndexedDB, bundles, backups, logs or error bodies.
- Added a compact skippable first-run invitation (also shown once to existing learners), Settings → AI Integration with real connection status, masked key entry, test/replace/remove, model and limit selection, English/Hindi/Hinglish and per-feature controls.
- Moved the optional capability probe past first paint and gated the onboarding chunk on runtime capability; mobile LCP returned below 2.5 s without changing onboarding behaviour.
- Verified 128 Vitest and 64 browser scenarios (192 total, four browsers), 45 assets with no credential findings, mobile Lighthouse 98/98/98, desktop 100, max mobile LCP 2.462 s, feedback p95 26.3/24.0 ms and 132,228-byte guest startup.
- No live Gemini request was made (0 requests, $0). Live pilot, hosted credential storage, public availability, human card review and the existing Phase 5/Phase 2 hosted blockers remain open.

## Kidquill — Phase 6.3 local

- Added optional, provider-independent learning assistance: bilingual authored cards, three-level hints, mistake and simplified explanations, lesson walk-throughs and deterministic similar practice.
- Added strict version-1 response validation that accepts only a byte-equal prepared card and falls back to authored content on every failure.
- Added a local-only Ollama adapter with fixed loopback origin, digest/GGUF/remote checks, JSON-schema output, streaming caps, one request in flight, deadline and cancellation.
- Added a 60-case offline benchmark, an approval-gated live runner, a review rubric and a development-only preview. No model was loaded; live inference, human review and student rollout remain blocked.
- Verified 99 Vitest and 48 browser scenarios (147 total), the four-browser preview, both themes at nine widths, Lighthouse 99/98/98 mobile and 100 desktop, 25.8 ms feedback p95 and a 130,177-byte guest startup with no assistance code in the client bundle.

## Kidquill — Phase 6.1 local

- Added a bounded, provider-independent personal practice engine using Phase 4 evidence and a curated fallback.
- Added independent C17 checks for parameterized numeric exercises and a server-side OpenRouter adapter verified with mocked transport.
- No AI dependencies enter the student bundle. Live inference, OAuth registration and hosted acceptance are pending.

## Kidquill — Phase 4.1 and Phase 5 local

- Added an opt-in evidence replica and private versioned grader, preserving the existing cloud protocol and the four supplemental set sequences.
- Evidence synchronization now rechecks the queue every five seconds while offline, so a missed browser `online` event cannot leave pending records stopped indefinitely.
- Added role-gated Kidquill Studio, structured editors, working-version review, draft import and approved build-time exports, plus student question reports.
- Added hosted migration, verification, bootstrap and forward-rollback packages.
- On 2026-12-08 the owner authorized the two reviewed migrations. Both were digest-checked and applied in order to `xjnjusihusezvrkskvle`; the verify file passed with 340 keys, 65 sets and 14 readings, 20/20 disposable RLS/evidence/deletion assertions passed, and advisors returned no errors. No administrator was assigned and no deployment occurred.
- Verified 41 Vitest, 35 student Playwright, 3 account-fixture and 2 Studio-fixture scenarios, the four-browser matrix and the production performance gates on the final build.

## Kidquill — Phase 4 local

- Added deterministic personalized practice, hint-weighted first-answer mastery, explainable misconception signals, and offline spaced revision.
- Added structures and file-handling practice: 20 questions across four sets. Kept the 14 readings, original 320 IDs, and 61 existing set sequences.
- Added learning recommendations to Overview and first-answer estimates to Progress. Updated v1 backups to carry revision postponements and available evidence.
- Prepared a versioned AI context and an isolated, undeployed Supabase evidence contract. The existing hosted quiz synchronization path remains available.

## Kidquill — master PRD Phase 2

- Rebranded app, install manifest, icon, navigation, metadata and download filename without moving existing guest records.
- Added optional Supabase email account flows, conditional Google sign-in, scoped account replicas, deliberate guest transfer, incremental sync and self-delete.
- Added isolated migration/RLS tests, browser account fixtures, and owner setup and rollback instructions.
- Production connection and provider acceptance remain pending. No hosted project was modified or deployed.

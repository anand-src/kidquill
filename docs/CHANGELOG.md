# Changelog

## Kidquill v1.5.1 profile and content reliability

- Added a required one-time student profile: display name and unique username, with a review step, automatic leaderboard enrollment and a `/profile-setup` route. Existing complete profiles are not prompted again.
- Retired the manual leaderboard opt-in and the display-name/statistics hide toggles from the UI. Existing accounts keep their stored visibility and leaderboard choice until they acknowledge the updated public-profile disclosure; new accounts join automatically. Emails and private records remain private.
- Redesigned the account menu as a spacious desktop popover and a mobile bottom sheet with focus containment, Escape, outside-click and focus restoration.
- Rebuilt the Account page around a profile header, learning identity, photo, sync, preferences and account/data sections.
- Added Storage-backed profile photos with owner-folder RLS, 2 MB image-only buckets, browser-side square crop/re-encode to metadata-free JPEG, replace and remove.
- Added a server-authoritative question inventory so Home, Practice and Learn counts include questions learners can open in published quizzes once, exclude drafts/archives and never double-count quiz placements.
- Made Studio publication progress explicit (stepper, schedule state labels, next-action guidance) for courses and Daily Quizzes.
- Upgraded Zod to 4.6.7 to clear the high-severity constrained-collection advisory; all schema consumers were migrated and tested.

## Kidquill v1.5.0 authentication — full-page auth experience (2026-12-11)

- Replaced the compact email-only auth pages with full-page Sign in, Sign up, Verify email, Forgot password and Reset password routes, styled as a standalone dark premium card that follows the Stitch tokens.
- Sign up now collects name, email, password and confirmation; passwords are validated (length, letter + number, match) and the display name is stored as account metadata. Sign in uses email + password, with Google sign-in when the provider is configured.
- First-time signups still require Supabase email verification; the verify screen has mobile OTP boxes, a resend cooldown, masked email and change-email/back links. Forgot password sends a recovery code/link and Reset password requires a recovery session.
- The guest profile menu now offers Sign in and Create an account as full-page actions, with Saved, Achievements and Settings below. Guest practice, Account sync, Studio auth separation and all quiz/XP systems are unchanged.
- Requires Supabase dashboard settings (confirm email, optional Google provider, redirect URLs); see [release notes](RELEASE_V1_5_0.md).

## Kidquill v1.5.0 UI integration — Stitch design system (2026-12-11)

- Integrated the supplied Stitch HTML as one shared charcoal/blue token system rather than new documents: updated `tokens.css`, added a scoped layer to `global.css`, and restyled every student surface without changing routes, stores, services, grading or XP rules.
- Redesigned Home around immediate practice with real data: greeting, dynamic C/Python bank cards, unfinished-quiz resume, Daily Challenge, six practice modes, performance summary, lazy weekly leaderboard preview and recent activity.
- Switched code highlighting to Shiki's VS Code Dark+ theme, aligned the quiz workspace with the reference, and kept every interactive element wired to its real action.
- Removed the duplicate Home Quick Quiz card, the broken `/node_modules/...` font preload and the Home entrance fade. Question banks now load at idle with reserved card space so the deferred load does not shift layout.
- Kept Inter Variable and JetBrains Mono Variable because the reference families are not bundled or licensed in the repository.
- See [release notes](RELEASE_V1_5_0.md) for verification, performance and remaining deployment steps.

## Kidquill v1.5.0 — Quiz First

- Replaced the student lesson roadmap and reader with a quiz-first homepage and Practice. Archived lessons, objective records and canonical quiz mappings remain available internally.
- Added scoped quiz configuration, five-question quick quizzes, adaptive practice, mistake review, due revision and reload-safe personal mock tests.
- Improved answer selection and confirmation, code copying, explanations, results review, saved filters and quiz-based Progress.
- Made Question Bank and Practice Sets more prominent in Studio and moved lesson management into Archived Content. Existing rewards, grants, published quiz versions and privacy rules remain in use.
- See [release notes](RELEASE_V1_5_0.md) for compatibility, deployment prerequisites and verification.

## Kidquill v1.4.0 — Learn, Earn & Compete (2026-12-11)

- Added the server-authoritative gamification release: unique public usernames, learner profiles, verified competitive XP, ten fixed levels plus endless post-master levels, IST daily goals and streaks, weekly/monthly/all-time and C/Python leaderboards, fifteen achievements, public profiles with privacy controls and Studio moderation.
- Added an append-only XP ledger with idempotency keys, normalized per-day question evidence, shared-rank leaderboard queries with bounded pagination, and rewards wired into the existing canonical, adaptive and published grading paths. Client-supplied difficulty, correctness, timestamps and points are never trusted.
- Added opt-in leaderboard participation and public profiles. Existing accounts stay unlisted until they join; usernames are the minimum public identity and email addresses, account UUIDs and private history are never published. Account deletion cascades through profiles, XP, daily activity and achievements.
- Added a versioned difficulty registry and frozen course inventories generated from the real curriculum, so published question versions and legacy bank questions resolve trusted difficulty without a client value.
- Added the Studio Gamification section for participant search, period/course filters, hide/suspend/restore moderation, audited XP corrections and deterministic weekly finalization.
- Preserved the existing C and Python content, authentication, Studio authorization, offline learning, backup/restore and the v1.3 RPC signatures. Existing local practice XP is untouched and is now labelled separately from verified competitive XP.
- Verified `npm run typecheck`, `npm run lint`, **152 Vitest in 39 files**, **55 student Playwright scenarios**, **44 Studio Playwright scenarios across Chrome, Edge, Firefox and WebKit**, the production build, and the isolated PostgreSQL migration harness. Hosted migration and deployment require owner approval; see [Release v1.4.0](RELEASE_V1_4_0.md).

## Kidquill v1.3.0 — Multi-language release (2026-12-10)

- Shipped the complete **Python Programming** course: 20 lessons across 6 sections, 100 verified questions (70 beginner / 25 intermediate / 5 advanced), 20 lesson practice sets, 6 section revision sets and a 20-question final assessment. C remains complete at 340 questions, 65 practice sets and 14 lessons: **440 questions, 92 practice sets and 34 lessons** in total.
- Registered Python in the canonical course registry with lazy question-bank and lesson loading, a persisted course switcher, language-aware lesson routes, topic practice, revision and assessment entry points, dashboard recommendations, personalized practice, progress, saved-content filters and backup restore.
- Added Python syntax highlighting (lazy Shiki grammar), code copying and original SVG language marks; fixed C-only links, references and roadmap text leaking into Python surfaces.
- Added server-side canonical Python grading and reading objectives through the additive multi-language evidence migration, plus a generated Python content seed (100 keys, 100 versions, 20 objective rows, 20 lesson sets) whose conflict checks now compare answers, options, versions, topics, objectives and set membership. Mixed languages, unknown versions and manipulated arrays are rejected; replay deduplication and account isolation are preserved.
- Completed Studio language and dependent topic filters for all language-aware content kinds, with language-aware editor selectors.
- Fixed 320–360 px header overflow and lesson-heading focus after lazy content resolves.
- Verified `npm run typecheck`, `npm run lint`, **93 Vitest in 32 files**, **39 student Playwright scenarios** at 320–1920 px in both themes, the production build, migration/schema check (**440 keys, 440 versions, 85 sets, 34 readings**), Phase 5 grading (164 sets, 1360 attempts), the release-header check and the repository secret scan (0 findings). Mobile LCP on the local production preview at 390 px measured **340 ms**; Lighthouse is not installed in this environment, so no throttled Lighthouse score is claimed.
- Applied to the hosted Supabase project after reconciling the Phase 7 ledger: all 100 Python keys, versions, 20 objective rows and 20 lesson sets were verified against the TypeScript bank, with C content, learner rows, RLS policies and ACLs unchanged. The release is live at https://learn-kidquill.vercel.app. See [Release v1.3.0](RELEASE_V1_3_0.md).

## Unreleased — release preparation follow-up (2026-12-10)

- Reconciled the release documentation with the real repository and hosted state: `anand-src/kidquill` on `master` at `0bcc7e6`, `package.json` `1.1.0`, three confirmed email accounts, six learner rows, one administrator role, and the Phase 7 schema applied even though the migration ledger still lists only four versions.
- Added `supabase/operations/phase7-ledger-reconcile.sql`, which records the `20261209000100` row only after proving every Phase 7 object exists and fails closed otherwise. It is not executed.
- Fixed two defects in `scripts/verify-release-headers.mjs`: the `.*` wildcard was escaped in the site's own header matcher, and the asset check rejected Vite's absolute `/assets/…` URLs. The Vercel configuration was not weakened.
- Removed the dead `.ai-*` stylesheet block left from the retired AI panel (36,190 → 32,740 raw CSS bytes, 8,880 → 8,320 gzip). No component referenced those classes.
- Added `.opencode/` to `.gitignore` so local agent tooling stays untracked.
- Re-measured the v1.1.0 guest build: **98/100/100/100** mobile, **100/100/100/100** desktop, mobile LCP **2.409–2.458 s**, desktop LCP **0.563 s**, CLS **0.0389** / **0.0239**, TBT **0–9 ms**, guest entry **131.47 kB gzip**. The earlier v1.1.0 changelog figure of 2.265 s was not reproducible here; one contended run reached 2.525 s, so the 2.5 s budget is now close.
- Re-verified **71 Vitest in 25 files**, **35 guest Playwright** scenarios, the isolated 5-migration check, 57 scanned build assets with 0 secret findings, and the repository secret scan with 0 findings.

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

# Kidquill v1.5.0 — Quiz First

## Stitch UI integration (v1.5.0)

The supplied Google Stitch HTML was treated as the visual reference, not as production code. Its screens were translated into the existing React/TypeScript components; no complete HTML document, Tailwind CDN, simulated navigation, fake synchronization, hardcoded quiz answer or embedded base64 illustration was imported. Every interactive element keeps its real route, store and service.

### Design system

- **One token source.** `src/styles/tokens.css` now carries the Stitch charcoal/blue palette for light and dark themes, the 4/8/12/16/24/32 spacing scale, 10–24 px radii, restrained elevation, syntax colours and semantic aliases. Existing token names were preserved so every student screen adopts the language without a second style system.
- **Typography.** Inter Variable (UI and headings) and JetBrains Mono Variable (code) remain self-hosted WOFF2 faces. The reference's Iosevka Charon, Instrument Sans and Iosevka Charon Mono are not bundled or licensed in this repository, so they were not requested from an external font host.
- **Surfaces.** `src/styles/global.css` contains one scoped integration layer for the header, buttons, cards, Home, Practice, the quiz workspace, results, leaderboard, saved questions, account, settings and authentication. Admin Studio keeps its own stylesheet, workflows and authorization.
- **Code.** Code blocks use Shiki's VS Code Dark+ theme to match the reference syntax palette, and still load lazily per language.
- **Motion.** Existing `prefers-reduced-motion` and in-app motion switches are preserved; the reference's long entrance animations were not adopted.

### Home and navigation

Home follows the Stitch hierarchy using real values only: greeting, C and Python question-bank cards with dynamic counts, unfinished-quiz resume, Daily Challenge, the six practice modes, a performance summary, the lazy weekly leaderboard preview and recent quiz activity when it exists.

Primary navigation remains Home, Practice, Leaderboard and Progress. Saved Questions, Achievements, Account and Settings remain in the profile menu, with a Saved shortcut on desktop and Profile in the mobile bar. There is one profile access point per layout. No Learn tab, lesson roadmap or AI widget was reintroduced.

### Removed in this integration

- The duplicate “Recommended: Quick Quiz” Home card; the practice-mode grid already exposes Quick Quiz.
- The broken font preload pointing at `/node_modules/...`, which is not served in production.
- The Home entrance fade, so the largest text is painted immediately.

## Full-page authentication (v1.5.0)

The student auth flow now uses dedicated pages: `/sign-in`, `/sign-up`, `/verify-email`, `/forgot-password` and `/reset-password`. Clean URLs are rewritten to the student hash router (the same pattern as `/practice`). The pages share a standalone dark auth surface built from the Stitch tokens: centered card, brand, Google button when configured, icon-led fields, show/hide password, inline validation, OTP entry with resend cooldown, and recovery states. The guest profile menu links into these pages and keeps Saved, Achievements and Settings below the two primary actions.

Behaviour:

- **Sign up:** name, email, password and confirmation → Supabase `signUp` with `display_name` metadata → email verification → session → intended destination or the app. Before signup the app checks the public Auth settings for mandatory confirmation. It also signs out an unexpected immediate signup session. Supabase **Confirm email** is the server-side enforcement.
- **Sign in:** email + password (`signInWithPassword`). An unconfirmed account is routed to verification instead of a dead end.
- **Google:** `signInWithOAuth` with the existing callback; the button appears only when `VITE_SUPABASE_GOOGLE_ENABLED=true`.
- **Forgot / reset:** use the email already on the account. `resetPasswordForEmail` and then `updateUser({ password })` in a verified recovery session add or replace the password on the same Supabase user. Existing OTP-only learners can also continue to use the email-code form on Account; it cannot create a user. Recovery changes the credential for that identity without moving any learning data.
- Student and Studio use separate browser session keys and PKCE verifier stores. Studio also requires its server-side administrator role. Google identity linking for a verified matching email is handled by Supabase; the app does not match or merge accounts itself.

### Auth release gate and owner checklist

Read-only audit of project `xjnjusihusezvrkskvle`: email and signups enabled, email auto-confirm off, Google enabled server-side (the client flag still controls whether the button renders), Brevo custom SMTP enabled on port **587**, email sends capped at **30/hour**, same-user email cooldown **60 seconds**. The built-in Supabase mailer's team-only restriction and two-per-hour quota apply when falling back to that built-in service. Brevo's account status and recipient restrictions, template contents, and actual delivery still require acceptance.

1. **Stage first.** Use a separately approved non-production Supabase project and a stable staging origin (or a local production build against that project); leave production settings and deployment unchanged until acceptance. No migration is needed for auth. Keep **Authentication → Sign In / Providers → Email → Confirm email** on. Keep OTP length at **6** to match the form and review the expiry and the send/verify rate limits.
2. **Supabase → Authentication → URL Configuration.** Confirm the production Site URL is `https://learn-kidquill.vercel.app/` (the owner reports it configured). Keep `https://learn-kidquill.vercel.app/auth/callback` and register these exact query-bearing variants (the audit found only the bare callback on this origin):

   ```text
   https://learn-kidquill.vercel.app/auth/callback?kidquill_auth=confirm
   https://learn-kidquill.vercel.app/auth/callback?kidquill_auth=recovery
   https://learn-kidquill.vercel.app/auth/callback?kidquill_auth=oauth
   https://learn-kidquill.vercel.app/auth/callback?kidquill_auth=recovery&workspace=studio
   https://learn-kidquill.vercel.app/auth/callback?kidquill_auth=oauth&workspace=studio
   ```

   Use the matching scheme and origin for staging. Keep the two legacy root email redirects while previously issued emails may be valid; review and remove obsolete alternate Vercel origins and wildcard preview entries once no active flow depends on them. PKCE links must return to the browser/origin that requested them; code entry can be used without opening the link.
3. **Supabase → Authentication → Emails → Templates.** Verify **Confirm sign up**, **Magic link or OTP** (existing email-code students), and **Reset password** each render `{{ .Token }}`. For signup and recovery emails that also offer a link, use `{{ .ConfirmationURL }}` so the link carries the supplied callback target. Confirm both code and link from delivered mail.
4. **SMTP provider and Supabase → Authentication → Emails → SMTP Settings.** Verify the sender/domain and SPF, DKIM and DMARC setup with the provider. Confirm the account can send to arbitrary approved test recipients (outside the Supabase team and outside any SMTP sandbox); verify delivered messages and provider logs. Disable click tracking on authentication links and avoid sharing the SMTP credentials.
5. **Google Cloud → Google Auth Platform.** Set the consent screen branding/support contact, audience (external plus test users in Testing, if appropriate), and `openid`, `email` and `profile` scopes. Create a **Web application** OAuth client. Under **Authorized JavaScript origins**, enter `https://learn-kidquill.vercel.app` for production and the approved staging origin for the staging client. Under **Authorized redirect URIs**, enter the exact callback shown on the Supabase provider page: for production, `https://xjnjusihusezvrkskvle.supabase.co/auth/v1/callback`; use the staging project equivalent for acceptance. The Kidquill `/auth/callback` is the Supabase-to-app redirect and is not the Google redirect URI. Enter the client ID and secret in **Supabase → Authentication → Sign In / Providers → Google** server-side. Finish the consent publishing/domain requirements applicable to the chosen audience before opening access.
6. **Vercel → Project Settings → Environment Variables.** Use the approved project URL and publishable key (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`) for each environment. Set `VITE_SUPABASE_GOOGLE_ENABLED=true` only for builds whose project has working Google OAuth. Never put OAuth/SMTP secrets or a Supabase privileged key in `VITE_*` or the frontend. Confirm the target project's `vercel.json` serves the clean auth routes, `/auth/callback` and Studio. For a different Supabase hostname in staging, align the preview's CSP `connect-src` with that hostname.
7. **Acceptance before production changes:** with test-only users, verify signup blocks password login until confirmation, resend and verify a received code, and sign in again without OTP. Set a password on a verified OTP-only user via recovery and check that the Supabase user ID and saved progress are unchanged. Test recovery code, recovery link, denial/expired link, and safe return routing. Complete first-time and returning Google login; for a previously verified email account that uses the same Google email, verify Supabase retains the same user ID and progress. Run Student and Studio together in separate tabs and confirm each one's login, callback, authorization and sign-out affect only its workspace. Only then approve production configuration/promotion and repeat route smoke checks.

Live Vercel check on the prior deployment: `/auth/callback` (Student and Studio query variants), `/auth/reset-password` and Studio sign-in served HTML (200). `/sign-in`, `/sign-up`, `/verify-email`, `/forgot-password` and `/reset-password` returned 404. The repository now explicitly rewrites those routes and `/welcome`; hosted verification of this change is pending promotion. Real SMTP delivery and Google exchange have not passed acceptance.

## Practice workflows

| Mode | How it works |
| --- | --- |
| Topic Practice | One question at a time with explicit checking, hints where available, explanations and bookmarks. Pick 5, 10, 15 or 20 questions and narrow the pool by language, topic, difficulty, format or practice history. |
| Quick Quiz | Defaults to five questions; all-topic quizzes sample across topics. |
| Personalized Practice | Uses distinct quiz answers, recent mistakes, due revision and difficulty recommendations. New learners start with a beginner diagnostic. |
| Mistake Review | Focuses on the latest incorrect answers. A later correct answer clears that question from the mistake queue. |
| Smart Revision | Uses the existing UTC revision schedule, with one-day postponement. The UI shows when no questions are due. |
| Mock Test | A personal run with editable saved answers, question flags, optional 10/20/30-minute timer and an early-submit confirmation. Results disclose answers only after submission. Personal mock runs remain local to the active workspace, are included in guest backups and do not award competitive XP. |

The Daily Challenge uses the existing five-distinct-question goal, at least one correct answer, and server-authorized 20 XP bonus. Curated sets, the Python assessment and Studio-published quizzes remain available. Timed published assessments retain the versioned server grading path and sequential order; early completion records unanswered questions locally.

## Archived lessons and compatibility

The 14 C and 20 Python authored lessons, lesson IDs, objective records, set definitions and question relationships are retained. Existing student records, backups, Studio version history, and evidence protocol remain intact. Student navigation, home, Progress, published content and Saved no longer offer dedicated reading. Studio retains lesson management under **Archived Content**.

Hash routes such as `/#/learn/c/lesson/program-structure` and direct `/learn/...` URLs resolve to the matching practice topic. Old language and topic links resolve to Practice. Unknown archived URLs open Practice with an explanation. The archived reader is absent from the normal student build; backup validation still loads archived lesson data if needed.

## Database and deployment

No database migration or data rewrite is required. Competitive attempts continue to use the server's canonical session kinds and grants, validated question versions, authoritative grading and existing XP ledger. Offline practice can be saved without a grant; an eligible session already issued by the server can synchronize when connectivity returns.

The deployed public v1.4.0 JavaScript was inspected read-only: extended evidence sync is compiled **off**. Before deploying v1.5.0, verify hosted acceptance for the existing evidence RPC and grants, then in **Vercel → learn-kidquill → Settings → Environment Variables** add or update **`VITE_KIDQUILL_EVIDENCE_SYNC` = `true`** for **Production**. Vite embeds this value at build time; a new deployment through the authorized GitHub integration is required. Keep the existing Supabase URL and publishable key. Preview can use a separate approved test environment.

Release branch: `release/v1.5.0`. Production promotion requires owner approval. No hosted migrations or deployment were run for this implementation.

## Release verification

- Bundled inventory is 340 C and 100 Python questions. `npm exec -- vite-node scripts/audit-quiz-bank.ts` checks schemas, IDs, bank/language and topic membership, normalized options and nonempty explanations. It lists 20 concise explanations for review. No question content, answer keys or versions were changed.
- Isolated PostgreSQL applied the existing 11 migrations and found 440 question keys/versions, 85 canonical set rows and 34 reading records. The 92 bundled practice definitions include Python revision sets and the final assessment. The Phase 5 grader checked 1,360 attempts; the C17 and CPython execution tests run in Vitest.
- Local browser captures and Lighthouse JSON are under `artifacts/v1.5.0/screenshots/` and `artifacts/v1.5.0/performance/`. Signed-in screenshots and Studio browser tests use isolated fixtures. Field INP requires real-user data and was not measured.
- Unit and integration tests: **153 passed** in 40 files, including execution checks and archive/backup compatibility. Student Playwright: **70 passed and one leaderboard timeout** in the 71-test full run; that case passed in isolation. Focused runs passed for the added weekly home preview, true/false filtering and final desktop/mobile captures. Studio Playwright: **44 passed** across Chrome, Edge, Firefox and WebKit. Cloud account flow: **3 passed**. Authored assistance: **4 passed**. Home, configuration and code-question axe WCAG checks passed in both themes.
- Comparable cold guest production builds, Lighthouse 13.7.0 and local Chrome, served over loopback with gzip after test workloads stopped: mobile performance **94 → 94**, LCP **3.02 → 3.04 s**, CLS **0.039 → 0.039**; desktop performance **100 → 100**, LCP **0.65 → 0.66 s**, CLS **0.024 → 0.024**. Accessibility was **100** in all four audits. The mobile score and LCP targets are still open. The Vite entry JavaScript fell from **226.00 to 163.34 kB gzip** after moving the optional Supabase SDK out of the entry bundle; Lighthouse's total transferred bytes fell from about **337 to 273 kB**. The earlier uncompressed and overlapping-workload runs are retained alongside the gzip reports for context.

For the complete file list, use `git diff --name-status a03d282..release/v1.5.0`.

### Stitch integration verification (2026-12-11)

All gates were run on the final local tree:

- `npm run typecheck`, `npm run lint` and `npm run build` pass.
- Vitest: **157 passed** in 40 files, including C17 and CPython execution, evidence protocol, gamification, publishing, backup compatibility and a new guard that keeps curriculum topic counts equal to the shipped banks.
- Student Playwright: **74 passed, 0 failed**. The set includes the responsive matrix at 320/360/390/430/768/1024/1366/1440/1920 px in both themes, the Home, configuration and code-question axe WCAG checks in both themes, the full-page sign-up validation test, and the leaderboard test at 320 px dark that previously timed out. That test now waits for the `kidquill_leaderboard` response instead of racing the lazy route and RPC; the timeout was not increased and no test was skipped.
- Studio Playwright: **56 passed** across Chrome, Edge, Firefox and WebKit on the integrated Studio Publishing branch. One earlier Firefox run crashed the renderer during the axe audit (`page.evaluate: Page crashed`, not an accessibility violation); the exact test and then the complete suite passed on rerun, with no timeout raised and no test skipped. Two earlier WebKit flakes were root-caused and fixed by synchronization (results-route wait; transitions disabled during axe sampling).
- Cloud account Playwright: **13 passed**, covering progress transfer, signup confirmation and resend, unexpected auto-confirmed sessions, confirmation/recovery callbacks, OTP-only password establishment, workspace isolation, offline/reconnect queueing, and axe audits of the auth forms.
- Auth surface: sign-in, sign-up, forgot password, verify and reset forms pass axe WCAG checks at 320, 390 and 1440 px in both colour preferences, with no horizontal overflow.
- Secret scan: 419 files scanned, **0 findings**. Database compatibility: 12 migrations, **440 question keys/versions, 85 lesson sets, 34 readings**; the Studio Publishing migration is applied without changing content.
- Evidence synchronization was compiled both with `VITE_KIDQUILL_EVIDENCE_SYNC=true` and with it unset (the shipped default). The evidence protocol is covered by the passing integration tests. Extended sync remains disabled in the production build until the owner enables it in Vercel and redeploys.

Lighthouse **13.7.0** (fetched through `npx`; not installed in the repo) was run against the production preview over loopback with its default mobile throttling and desktop preset. Three cold runs per profile:

| Metric | Before (8927723) | After | Target |
| --- | ---: | ---: | --- |
| Mobile performance | 92 (92/93/92) | **96 (96/96/96)** | ≥95 ✅ |
| Mobile LCP | 3.18 s | **2.72 s** | ≤2.5 s ❌ |
| Mobile FCP | 0.91 s | 0.91 s | — |
| Mobile CLS | 0.072 | **0.039** | ≤0.1 ✅ |
| Mobile TBT | 0–8 ms | 8–16 ms | — |
| Desktop performance | 100 | **100 (100/100/100)** | ≥98 ✅ |
| Desktop LCP | 0.67 s | **0.61 s** | — |
| Desktop CLS | 0.038 | **0.024** | ≤0.1 ✅ |
| Entry JavaScript | 163.94 kB gzip | **147.87 kB gzip** | — |

Optimizations implemented and measured:

- Cloud-record validation (`zod` plus the session schema) moved into `services/cloud/repository-schema.ts`, loaded on the first sync instead of at startup. The same validation still runs on every pushed and pulled record.
- Gamification RPC response schemas moved into `features/gamification/api-schema.ts`, loaded with the first RPC. Every response is still parsed before use.
- Home no longer loads a question bank. Counts come from the curriculum topic metadata (C 340, Python 100) and first-answer accuracy from stored sessions. This removed the bank chunks (and their zod) from the startup path and eliminated the late layout shift.
- The index stylesheet is inlined into the document at build time (Vite post plugin) while the CSS asset remains available to lazy routes. Mobile FCP fell by about 150 ms.
- `sameQuestions` moved to `lib/questions.ts`, so the entry no longer pulls practice-set and Python metadata through the database service.

Controlled experiments, each with a full production build and a Lighthouse run, ruled out the remaining suspects: fonts (`font-display: optional`, and fonts disabled entirely: 96 / 2.72 s), CSS round trip (inlined; LCP unchanged), and question-bank chunks (removed entirely). The remaining mobile LCP gap is the React/Router/Dexie startup chain under Lighthouse's simulated mobile network. It needs an architectural bootstrap change or production measurement with Brotli/HTTP2; it is not a CSS, font or asset tweak.

**Accepted limitation (2026-12-11):** the owner approved this release with mobile LCP at **2.72 s**. The 2.5 s threshold is now a post-release optimization target, not a deployment blocker. Mobile performance is 96 and desktop is 100.

Actual captures are under `artifacts/v1.5.0/screenshots/{desktop,tablet,mobile}/{light,dark}/` (Home, Practice, topic selection, quiz configuration, active quiz, feedback, results, Progress, Saved, Settings, Account and loading/recovery states) and `artifacts/v1.5.0/screenshots/gamification/` (leaderboard, public profile, achievements and XP history). Web-vitals JSON is under `artifacts/v1.5.0/performance/`. The `artifacts/` tree is git-ignored by project policy, so these are local evidence files.

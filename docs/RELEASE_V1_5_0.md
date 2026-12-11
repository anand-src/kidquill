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
- Vitest: **153 passed** in 40 files, including C17 and CPython execution, evidence protocol, gamification, publishing and backup compatibility.
- Student Playwright: **73 passed, 0 failed**. The set includes the responsive matrix at 320/360/390/430/768/1024/1366/1440/1920 px in both themes, the Home, configuration and code-question axe WCAG checks in both themes, and the leaderboard test at 320 px dark that previously timed out. That test now waits for the `kidquill_leaderboard` response instead of racing the lazy route and RPC; the timeout was not increased and no test was skipped.
- Studio Playwright: **44 passed** across Chrome, Edge, Firefox and WebKit. Two WebKit-only flakes were root-caused and fixed by synchronizing the tests: the publishing test waits for the results route, and the axe audit disables theme transitions before sampling colours. No timeout was raised and no test was skipped.
- Secret scan: 414 files scanned, **0 findings**. Database compatibility: 11 existing migrations, **440 question keys/versions, 85 lesson sets, 34 readings**; no schema or content change was made.
- Evidence synchronization was compiled both with `VITE_KIDQUILL_EVIDENCE_SYNC=true` and with it unset (the shipped default). The evidence protocol is covered by the passing integration tests. Extended sync remains disabled in the production build until the owner enables it in Vercel and redeploys.

Lighthouse CLI is not installed in this offline environment, so no new Lighthouse score is claimed. The production preview was measured with Playwright and Chrome DevTools Protocol using Lighthouse-equivalent emulation (`scripts/measure-web-vitals.mjs`): mobile 412×823 at DPR 1.75, 4× CPU slowdown and slow 4G (150 ms RTT, 1.6 Mbps down); desktop 1350×940 unthrottled. Medians of three cold runs:

| Metric | Previous v1.5.0 report (Lighthouse) | This integration (lab medians, 3 runs) |
| --- | ---: | ---: |
| Mobile LCP | 3.04 s | **2.14 s** |
| Mobile CLS | 0.039 | **0.068** |
| Desktop LCP | 0.66 s | **0.14 s** |
| Desktop CLS | 0.024 | **0.038** |
| Entry JavaScript | 163.34 kB gzip | 163.94 kB gzip |

The LCP element was a paragraph in the Home dashboard and its load time was zero; render delay dominated. The improvements come from loading question banks at idle instead of during first paint, removing the Home entrance fade, and preloading the self-hosted WOFF2 faces with their hashed build URLs. The first deferred-bank attempt measured CLS **0.179**; reserving the language-card metadata and preloading the fonts brought it to **0.068**. The before and after LCP figures use different tooling, so they are context rather than a like-for-like comparison; the after measurements meet the ≤2.5 s LCP and ≤0.1 CLS targets in this lab setup.

Actual captures are under `artifacts/v1.5.0/screenshots/{desktop,tablet,mobile}/{light,dark}/` (Home, Practice, topic selection, quiz configuration, active quiz, feedback, results, Progress, Saved, Settings, Account and loading/recovery states) and `artifacts/v1.5.0/screenshots/gamification/` (leaderboard, public profile, achievements and XP history). Web-vitals JSON is under `artifacts/v1.5.0/performance/`. The `artifacts/` tree is git-ignored by project policy, so these are local evidence files.

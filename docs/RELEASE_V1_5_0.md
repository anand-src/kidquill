# Kidquill v1.5.0 — Quiz First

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

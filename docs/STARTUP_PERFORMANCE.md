# Kidquill startup performance — release review

**Decision: ready for staging validation.** Median mobile TBT met the target; one of five runs exceeded 200 ms. Check the slow tail on a reference phone before production approval. No deployment or production data changes were made.

## Mobile blocking-time follow-up

Node 22.22.0, Lighthouse 13.9.0, production entry `index-DfJm9O-B.js`. Five alternating pairs of fresh Chrome processes on local signed-out Home, same settings as below, normal entrance, no concurrent test suites. Times below use numeric audit values, not Lighthouse's rounded display strings.

| Run | Mobile score | TBT (ms) | LCP (s) | CLS | Style/layout (ms) | Script evaluation (ms) | Desktop score / TBT (ms) |
|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | 98 | 162.0 | .757 | 0 | 304 | 349 | 100 / 0 |
| 2 | 100 | 79.1 | .759 | 0 | 342 | 349 | 100 / 0 |
| 3 | 99 | 114.8 | .760 | 0 | 321 | 349 | 100 / 0 |
| 4 | 100 | 81.1 | .755 | .001 | 335 | 334 | 100 / 0 |
| 5 | 92 | 336.5 | .765 | .001 | 496 | 614 | 100 / 0 |
| **Median** | **99** | **114.8** | **.759** | **0** | **335** | **349** | **100 / 0** |

Accessibility, Best Practices and SEO scored 100 in all ten audits. Median desktop LCP was .205 s and CLS .006. Median mobile Speed Index was 1.951 s; LCP alone does not measure when the curtain clears. All inventory requests succeeded. Median mobile transfer was 245,230 bytes, including 142,731 script bytes. Entry JS was 438,904 bytes raw, 142,255 gzip (6,929 fewer gzip bytes).

Mobile TBT was 67% lower than the previous three-run median. **This is not a controlled estimate of the code effect.** The host restarted between batches. Median mobile CPU benchmark index rose from 1,119 to 1,790.5. An intermediate build measured 1,140 ms with a slow-CPU warning; no final audit had that warning. Run 5 still had two entry-script tasks of 132 and 129 ms near 2.7–3.0 s. Verify repeated cold starts, time to usable practice controls, and interactions with long saved histories on staging. Local navigation audits cannot establish field INP or CDN performance.

### Trace findings and changes

Separate instrumented Chrome captures at 412×823, 4× CPU slowdown, React commit markers, transaction events and DOM mutation tracking. These are diagnostic timings, not additive components of simulated Lighthouse TBT or its previous 787 ms style/layout figure.

- Long-animation-frame script attribution showed only ~1 ms forced style/layout before and ~2 ms after. The larger cost was browser rendering. Before, an `html` style mutation at 2,353 ms coincided with 104 ms of style recalculation across 134 elements. Home no longer publishes an unused inherited nav height; Practice and Library still measure their mobile bar. The mutation disappeared. The summary grid now uses an explicit class rather than `:has()`; no isolated selector saving is claimed.
- Rendering one navigation variant reduced first-commit document elements from 143 to 103. Home observes validated sessions only. The previous post-storage pass recalculated 169 elements and laid out 264 dirty objects. The final hero/bank pass touched 105 and 148 respectively, then deferred activity touched 58 and 76. React committed the hero at 1,234 ms and activity at 1,544 ms. Offscreen phone sections use `content-visibility: auto`; their links and headings stay in the DOM. The inventory response changed four text nodes.
- Course metadata is computed once; daily and activity metrics avoid repeated date formatting, array flattening and sorting. Hero and activity are memoized. Guest subscribers share the student store without importing account operations, sync or the sign-in toast. Studio retains its separate store.
- Remaining diagnostic costs include module evaluation (158 ms), initial style/layout (100 + 182 ms), a subsequent layout (71 ms), and hero/bank style/layout (100 + 102 ms). The entrance remains enabled.

Node 22: typecheck, lint, build, Vitest 195/195, main Playwright 102/102, cloud 13/13, study 4/4 and full Studio 68/68 passed. Responsive checks covered 320, 360, 390, 430, 768, 1024, 1366, 1440 and 1920 px in both themes, including separate axe coverage. Isolated migration and grading checks, 13 release-header routes and repository secret scan passed. The isolated study dev server logged a Vite allow-list warning for the junction's Inter font; production preview checks passed.

Local evidence: `artifacts/tbt-final-{mobile,desktop}-{1..5}.json`, `artifacts/tbt-{before,final}.trace.json`, matching commit/DOM JSON, `artifacts/tbt-screens/` and `artifacts/tbt-*.log`.

## Previous startup pass — measurement

Local Vite production preview, signed-out Home, Node 22.22.0, Lighthouse 13.9.0. Three fresh Chrome processes per form factor, alternating mobile (default simulated throttling) and desktop (`--preset=desktop`), headless, GPU disabled, normal motion. Final entry: `index-D_Ogc6Rj.js`. The baseline is the supplied earlier single audit, not a paired three-run experiment. These are lab measurements, not real-user INP or deployed CDN timings.

| Device / run | Performance | FCP / LCP (s) | TBT (ms) | CLS | Speed Index (s) |
|---|---:|---:|---:|---:|---:|
| Mobile baseline | 61 | 0.9 / 4.2 | 1,130 | .039 | 3.9 |
| Mobile 1 | 85 | .878 / .878 | 568.7 | 0 | 2.329 |
| Mobile 2 | 94 | .808 / .808 | 275 | 0 | 2.327 |
| Mobile 3 | 91 | 1.725 / 1.725 | 347.5 | 0 | 2.362 |
| **Mobile median** | **91** | **.878 / .878** | **347.5** | **0** | **2.329** |
| Desktop baseline | 95 | .3 / 1.2 | 70 | .024 | 1.6 |
| Desktop 1 | 100 | .206 / .206 | 0 | .006 | .819 |
| Desktop 2 | 100 | .220 / .220 | 0 | .006 | .856 |
| Desktop 3 | 100 | .206 / .206 | 0 | .006 | .875 |
| **Desktop median** | **100** | **.206 / .206** | **0** | **.006** | **.856** |

Accessibility, Best Practices and SEO were 100 in all six final runs. Use `artifacts/optimized-{mobile,desktop}-{1,2,3}.json` for the raw values. LCP tracks the inventory paragraph; the initial curtain can still cover that paint. Speed Index and the screenshots provide additional context. All three mobile TBT samples missed the target.

Host CPU varied substantially. Earlier three-run mobile medians were 91 / 352 ms and 75 / 1,258 ms before the last phone animation change. All three runs in the slower set had Lighthouse CPU warnings. Final runs had none, and a faster CPU benchmark than the baseline. Do not attribute the full score change to code or assume a consistent 90+ on slower devices.

## Bundle and rendering

The earlier baseline sizes labeled kB were calculated in KiB. The production entry went from 833.71 to 449.28 KiB raw and 248.39 to 145.69 KiB gzip (149,184 bytes, down 41%). Inline CSS went from 134.92 to 120.87 KiB raw and 25.96 to 23.55 KiB gzip. Mobile Lighthouse transfer fell from 526,062 to 252,497 bytes; initial script transfer fell from 315,974 to 149,669 bytes including overhead. Offline worker installation can separately cache lazy assets.

The Rollup visualizer identified Java answer data, Studio validators and Zod in the initial guest graph. The dashboard now imports the inventory service directly. A small numeric projection validates disk and network JSON, with the same validator behind the content service's Zod export. Java topic metadata loads without the bank; a test compares topic order, names, descriptions and counts against the source. The published catalogue still supports synchronous Java exercise expansion. Java questions (67.25 kB gzip) and the Supabase SDK (60.65 kB gzip) are outside cold guest Home.

Studio, Results, Progress, Settings, Leaderboard and learning assistance were already lazy routes or components. The new boundaries defer profile UI, reward notices and styles, gamification API, legacy redirects and optional One Tap UI. No AI runtime was added. Only the brand variable font is preloaded; hidden phone hero art stays lazy. The entrance keeps its wordmark, glyphs and curtain, uses a single animated phone grid, and no longer hides the greeting for a second reveal.

One 390px diagnostic per build with Playwright, 4× CPU slowdown, React commit hook and Chrome Performance metrics: first commit 1,065 → 716 ms; long tasks 10 → 6; longest task 566 → 322 ms; script time 1.18 → .86 s; layout time .32 → .53 s. These single traces captured different network completion times, so commit totals are not directly comparable. The final mobile Lighthouse median included 787 ms of style/layout and 641 ms of script evaluation. Prioritize the second dashboard render after IndexedDB opens and profile layout on a fixed reference phone before doing more splitting.

## Inventory and verification

Home renders validated cached counts or bundled metadata while personal data loads. Network refresh is asynchronous. One in-flight request is shared, normal mounts and focus honor a 30-second TTL, and explicit reload and reconnect revalidate. The public guest request uses only the configured publishable key; stored sessions retain the authenticated SDK. All six final RPC responses returned HTTP 200. Mobile median POST was 1.03 s; median combined preflight plus POST was 1.43 s. This is client-observed latency, not database execution time.

Node 22 checks: typecheck, lint, build, isolated migration check, 13 release routes and headers, and repository secret scan passed. Vitest passed 195/195 with file parallelism disabled. Main Playwright passed 102/102 with one worker, cloud 13/13, assistance 4/4. Studio covered 68 cases across Chrome, Edge, Firefox and WebKit across the full run and focused reruns. An archive dependency check previously revalidated the whole question bank; checking exact daily schedule references for quizzes cut the publishing workflow to 45–58 seconds. No assertions or timeouts were relaxed. The last animation change was checked with intro unit tests and focused Playwright intro, mobile light/dark and axe tests. Parallel test runs exhibited resource-related timeouts.

Local evidence under `artifacts/`: `startup-before.html` and `startup-optimized.html` (interactive module maps), `startup-{before,optimized}{390,1440}.{png,json}` (screens and profiles), `startup-screens/` (responsive captures). Automated accessibility coverage includes Home, configuration, quiz and auth forms; it does not establish full WCAG conformance.

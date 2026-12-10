# Kidquill performance audit

The fresh CodeQuiz baseline and the Kidquill guest build were measured on Windows with Lighthouse 13.7.0 in headless Chrome 158, using Vite production preview at `http://127.0.0.1:4174/`. Mobile uses Lighthouse’s simulated mobile profile; desktop uses its desktop preset. The homepage had no active session or cloud configuration.

| Metric | Fresh baseline | Kidquill | Master PRD target |
| --- | ---: | ---: | ---: |
| Lighthouse mobile | 96 | **98** | ≥95 |
| Lighthouse desktop | 100 | **100** | ≥95 |
| Mobile LCP | 2.08 s | **2.32 s** | ≤2.5 s |
| Desktop LCP | 0.50 s | **0.51 s** | ≤2.5 s |
| Mobile / desktop CLS | 0.039 / 0.024 | **0.039 / 0.024** | ≤0.1 |
| Initial JavaScript | 125.9 KB gzip | **126.8 KB gzip** | ≤200 KB gzip |
| Answer feedback paint proxy | 38.2–53.9 ms | **31.1–37.1 ms** | ≤100 ms |

The feedback proxy is click to the second animation frame after the explanation is committed, measured in three fresh Chrome contexts at 390 × 844, with 4× CDP CPU slowdown, localhost networking and no service worker. It is not field INP. The optional Supabase runtime is split from the initial entry and guest Account view; authenticated startup was not benchmarked against a hosted project. This phase did not measure sustained animation FPS.

## Phase 2.1 regression check

These are new local measurements of the guest production build. The initial JavaScript asset name and compressed byte count matched Phase 2.

| Metric | Phase 2 baseline | Phase 2.1 | Mobile repeat |
| --- | ---: | ---: | ---: |
| Lighthouse mobile (target ≥95) | 98 | 93 | 84 |
| Lighthouse desktop (target ≥95) | 100 | 100 | — |
| Mobile LCP (target ≤2.5 s) | 2.32 s | 2.30 s | 2.39 s |
| Mobile CLS (target ≤0.1) | 0.039 | 0.039 | 0.000 |
| Initial JavaScript (target ≤200 KB gzip) | 126.8 KB | 126.8 KB | 126.8 KB |
| Answer feedback paint proxy (target ≤100 ms) | 31.1–37.1 ms | 108.0–231.8 ms | 105.1–137.4 ms |

Mobile Lighthouse and feedback missed their targets in both Phase 2.1 runs. Lighthouse total blocking time rose from 31.5 ms to 247.5 ms and 568.5 ms, while its CPU benchmark index fell from 2140.5 to 1268.5 and 899.5. These runs show slower local timings under different measured CPU conditions; they do not establish an application code regression or a passing mobile performance gate.

[Mobile Lighthouse](../artifacts/phase2.1/lighthouse-mobile.report.html) · [Desktop Lighthouse](../artifacts/phase2.1/lighthouse-desktop.report.html) · [Interaction timings](../artifacts/phase2.1/playwright-metrics.json) · [Repeat Lighthouse](../artifacts/phase2.1/repeat/lighthouse-mobile.report.html) · [Repeat timings](../artifacts/phase2.1/repeat/playwright-metrics.json)

## Phase 2.2 trace investigation

The 93 and 84 mobile runs spent 247.5 and 568.5 ms in simulated blocking time. Both used the same application entry asset as the historical 98. A fresh diagnostic audit of that unchanged build scored 99 with 20.5 ms blocking time and a CPU benchmark index of 2505. The earlier scores were not reproducible as a stable regression on the unchanged build; Lighthouse's CPU index ranged from 899.5 to 2505 across these observations. Main-thread traces still show avoidable rendering work, and the LCP element was dashboard copy, with render delay accounting for most of its observed LCP breakdown.

The candidate makes Inter discoverable from the HTML and keeps the dashboard heading outside the entrance fade while retaining the hero animation. In the pre-change interaction traces, updating styles and laying out the answer screen took 14.6 ms and 15.7 ms. The candidate reserves space for each answer-state icon so showing feedback does not change the option text's available width, and skips a redundant React render of an unchanged code block. Feedback, motion preferences, quiz progression, and the storage commit path retain their behavior.

The paired comparison uses the saved Phase 2 build and the Phase 2.2 build served by equivalent Vite previews on loopback. Mobile runs alternate order across three pairs, use headless Chrome 158 and Lighthouse 13.7.0 defaults, and save their traces. Desktop uses the desktop preset. The answer-feedback comparison uses two batches of ten cold Playwright contexts per build, with the same dimensions, 4× throttling, and actual click-to-second-frame measurement as Phase 2.1. Traced clicks are diagnostic and separate from the percentile samples.

| Run | Before score | First candidate score | Before LCP | First candidate LCP | Before / candidate CLS | Before / candidate TBT | Before / candidate CPU index |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile 1 | 99 | 98 | 2.215 s | 2.327 s | 0.039 / 0.039 | 22 / 50 ms | 2539 / 2374 |
| Mobile 2 | 99 | 97 | 2.215 s | 2.369 s | 0.039 / 0.039 | 22 / 104 ms | 2216 / 1783 |
| Mobile 3 | 99 | 99 | 2.240 s | 2.177 s | 0.039 / 0.039 | 30 / 36 ms | 2168 / 1950 |
| Desktop | 100 | 100 | 0.504 s | 0.503 s | 0.024 / 0.024 | 0 / 0 ms | 2175 / 2099 |

In the three mobile traces, Inter's request started at 104–125 ms before and 47–52 ms after; the LCP insight reported 435–471 ms versus 278–329 ms of element render delay. Those specific stages improved. Median simulated mobile LCP increased from 2.215 s to 2.327 s, and median Lighthouse fell from 99 to 98. The candidate ran at a lower CPU index in all three pairs and had more measured blocking time. All mobile candidate runs stayed under 2.5 s LCP and 0.1 CLS. The initial JavaScript was 126,827 bytes gzip before and 126,828 bytes after.

[Before Lighthouse reports and traces](../artifacts/phase2.2/before/) · [After Lighthouse reports and traces](../artifacts/phase2.2/after/)

The nearest-rank p95 across 20 untraced interactions per build was **133.7 ms before** (91.7–139.8 ms) and **118.8 ms on the first candidate** (41.8–158.4 ms). That improvement fell short of the ≤100 ms target. A slow candidate trace showed the feedback change triggering document-root layout: 22.2 ms recalculating styles and 30.8 ms in layout, with 31 dirty layout objects. The follow-up isolates the answer list and feedback layout, and applies answered background and border colors immediately rather than repainting their transitions. The existing check and nudge animations remain.

[Before feedback, batch 1](../artifacts/phase2.2/before/feedback-1/playwright-metrics.json) · [Before, batch 2](../artifacts/phase2.2/before/feedback-2/playwright-metrics.json) · [First candidate, batch 1](../artifacts/phase2.2/after/feedback-1/playwright-metrics.json) · [First candidate, batch 2](../artifacts/phase2.2/after/feedback-2/playwright-metrics.json) · [Slow candidate trace](../artifacts/phase2.2/after/feedback-trace/feedback-2.trace.json)

### Final build and confirmation

| Final Lighthouse run | Score | LCP | CLS | TBT | CPU index |
| --- | ---: | ---: | ---: | ---: | ---: |
| Mobile 1 | 98 | 2.309 s | 0.039 | 15 ms | 2366.5 |
| Mobile 2 | 99 | 2.259 s | 0.039 | 0 ms | 2851.5 |
| Mobile 3 | 99 | 2.257 s | 0.039 | 2 ms | 2939 |
| Desktop | 100 | 0.448 s | 0.024 | 0 ms | 2940 |

Final initial JavaScript: 126,825 bytes gzip. The first final feedback run measured **30.9 ms p95** (22.1–32.8 ms, 20 clicks). A separate alternating-order control under equivalent settings measured **41.0 ms p95** on the unchanged build (27.7–48.5 ms) and **37.6 ms p95** on the final build (27.2–44.9 ms), 20 clicks each. Both final samples meet the ≤100 ms target. The repeated baseline was also faster than the earlier measurement, so the full drop from 133.7 ms cannot be attributed to the code changes. Final traces still showed document-root layout, but the two traced interactions spent approximately 11–13 ms combined recalculating styles and laying out the page, versus 53 ms in the slow candidate trace. These are local lab measurements of the guest build.

[Final Lighthouse reports](../artifacts/phase2.2/final/) · [Final feedback samples](../artifacts/phase2.2/final/feedback/playwright-metrics.json) · [Final diagnostic traces](../artifacts/phase2.2/final/feedback-trace/) · [Baseline control 1](../artifacts/phase2.2/before/feedback-control-1/playwright-metrics.json) · [Baseline control 2](../artifacts/phase2.2/before/feedback-control-2/playwright-metrics.json) · [Final control 1](../artifacts/phase2.2/final/feedback-control-1/playwright-metrics.json) · [Final control 2](../artifacts/phase2.2/final/feedback-control-2/playwright-metrics.json)

## Phase 2.3 guest and hosted build

The first hosted-configured guest build loaded the Supabase SDK on startup, including for guests with no cached session. Mobile LCP exceeded the target in all three runs. The app now loads the SDK when a learner opens Account, arrives on an Auth callback, or has a cached or newly broadcast session. The final Lighthouse request lists confirm that the SDK chunk was not requested during guest startup. Account fixtures verify that entering Account and restoring a session still work.

| Measurement | Phase 2.2 final | Phase 2.3 unconfigured rerun | Configured before fix | Configured final, signed out |
| --- | ---: | ---: | ---: | ---: |
| Mobile Lighthouse runs | 98 / 99 / 99 | 98 / 99 / 99 | 95 / 94 / 95 | 99 / 98 / 98 |
| Desktop Lighthouse | 100 | 100 | 100 | 100 |
| Mobile LCP runs | 2.31 / 2.26 / 2.26 s | 2.32 / 2.17 / 2.23 s | 2.89 / 2.85 / 2.82 s | 2.16 / 2.33 / 2.31 s |
| Mobile CLS | 0.039 | 0.039 | 0.039 | 0.039 |
| Initial JavaScript, gzip | 126.8 KB | 126.8 KB | 127.1 KB | 127.3 KB |
| Local feedback p95, 20 samples | 30.9–37.6 ms | 165.7 ms | 176.9 ms | 44.1 ms |

The unconfigured rerun used the same entry asset as Phase 2.2 and nevertheless had a slower feedback sample; the runs varied in CPU benchmark readings and the Chrome build was updated for the final tests. The configured final signed-out measurements pass all stated minimums. The different lab runs do not isolate the full effect of the code change on interaction time.

[Unconfigured rerun](../artifacts/phase2.3/guest/) · [Configured before fix](../artifacts/phase2.3/configured-guest/) · [Configured final](../artifacts/phase2.3/final/)

### Signed-in hosted measurements

Authenticated Lighthouse reused an isolated Chrome profile's signed-in local storage with the HTTP cache cleared. Each audit verified a real Supabase learning-data request. This profile-retaining setup differs from the signed-out fresh-storage audit.

| Authenticated run | Lighthouse | LCP | CLS |
| --- | ---: | ---: | ---: |
| Mobile 1 | 100 | 0.85 s | 0.039 |
| Mobile 2 | 99 | 0.90 s | 0.039 |
| Mobile 3 | 100 | 0.87 s | 0.039 |
| Desktop | 100 | 0.49 s | 0.024 |

Authenticated feedback p95 was **48.7 ms** over 20 clicks (20.1–70.5 ms) with real restored sessions and the Data API deliberately unavailable. The separate offline/reconnect scenario painted feedback in **11.6 ms**; the attempt persisted locally before it reached Supabase. The first authenticated run measured **42.1 ms p95**. The shared initial entry remains **127.3 KB gzip**. Counting the SDK and validation chunks requested asynchronously at authenticated startup, the total JavaScript requested in the first mobile audit was **204.4 KB gzip**.

[Authenticated audit and samples](../artifacts/phase2.3/final/hosted-acceptance.json) · [First run](../artifacts/phase2.3/final/hosted-acceptance-first-run.json)

## Phase 2.4 regression

The configured guest build scored **94 / 98 / 98** on mobile (median **98**) and **100** on desktop. Mobile LCP was **2.15 / 2.19 / 2.07 s** and CLS remained **0.039**. Feedback measured **52.0 ms p95** over 20 cold contexts, compared with 44.1 ms in Phase 2.3. The initial entry remained **127,318 bytes gzip**. The lowest mobile score was retained in the evidence; the median met the target.

[Guest audit reports and feedback samples](../artifacts/phase2.4/)

With the logout fix in place, the [final signed-in rerun](../artifacts/phase2.4/final/hosted-acceptance.json) scored **100 / 99 / 100** on mobile (median **100**) and **100** on desktop. Mobile LCP was **0.86 / 0.86 / 1.49 s** with **0.039 CLS**. Feedback remained below the 100 ms gate at **62.1 ms p95** over 20 clicks (Phase 2.3: 48.7 ms), and the separate offline interaction took **5.5 ms**. The signed-in audit retained the authenticated profile and cleared the HTTP cache as in Phase 2.3. The final build's initial entry measured **127,320 bytes gzip**; the first signed-in audit requested **204,443 bytes gzip** of JavaScript in total, including asynchronous account, SDK and validation chunks.

## Phase 3 local regression

The configured production build was benchmarked signed out on loopback using Lighthouse 13.7.0 and Chrome 158. Mobile used the simulated Lighthouse profile and desktop used the desktop preset. The feedback test used 20 cold mobile-sized Chromium contexts at 4× CPU throttling, with the service worker blocked. The nearest-rank p95 measures the click to the second animation frame after the feedback commit.

The authenticated startup check used the configured production build with an isolated, seeded sign-in and intercepted Supabase responses. It counted all JavaScript requested through the first successful learning-data pull and compressed each matching production asset with gzip. This gives a startup byte count without rerunning hosted account acceptance. Signed-in Lighthouse and feedback timings from Phase 2.4 remain the most recent hosted measurements.

| Metric | Phase 2.4 | Phase 3 final | Target |
| --- | ---: | ---: | ---: |
| Guest mobile Lighthouse, median | 98 | 95 (95 / 93 / 97) | ≥95 |
| Guest desktop Lighthouse | 100 | 100 | ≥95 |
| Guest mobile LCP | 2.15 / 2.19 / 2.07 s | 2.29 / 2.29 / 2.25 s | ≤2.5 s |
| Guest desktop LCP | — | 0.50 s | ≤2.5 s |
| Guest mobile / desktop CLS | 0.039 / — | 0.039 / 0.024 | ≤0.1 |
| Guest feedback p95 | 52.0 ms | 90.8 ms (range 25.5–130.9 ms) | ≤100 ms |
| Initial JavaScript | 127,320 bytes gzip | 128,826 bytes gzip | <200,000 bytes |
| Guest total startup JavaScript | — | 128,826 bytes gzip | <200,000 bytes |
| Signed-in total startup JavaScript | 204,443 bytes gzip (hosted) | 205,950 bytes gzip (fixture) | <200,000 bytes over time |

The mobile median met the target, with one score below it. Guest feedback met the p95 target and was slower than the Phase 2.4 sample; the runs were not paired. The signed-in startup footprint remains about 6 KB above the longer-term target. The lesson content, question bank and highlighting modules were absent from home startup in both profiles.

[Mobile run 1](../artifacts/phase3/mobile-1.report.html) · [Mobile run 2](../artifacts/phase3/mobile-2.report.html) · [Mobile run 3](../artifacts/phase3/mobile-3.report.html) · [Desktop](../artifacts/phase3/desktop.report.html) · [Feedback samples](../artifacts/phase3/playwright-metrics.json) · [Startup JavaScript requests](../artifacts/phase3/startup-js.json)

## Phase 4 local regression

The comparable pre-change run used the Phase 3 configured build, Lighthouse 13.7.0 and Chrome 158 at the local production preview. It measured mobile scores **94 / 99 / 99** (median **99**), desktop **100**, mobile LCP **2.18–2.37 s**, CLS at most **0.039**, legacy quiz feedback **49.0 ms p95** (20 cold sessions at 4× CPU), and **128,826 bytes gzip** of initial JavaScript. The previous signed-in fixture measured 205,950 bytes gzip of startup JavaScript. The baseline is saved under [Phase 4 baseline](../artifacts/phase4/baseline/).

The production release candidate scored **86 / 95 / 98** on mobile (median **95**) and **98** on desktop. Mobile LCP was **2.27 / 2.19 / 2.14 s**, desktop LCP was **0.63 s**, and all CLS values were below **0.04**. The lowest-scoring run had a CPU benchmark index of 1045.5 versus 1818.5 and 1665 in the other candidate runs. Lighthouse reported 494 ms total blocking time there, dominated by script evaluation and style/layout. Its network trace requested only the entry script; the adaptive model, question bank and highlighting were absent. These are unpaired lab results and do not isolate a code-caused regression.

The initial entry and total cold guest startup each measured **129,755 bytes gzip**. In the same configured build, a seeded sign-in with an intercepted learning-data pull requested **207,230 bytes gzip**. The signed-in total remains above the longer-term goal. No hosted sign-in or backend requests were part of the startup fixture.

For the matched published quiz, feedback measured **86.4 ms p95** over 20 cold contexts (range **19.1–99.6 ms**), versus 49.0 ms in the fresh Phase 3 baseline. The DOM commit was **31.7 ms p95**; the full measurement includes two animation frames as a paint proxy. The result meets the 100 ms requirement and misses the preferred 60 ms target. The application produces optimistic feedback before awaiting storage and runs the adaptive policy only on learning surfaces.

The beginner diagnostic measured **37.6 ms p95** over 20 cold contexts (range **16.0–100.1 ms**), with **12.2 ms p95** to DOM commit. Its first prompt is shorter and has no code block, so this sample is not a like-for-like speedup over the published quiz. A separate diagnostic trace painted in 24.4 ms by the same proxy, with 2.4 ms updating styles, 5.6 ms in layout and 7.1 ms in paint between marks on the renderer thread. The traced click is outside the percentile sample.

[Final mobile 1](../artifacts/phase4/final/mobile-1.report.html) · [Final mobile 2](../artifacts/phase4/final/mobile-2.report.html) · [Final mobile 3](../artifacts/phase4/final/mobile-3.report.html) · [Final desktop](../artifacts/phase4/final/desktop.report.html) · [Startup request inventory](../artifacts/phase4/final/startup-js.json)

[Published quiz feedback samples](../artifacts/phase4/final/playwright-metrics.json) · [Diagnostic feedback samples](../artifacts/phase4/final/adaptive-feedback/playwright-metrics.json) · [Diagnostic click trace](../artifacts/phase4/final/trace/feedback-1.trace.json)

## Phase 4.1 and Phase 5 local regression

Phase 4's production baseline was mobile Lighthouse **95 median**, desktop **98**, maximum mobile LCP **2.27 s**, CLS **<0.04**, published/diagnostic feedback **86.4/37.6 ms p95**, and **129,755 bytes gzip** at guest startup. The signed-in fixture loaded **207,230 bytes gzip**. Test methodology is unchanged: Chrome 158, Lighthouse 13.7.0 loopback production preview, and cold Playwright feedback runs at 4× CPU.

The final Phase 5 build improved on that baseline. Mobile Lighthouse scored **99 / 99 / 98** (median **99**); desktop scored **100**. Mobile LCP was **2.259 / 2.256 / 2.281 s**, desktop LCP was **0.499 s**, and CLS was **0.039** mobile and **0.024** desktop. Total blocking time was at most **0.5 ms**. Each guest audit requested only the entry script; the Supabase SDK, question banks, highlighting and Studio chunks were absent.

| Metric | Phase 4 baseline | Phase 5 final | Target |
| --- | ---: | ---: | ---: |
| Guest mobile Lighthouse, median | 95 | **99** (99 / 99 / 98) | ≥95 |
| Guest desktop Lighthouse | 98 | **100** | ≥95 |
| Guest mobile LCP | 2.27 s maximum | **2.281 s maximum** | ≤2.5 s |
| Guest desktop LCP | 0.63 s | **0.499 s** | ≤2.5 s |
| Guest mobile / desktop CLS | <0.04 / <0.04 | **0.039 / 0.024** | ≤0.1 |
| Published feedback p95 | 86.4 ms | **26.2 ms** (repeat 26.7) | ≤100 ms; preferred <60 ms |
| Diagnostic feedback p95 | 37.6 ms | **24.9 ms** (repeat 26.3) | ≤100 ms |
| Guest initial and total startup JavaScript | 129,755 bytes gzip | **130,173 bytes gzip** | <200,000 bytes |
| Signed-in total startup JavaScript | 207,230 bytes gzip | **208,086 bytes gzip** | <200,000 bytes preferred |

The feedback samples use 20 cold contexts per path at 4× CPU throttling with service workers blocked. The published path's DOM commit was **7.0 ms p95** and the diagnostic's was **7.3 ms**; the reported value includes two animation frames as a paint proxy. A second batch on the same idle build reproduced the result, with published paint at 26.7 ms and diagnostic at 26.3 ms. An earlier batch measured 71.7 ms, so these lab timings remain sensitive to machine load; all batches are retained in the artifacts. Both paths now meet the preferred 60 ms target.

The mandatory initial JavaScript gate is met at **130,173 bytes gzip**. The signed-in fixture still exceeds the preferred 200,000-byte startup target by **8,086 bytes**; it loads the separate account SDK, validation types and modes around the same entry. Studio adds a **10.90 KB gzip** JavaScript chunk and **0.69 KB gzip** stylesheet that are lazy and excluded from student service-worker precaching.

The production checks use the rollout-default build with evidence synchronization disabled. The optional signed-in startup measurement intercepts the test learning request; it does not create or contact a hosted identity.

[Final mobile 1](../artifacts/phase5/performance/mobile-1.report.html) · [Final mobile 2](../artifacts/phase5/performance/mobile-2.report.html) · [Final mobile 3](../artifacts/phase5/performance/mobile-3.report.html) · [Final desktop](../artifacts/phase5/performance/desktop.report.html) · [Startup request inventory](../artifacts/phase5/performance/startup-js.json)

[Published feedback batch](../artifacts/phase5/performance/feedback/playwright-metrics.json) · [repeat](../artifacts/phase5/performance/feedback-repeat/playwright-metrics.json) · [Diagnostic feedback batch](../artifacts/phase5/performance/adaptive-feedback/playwright-metrics.json) · [repeat](../artifacts/phase5/performance/adaptive-feedback-repeat/playwright-metrics.json)

## Phase 6.1 regression

The configured production preview still loads **130,173 bytes gzip** for the guest entry and **208,086 bytes gzip** in the intercepted signed-in fixture. The initial gate passes; the signed-in fixture is 8,086 bytes above the preferred total. No AI engine or adapter is in the client import graph. The browser fixture recorded one mocked learning-data pull and made no live AI request.

Lighthouse 13.7.0 scored **99 / 99 / 99** mobile and **100** desktop. Mobile LCP was at most **2.258 s**; desktop LCP was **0.504 s**. CLS was **0.039** mobile and **0.024** desktop. With 20 cold contexts per path at 4× CPU, nearest-rank p95 feedback (two-frame paint proxy) was **25.4 ms** published and **31.1 ms** diagnostic. This measures regular quiz interaction; live AI generation latency has no sample.

[Mobile 1](../artifacts/phase6/performance/mobile-1.report.html) · [Mobile 2](../artifacts/phase6/performance/mobile-2.report.html) · [Mobile 3](../artifacts/phase6/performance/mobile-3.report.html) · [Desktop](../artifacts/phase6/performance/desktop.report.html)

[Startup inventory](../artifacts/phase6/performance/startup-js.json) · [Published feedback samples](../artifacts/phase6/performance/published/playwright-metrics.json) · [Diagnostic feedback samples](../artifacts/phase6/performance/diagnostic/playwright-metrics.json)

## Phase 6.2 regression

The configured build scored **98 / 98 / 99** mobile (median **98**) and **100** desktop. Maximum mobile LCP was **2.330 s** and desktop LCP **0.502 s**; CLS was **0.039** mobile and **0.024** desktop. Published and diagnostic feedback p95 were **26.9 / 27.0 ms**, measured across 20 cold contexts per path at 4× CPU with the same two-frame paint proxy. The mobile score and maximum LCP were slightly weaker than Phase 6.1; all mandatory thresholds still passed.

Guest startup was **130,172 bytes gzip**; the intercepted signed-in fixture was **208,082 bytes gzip**. The shared quiz screen added about 90 compressed bytes to its lazy route. The pilot preview, generator, and provider transport are outside the student build. Deterministic proposal generation plus validation p95 was **0.28 ms per five-candidate batch** on a separate local CLI measurement; no live generation latency was measured.

[Lighthouse and feedback artifacts](../artifacts/phase6.2/performance/) · [Startup inventory](../artifacts/phase6.2/performance/startup-js.json)

## Phase 6.3 regression

The configured guest build scored **99 / 98 / 98** mobile (median **98**) and **100** desktop with the cached Lighthouse 13.7.0 CLI. Maximum mobile LCP was **2.304 s** and desktop LCP **0.492 s**; CLS was **0.039** mobile and **0.024** desktop. Published and diagnostic feedback p95 were **25.8 / 23.5 ms** across 20 cold contexts per path at 4× CPU with the same two-frame paint proxy.

Guest startup was **130,177 bytes gzip**; the intercepted signed-in fixture was **208,089 bytes gzip**, 8,089 above the preferred total and unchanged in cause from earlier phases. A scan of 36 client JavaScript assets found no assistance, Ollama, localhost port or preview marker. The preview panel, cards and adapter are development-only; the production student import graph is unchanged.

No model latency is in these numbers. The assistance benchmark has zero live cases, so model latency and resource use are unreported rather than fast.

[Mobile 1](../artifacts/phase6.3/performance/lighthouse-mobile-1.json) · [Mobile 2](../artifacts/phase6.3/performance/lighthouse-mobile-2.json) · [Mobile 3](../artifacts/phase6.3/performance/lighthouse-mobile-3.json) · [Desktop](../artifacts/phase6.3/performance/lighthouse-desktop.json)

[Published feedback samples](../artifacts/phase6.3/performance/published/playwright-metrics.json) · [Diagnostic feedback samples](../artifacts/phase6.3/performance/diagnostic/playwright-metrics.json) · [Startup inventory](../artifacts/phase6.3/startup/startup-js.json)

## Phase 6.4 regression

Phase 6.4 adds the optional Gemini BYOK broker and lazy AI UI. The shared entry now holds the AI preference store and capability gating; the onboarding, key field and Settings sections remain lazy chunks and are not requested when `/api/ai/status` is unavailable. The configured guest build scored **98 / 98 / 98** mobile and **100** desktop with Lighthouse 13.7.0 and the loopback production preview.

| Metric | Phase 6.3 | Phase 6.4 | Target |
| --- | ---: | ---: | ---: |
| Guest mobile Lighthouse | 99 / 98 / 98 | **98 / 98 / 98** | ≥95 |
| Guest desktop Lighthouse | 100 | **100** | ≥95 |
| Guest mobile LCP | 2.304 s maximum | **2.462 s maximum** | ≤2.5 s |
| Guest desktop LCP | 0.492 s | **0.498 s** | ≤2.5 s |
| Guest mobile / desktop CLS | 0.039 / 0.024 | **0.039 / 0.024** | ≤0.1 |
| Published feedback p95 | 25.8 ms | **26.3 ms** (19.9–31.5) | ≤100 ms |
| Diagnostic feedback p95 | 23.5 ms | **24.0 ms** (17.4–24.7) | ≤100 ms |
| Guest startup JavaScript | 130,177 bytes gzip | **132,228 bytes gzip** | <200,000 bytes |
| Signed-in fixture startup | 208,089 bytes gzip | **210,143 bytes gzip** | <200,000 preferred |

The first build placed the optional capability probe and the lazy onboarding chunk on the startup path. Mobile LCP measured **2.69–2.75 s** (scores 96–97), even though first contentful paint and observed LCP were not slower. Isolating the two changes: gating the onboarding chunk on capability moved LCP to about **2.56 s**, and deferring the optional probe 1.2 s past mount moved it to **2.43–2.46 s**. The probe is not on any learning path; Settings and the assistance panel still probe immediately on demand, and the browser suite confirms onboarding and all 16 scenarios still pass. These are unpaired local runs on the same machine, so the exact attribution is approximate; the final runs meet every mandatory threshold.

The mobile audits requested only the entry script, CSS and preloaded font; no AI chunk, Supabase SDK, question bank or Studio chunk was requested. The entry grew by **2,051 bytes gzip**, and the intercepted signed-in fixture by **2,054 bytes**, from the AI store and gating code. The signed-in total remains about 10 KB above the longer-term goal, unchanged in cause from earlier phases. No live Gemini latency is in any number.

[Final mobile 1](../artifacts/phase6.4/performance/lighthouse-mobile-1.json) · [Final mobile 2](../artifacts/phase6.4/performance/lighthouse-mobile-2.json) · [Final mobile 3](../artifacts/phase6.4/performance/lighthouse-mobile-3.json) · [Final desktop](../artifacts/phase6.4/performance/lighthouse-desktop.json)

[Published feedback samples](../artifacts/phase6.4/performance/published/playwright-metrics.json) · [Diagnostic feedback samples](../artifacts/phase6.4/performance/diagnostic/playwright-metrics.json) · [Startup inventory](../artifacts/phase6.4/startup/startup-js.json)

## Phase 6.4.1 regression status

Phase 6.4.1 changes only the server adapter, API option parsing, tests and tooling. No client source, route, lazy chunk, quiz feedback path or AI UI component changed; the production entry remains `index-DYPGApgd.js` at **408.18 kB raw / 132.23 kB gzip**, identical to Phase 6.4. The Lighthouse, LCP, CLS, feedback p95 and guest-startup measurements above therefore remain the current build measurements; they were not re-run for a server-only change. The 16-case four-browser Gemini suite was re-run and passed.

No live Gemini latency, token rate or cost is measured. Ordinary quiz feedback is independent of the AI path, and the live harness measures assistance latency separately when it is eventually approved.

## Phase 7 regression

Phase 7 removes the AI runtime and adds the published catalogue, Studio CMS and version-pinned quiz delivery. The student entry is smaller than Phase 6.4.1. Measurements used the same Lighthouse 13.7.0, Chrome 158 and loopback production preview as earlier phases.

| Metric | Phase 6.4.1 | Phase 7 | Target |
| --- | ---: | ---: | ---: |
| Guest mobile Lighthouse | 98 / 98 / 98 | **98 / 99 / 98** | ≥95 |
| Guest desktop Lighthouse | 100 | **100** | ≥95 |
| Guest mobile LCP | 2.462 s maximum | **2.466 s maximum** | ≤2.5 s |
| Guest desktop LCP | 0.498 s | **0.550 s** | ≤2.5 s |
| Guest mobile / desktop CLS | 0.039 / 0.024 | **0.0389 / 0.0240** | ≤0.1 |
| Published feedback p95 | 26.3 ms | **60.6 ms paint proxy** (21.6 ms commit) | ≤100 ms |
| Guest startup JavaScript | 132,228 bytes gzip | **131,014 bytes gzip** | <200,000 bytes |
| Signed-in fixture startup | 210,143 bytes gzip | **209,318 bytes gzip** | <200,000 preferred |

The guest audits requested only the entry script, CSS and preloaded font. No question bank, lesson content, Studio chunk or Supabase SDK was requested at guest startup. The measured run used `index-D3X35ZXS.js` at 131,014 bytes gzip. The final guest build, including the corrected empty-section message and quiz count wording and excluding the local cloud `.env.local`, produces `index-BnBZ9PMx.js` at **403.79 kB raw / 130.73 kB gzip** (about 130,730 bytes), 284 bytes below the measured entry and still far below the gate; the hosted project reference is absent from the emitted assets. Lighthouse and feedback were not re-run for that text-only change.

Feedback is 20 cold contexts at 390 × 844 with 4× CPU throttling, service workers blocked. The nearest-rank p95 is click-to-second-animation-frame after the explanation commits. Individual samples ranged from 22.3 to 61.7 ms; the commit stage was 8.0–28.5 ms. This is a local lab proxy, not field INP.

The signed-in fixture still exceeds the preferred total by **9,318 bytes** because it loads the separate account SDK, validation types and modes around the shared entry. It made one intercepted learning-data pull and contacted no hosted identity.

[Phase 7 Lighthouse artifacts](../artifacts/phase7/performance/) · [Feedback samples](../artifacts/phase7/performance/playwright-metrics.json) · [Startup inventory](../artifacts/phase7/performance/startup-js.json)

## Phase 7.1 release-candidate regression

Phase 7.1 removes the unused Python and Java syntax registrations, removes the student coming-soon block and adds release configuration and Settings privacy text. Those are text and configuration changes; the shared entry is effectively unchanged. The final candidate was re-measured because the performance report requires a run on the exact release build.

| Metric | Phase 7 | Phase 7.1 | Target |
| --- | ---: | ---: | ---: |
| Guest mobile Lighthouse (performance / accessibility / best practices / SEO) | 98 / 99 / 98 | **99 / 100 / 100 / 100** | ≥95 |
| Guest desktop Lighthouse | 100 | **100 / 100 / 100 / 100** | ≥95 |
| Guest mobile LCP | 2.466 s maximum | **2.264 s maximum** (2.258–2.264) | ≤2.5 s |
| Guest desktop LCP | 0.550 s | **0.537 s** | ≤2.5 s |
| Guest mobile / desktop CLS | 0.0389 / 0.0240 | **0.0389 / 0.0240** | ≤0.1 |
| Published feedback p95 | 60.6 ms | **37.5 ms paint proxy** (13.1 ms commit) | ≤100 ms |
| Guest startup JavaScript | 131,014 bytes | **131,057 bytes configured**, 130,734 guest-only | <200,000 bytes |
| Signed-in fixture startup | 209,318 bytes | **209,358 bytes** | <200,000 preferred |

The three mobile runs scored 99 performance, 100 accessibility, 100 best practices and 100 SEO. Desktop scored 100 in all four scored categories. Mobile total blocking time was 0 ms; desktop was 0 ms. Feedback is 20 cold contexts at 390 × 844, 4× CPU throttling, service workers blocked, measured as click to the second animation frame after the explanation commits; individual samples ranged from 20.8 to 37.9 ms.

The guest-only build emits `index-CgBDiv0X.js` at 403,790 raw / 130,734 bytes gzip. With the production cloud configuration it emits `index-lLzem7ZM.js` at 404,383 raw / 131,057 bytes gzip. The signed-in fixture loads the account SDK, validation types and mode helpers and remains 9,358 bytes above the preferred, non-mandatory total. It made one intercepted learning-data pull and contacted no hosted identity.

Lighthouse 13.7 also reports an experimental `agentic-browsing` category at 50. It is not part of the release gate and is excluded from the table. These remain local lab measurements, not field INP or real-user data.

## Post-redesign regression check (2026-12-10)

The v1.1.0 redesign changed the token layer, the shared UI stylesheet, the app
shell and the quiz/results surfaces. The guest build was re-measured because the
release budget applies to the build that ships, not to a previous candidate.

| Metric | Phase 7.1 candidate | v1.1.0 guest build | Target |
| --- | ---: | ---: | ---: |
| Mobile Lighthouse | 99 / 100 / 100 / 100 | **98 / 100 / 100 / 100** | ≥95 |
| Desktop Lighthouse | 100 | **100 / 100 / 100 / 100** | ≥95 |
| Mobile LCP | 2.258–2.264 s | **2.409 / 2.456 / 2.458 s** | ≤2.5 s |
| Desktop LCP | 0.537 s | **0.563 s** | ≤2.5 s |
| Mobile CLS | 0.0389 | **0.0389** | ≤0.1 |
| Desktop CLS | 0.0240 | **0.0239** | ≤0.1 |
| Mobile TBT | 0 ms | **0 / 9 / 0 ms** | — |
| Guest startup JavaScript | 130,734 bytes | **131,470 bytes** (407,002 raw) | <200,000 |
| Guest stylesheet | 7,866 bytes | **8,320 bytes** (32,740 raw) after removing dead AI CSS | — |

Main-thread work rose from 498 ms to 540–711 ms and script evaluation from 150 ms
to 169–235 ms, so the redesign is genuinely heavier at startup, not just noisier.
An earlier run on a busy machine reached 2.525 s LCP and 116 ms TBT; it is kept in
`artifacts/phase7.1/performance/2026-12-10/` alongside the three clean runs in
`2026-12-10b/`. The 2.5 s budget currently holds by 40–90 ms, so it should be
treated as at risk. The redesign's sticky translucent top bar
(`backdrop-filter`) and larger style layer are the first suspects if more margin
is needed.

Removing the dead `.ai-*` rules (styles for the retired AI panel, referenced by no
component) cut the stylesheet from 36,190 to 32,740 raw bytes and from 8,880 to
8,320 bytes gzip. It did not change the JavaScript entry.

[Phase 7.1 Lighthouse artifacts](../artifacts/phase7.1/performance/) · [2026-12-10 runs](../artifacts/phase7.1/performance/2026-12-10b/) · [Feedback samples](../artifacts/phase7.1/performance/playwright-metrics.json) · [Startup inventory](../artifacts/phase7.1/startup/startup-js.json)

## Evidence

- [Baseline mobile Lighthouse JSON](../artifacts/kidquill-baseline/lighthouse-mobile) · [desktop](../artifacts/kidquill-baseline/lighthouse-desktop) · [interaction timings](../artifacts/kidquill-baseline/playwright-metrics.json)
- [Kidquill mobile Lighthouse HTML](../artifacts/kidquill-performance/lighthouse-mobile.report.html) · [desktop](../artifacts/kidquill-performance/lighthouse-desktop.report.html) · [interaction timings](../artifacts/kidquill-performance/playwright-metrics.json)
- [Prior CodeQuiz animation benchmarks](PHASE_2_PERFORMANCE.md)

# Phase 2 production and animation measurements

The comparisons use the Phase 1 production baseline and the Phase 2 `dist/` output served at `http://127.0.0.1:4174/`. Lighthouse 13.7.0 ran against Overview in headless Chrome 158 on Windows, using the default simulated mobile profile and the desktop preset. The audits ran sequentially after functional browser tests.

## Production results

| Metric | Phase 1 | Phase 2 | Target |
| --- | ---: | ---: | ---: |
| Lighthouse mobile | 98 | **99** | ≥98 |
| Lighthouse desktop | 100 | **100** | 100 |
| Mobile LCP | 2.30 s | **2.16 s** | ≤2.5 s |
| Desktop LCP | 0.50 s | **0.52 s** | ≤2.5 s |
| Mobile / desktop CLS | 0.039 / 0.024 | **0.039 / 0.024** | ≤0.1 |
| Mobile / desktop TBT | 8.5 / 0 ms | **5 / 0 ms** | — |
| Initial JavaScript | 125.4 KB gzip | **125.9 KB gzip** | <200 KB |
| Answer feedback paint proxy | 28.2–39.5 ms | **25.4–30.4 ms** | <100 ms |

Overview accessibility, best practices, and SEO each scored 100 in both Lighthouse presets. Phase 2 moved the explanation into the DOM in **6.7–7.5 ms** in the three local interaction samples.

## What changed

Quiz entry and progress now use CSS transform and opacity instead of a full Motion runtime on the quiz route and width-based progress animation. Result animation uses Motion’s small entry point. The old quiz route was 43.0 KB gzip; the Phase 2 quiz route is about 3.4 KB gzip. The larger curriculum remains lazy-loaded and is precached for offline use.

The reserved explanation space avoids moving quiz actions for typical feedback. Incorrect-answer animation affects the status glyph instead of the entire answer. Quiz controls are gated only by answer state and saving, with no animation wait.

## Measurement boundaries

The [Chrome recording script](../scripts/record-quiz.mjs) records four answer/continue transitions at 390 × 844 on localhost with the highlighter ready and no CPU throttle. It collects renderer tasks, style/layout/paint events and `requestAnimationFrame` intervals. Trace windows differ in duration, so event totals should be interpreted over the same four actions. Frame callback intervals can reveal pacing stalls; they are neither a direct count of compositor drops nor a sustained FPS guarantee.

| Four-transition sample | Before | After |
| --- | ---: | ---: |
| Capture window | 1513 ms | 1031 ms |
| Median frame callback interval | 6.9 ms | 6.9 ms |
| Largest callback interval | 14.0 ms | 14.3 ms |
| Callback intervals over 25 ms | 0 | 0 |
| Main-renderer tasks over 50 ms | 0 | 0 |
| Longest recorded renderer task | 12.8 ms | 3.6 ms |
| Layout / paint events | 59 / 162 | 26 / 108 |

The after sample did less layout and paint work across the same interactions. Its callback pacing stayed within 16.7 ms in this recording, but this does not establish sustained 60 FPS on other devices. No field INP or physical-device recordings were collected.

The [feedback timing script](../scripts/measure.mjs) uses three fresh Chrome contexts at 390 × 844, local network, blocked service workers and 4× CDP CPU slowdown. It records DOM commit and the second animation frame as a paint proxy. These are local laboratory results. There is no real-user INP sample.

## Artifacts

- [Mobile Lighthouse HTML](../artifacts/phase2-performance/lighthouse-mobile.report.html) · [JSON](../artifacts/phase2-performance/lighthouse-mobile.report.json)
- [Desktop Lighthouse HTML](../artifacts/phase2-performance/lighthouse-desktop.report.html) · [JSON](../artifacts/phase2-performance/lighthouse-desktop.report.json)
- [Feedback timings and asset sizes](../artifacts/phase2-performance/playwright-metrics.json)
- [Before trace](../artifacts/phase2-performance/quiz-before.trace.json.gz) · [Before summary](../artifacts/phase2-performance/quiz-before.json)
- [After trace](../artifacts/phase2-performance/quiz-after.trace.json.gz) · [After summary](../artifacts/phase2-performance/quiz-after.json)

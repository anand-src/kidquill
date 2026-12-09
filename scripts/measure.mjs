import { chromium } from '@playwright/test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

const url = process.env.CODEQUIZ_AUDIT_URL ?? 'http://127.0.0.1:4174/'
const build = process.env.CODEQUIZ_BUILD_DIR ?? 'dist'
const output = process.env.CODEQUIZ_METRICS_DIR ?? 'artifacts/performance'
const runCount = Number(process.env.CODEQUIZ_METRICS_RUNS ?? 3)
const trace = process.env.CODEQUIZ_FEEDBACK_TRACE === '1'
const adaptive = process.env.CODEQUIZ_ADAPTIVE_METRICS === '1'
if (!Number.isSafeInteger(runCount) || runCount < 1) throw new Error('Expected a positive run count')
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE })
const browserVersion = browser.version()
const runs = []
try {
  for (let index = 0; index < runCount; index++) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await page.addInitScript(() => {
      let lcp = 0
      let cls = 0
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) lcp = entry.startTime
      }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) if (!entry.hadRecentInput) cls += entry.value
      }).observe({ type: 'layout-shift', buffered: true })
      window.quizMetrics = () => ({ lcp, cls })
    })
    await page.goto(url)
    await page.getByRole('heading', { name: 'Build your coding skills.' }).waitFor()
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    const loading = await page.evaluate(() => window.quizMetrics())
    if (adaptive) {
      await page.getByRole('link', { name: 'Take the beginner diagnostic' }).click()
      await page.getByRole('button', { name: 'Start personalized quiz' }).click()
    } else {
      await page.getByRole('link', { name: 'Start learning' }).click()
      await page.getByRole('button', { name: 'Start quiz' }).click()
    }
    const answers = page.getByRole('group', { name: 'Answer choices' })
    const option = adaptive ? answers.getByRole('button').first() : answers.getByRole('button', { name: '15', exact: true })
    await option.waitFor()
    if (trace) await cdp.send('Tracing.start', {
      categories: 'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline.stack',
      transferMode: 'ReturnAsStream',
    })
    await page.evaluate(() => {
      let start
      const observer = new MutationObserver(() => {
        if (start === undefined || !document.querySelector('.feedback')) return
        observer.disconnect()
        window.quizFeedbackCommit = performance.now() - start
        performance.mark('quiz-feedback-commit')
        requestAnimationFrame(() => requestAnimationFrame(() => {
          window.quizFeedbackPaint = performance.now() - start
          performance.mark('quiz-feedback-paint-proxy')
        }))
      })
      observer.observe(document.body, { childList: true, subtree: true })
      window.addEventListener('click', event => {
        if (event.target.closest('.answer')) {
          start = performance.now()
          performance.mark('quiz-answer-click')
        }
      }, { capture: true, once: true })
    })
    await option.click()
    await page.waitForFunction(() => typeof window.quizFeedbackPaint === 'number')
    const interaction = await page.evaluate(() => ({ feedbackCommit: window.quizFeedbackCommit, feedbackPaintProxy: window.quizFeedbackPaint }))
    runs.push({ ...loading, ...interaction })
    if (trace) {
      const completed = new Promise(resolve => cdp.once('Tracing.tracingComplete', resolve))
      await cdp.send('Tracing.end')
      const { stream } = await completed
      const chunks = []
      try {
        let eof = false
        while (!eof) {
          const part = await cdp.send('IO.read', { handle: stream })
          chunks.push(Buffer.from(part.data, part.base64Encoded ? 'base64' : 'utf8'))
          eof = part.eof
        }
      } finally {
        await cdp.send('IO.close', { handle: stream })
      }
      writeFileSync(join(output, `feedback-${index + 1}.trace.json`), Buffer.concat(chunks))
    }
    await context.close()
  }
} finally {
  await browser.close()
}
const index = readFileSync(join(build, 'index.html'), 'utf8')
const assets = [...index.matchAll(/(?:src|href)="\.?\/(assets\/[^"]+)"/g)].map(match => match[1])
const initialBuildSizes = assets.map(asset => {
  const data = readFileSync(join(build, asset))
  return { asset, rawBytes: data.length, gzipBytes: gzipSync(data).length }
})
const results = {
  url, browser: browserVersion, viewport: '390×844', cpuThrottle: '4× CDP',
  network: 'local preview, no network throttling; cold isolated contexts; service workers blocked',
  timingsUnit: 'milliseconds except unitless CLS',
  runs, initialBuildSizes, trace, practice: adaptive ? 'beginner diagnostic' : 'published fundamentals',
}
writeFileSync(join(output, 'playwright-metrics.json'), `${JSON.stringify(results, null, 2)}\n`)
console.log(results)

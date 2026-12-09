import { chromium } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'

const label = process.argv[2] === 'before' ? 'before' : 'after'
const url = process.env.CODEQUIZ_AUDIT_URL ?? 'http://127.0.0.1:4174/'
const directory = 'artifacts/phase2-performance'
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE })
const version = browser.version()
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
  await page.goto(url)
  await page.getByRole('link', { name: 'Start learning' }).click()
  await page.getByRole('button', { name: 'Start quiz' }).click()
  await page.locator('pre.shiki').waitFor()
  const cdp = await page.context().newCDPSession(page)
  const events = []
  cdp.on('Tracing.dataCollected', ({ value }) => events.push(...value))
  await cdp.send('Tracing.start', { categories: 'devtools.timeline,disabled-by-default-devtools.timeline,blink.user_timing,toplevel', transferMode: 'ReportEvents' })
  await page.evaluate(() => {
    const records = []
    let previous = 0
    let frame
    function sample(now) {
      if (previous) records.push(now - previous)
      previous = now
      frame = requestAnimationFrame(sample)
    }
    performance.mark('quiz-interaction-start')
    frame = requestAnimationFrame(sample)
    window.endQuizFrames = () => {
      cancelAnimationFrame(frame)
      performance.mark('quiz-interaction-end')
      return records
    }
  })
  for (const answer of ['10', 'The main function', 'False', 'Add a semicolon at the end']) {
    await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: answer, exact: true }).click()
    await page.locator('.feedback').waitFor()
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
  }
  await page.getByRole('heading', { name: 'Which function belongs in the blank?' }).waitFor()
  await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 200)))
  const frameIntervals = await page.evaluate(() => window.endQuizFrames())
  const complete = new Promise(resolve => cdp.once('Tracing.tracingComplete', resolve))
  await cdp.send('Tracing.end')
  await complete
  const marker = events.find(event => event.name === 'quiz-interaction-start')
  const end = events.find(event => event.name === 'quiz-interaction-end')
  if (!marker || !end) throw new Error('Chromium trace did not include the in-page timing window.')
  const renderer = events.filter(event => event.pid === marker.pid && event.tid === marker.tid && event.ts >= marker.ts && event.ts <= end.ts)
  const tasks = renderer.filter(event => event.name === 'RunTask' && event.ph === 'X').map(event => event.dur / 1000)
  const sorted = [...frameIntervals].sort((a, b) => a - b)
  const counts = Object.fromEntries(['Layout', 'UpdateLayoutTree', 'Paint'].map(name => [name, renderer.filter(event => event.name === name).length]))
  const summary = {
    browser: version, url, viewport: '390×844', throttle: 'none', scenario: 'Four graded answers and continues; highlighter ready before capture.',
    durationMs: (end.ts - marker.ts) / 1000, frameIntervals, medianFrameMs: sorted[Math.floor(sorted.length / 2)],
    intervalsOver25ms: frameIntervals.filter(value => value > 25).length, maxFrameMs: sorted.at(-1),
    rendererTaskCount: tasks.length, longTasksOver50ms: tasks.filter(task => task > 50), maxTaskMs: Math.max(0, ...tasks), renderEvents: counts,
  }
  mkdirSync(directory, { recursive: true })
  writeFileSync(`${directory}/quiz-${label}.trace.json.gz`, gzipSync(JSON.stringify({ traceEvents: events })))
  writeFileSync(`${directory}/quiz-${label}.json`, `${JSON.stringify(summary, null, 2)}\n`)
  console.log(JSON.stringify({ ...summary, frameIntervals: frameIntervals.length }))
} finally { await browser.close() }

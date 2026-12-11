// Lab web-vitals measurement for the production preview build.
// Lighthouse CLI is not installed in this environment, so this script uses
// Playwright + Chrome DevTools Protocol with Lighthouse-equivalent mobile
// emulation (4x CPU slowdown, slow 4G) and collects LCP, CLS and FCP through
// PerformanceObserver. Run against `npm run preview`:
//   node scripts/measure-web-vitals.mjs http://127.0.0.1:4173/ artifacts/v1.5.0/performance/stitch-vitals.json
import { chromium } from '@playwright/test'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const url = process.argv[2] ?? 'http://127.0.0.1:4173/'
const out = process.argv[3] ?? 'artifacts/v1.5.0/performance/stitch-vitals.json'
const runs = Number(process.env.VITALS_RUNS ?? 3)

const profiles = {
  mobile: {
    viewport: { width: 412, height: 823 }, deviceScaleFactor: 1.75, isMobile: true, hasTouch: true,
    cpu: 4,
    network: { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 },
  },
  desktop: {
    viewport: { width: 1350, height: 940 }, deviceScaleFactor: 1, isMobile: false, hasTouch: false,
    cpu: 1,
  },
}

const median = values => {
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

const browser = await chromium.launch()
const report = { url, runs, profiles: {}, medians: {} }
try {
  for (const [name, profile] of Object.entries(profiles)) {
    const samples = []
    for (let run = 0; run < runs; run++) {
      const context = await browser.newContext({
        viewport: profile.viewport, deviceScaleFactor: profile.deviceScaleFactor,
        isMobile: profile.isMobile, hasTouch: profile.hasTouch,
      })
      const page = await context.newPage()
      const cdp = await context.newCDPSession(page)
      if (profile.cpu > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpu })
      if (profile.network) await cdp.send('Network.emulateNetworkConditions', profile.network)
      await page.addInitScript(() => {
        const perf = { lcp: 0, cls: 0, lcpElement: '', lcpRenderTime: 0, lcpLoadTime: 0, shifts: [] }
        window.__kidquillVitals = perf
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            perf.lcp = entry.startTime
            perf.lcpRenderTime = entry.renderTime
            perf.lcpLoadTime = entry.loadTime
            const element = entry.element
            perf.lcpElement = element ? `${element.tagName.toLowerCase()}.${String(element.className).split(' ')[0]}` : ''
          }
        }).observe({ type: 'largest-contentful-paint', buffered: true })
        new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (entry.hadRecentInput) continue
            perf.cls += entry.value
            if (entry.value > 0.001) perf.shifts.push({
              value: Number(entry.value.toFixed(4)),
              sources: entry.sources.map(source => source.node
                ? `${source.node.tagName.toLowerCase()}.${String(source.node.className).split(' ').slice(0, 2).join('.')}`
                : 'detached'),
            })
          }
        }).observe({ type: 'layout-shift', buffered: true })
      })
      await page.goto(url, { waitUntil: 'load' })
      await page.waitForTimeout(3000)
      const sample = await page.evaluate(() => {
        const paint = performance.getEntriesByName('first-contentful-paint')[0]
        const navigation = performance.getEntriesByType('navigation')[0]
        return {
          fcp: paint?.startTime ?? null,
          lcp: window.__kidquillVitals.lcp,
          lcpElement: window.__kidquillVitals.lcpElement,
          lcpRenderTime: window.__kidquillVitals.lcpRenderTime,
          lcpLoadTime: window.__kidquillVitals.lcpLoadTime,
          cls: Number(window.__kidquillVitals.cls.toFixed(4)),
          shifts: window.__kidquillVitals.shifts.slice(0, 8),
          domContentLoaded: navigation?.domContentLoadedEventEnd ?? null,
          load: navigation?.loadEventEnd ?? null,
        }
      })
      samples.push(sample)
      await context.close()
    }
    report.profiles[name] = samples
    report.medians[name] = {
      fcp: median(samples.map(sample => sample.fcp ?? 0)),
      lcp: median(samples.map(sample => sample.lcp)),
      cls: median(samples.map(sample => sample.cls)),
    }
  }
} finally {
  await browser.close()
}
await mkdir(dirname(out), { recursive: true })
await writeFile(out, JSON.stringify(report, null, 2))
console.log(JSON.stringify(report.medians, null, 2))

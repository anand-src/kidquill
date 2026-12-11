// Verifies that the shared Stitch tokens reach real computed styles in both
// themes. Run against `npm run preview`:
//   node scripts/check-design-tokens.mjs http://127.0.0.1:4173/
import { chromium } from '@playwright/test'

const url = process.argv[2] ?? 'http://127.0.0.1:4173/'
const expected = {
  light: {
    body: 'rgb(243, 243, 243)',
    header: 'rgb(255, 255, 255)',
    card: 'rgb(255, 255, 255)',
    primaryButton: 'rgb(0, 120, 212)',
    text: 'rgb(30, 30, 30)',
  },
  dark: {
    body: 'rgb(30, 30, 30)',
    header: 'rgb(24, 24, 24)',
    card: 'rgb(37, 37, 38)',
    primaryButton: 'rgb(0, 120, 212)',
    text: 'rgb(204, 204, 204)',
  },
}

const browser = await chromium.launch()
let failed = false
try {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 950 } })
    await context.addInitScript(value => {
      localStorage.setItem('codequiz.preferences.v1', JSON.stringify({ theme: value, sound: false, motion: 'reduced', volume: 0 }))
    }, theme)
    const page = await context.newPage()
    await page.goto(url, { waitUntil: 'networkidle' })
    await page.getByRole('heading', { level: 1 }).waitFor()
    const actual = await page.evaluate(() => {
      const style = (selector) => {
        const element = document.querySelector(selector)
        return element ? getComputedStyle(element) : null
      }
      return {
        body: getComputedStyle(document.body).backgroundColor,
        header: style('.appbar')?.backgroundColor,
        card: style('.panel')?.backgroundColor,
        primaryButton: style('.button.primary')?.backgroundColor,
        text: getComputedStyle(document.body).color,
      }
    })
    for (const [key, value] of Object.entries(expected[theme])) {
      const ok = actual[key] === value
      if (!ok) failed = true
      console.log(`${ok ? 'ok  ' : 'FAIL'} ${theme} ${key}: ${actual[key]}${ok ? '' : ` (expected ${value})`}`)
    }
    await context.close()
  }
} finally {
  await browser.close()
}
if (failed) process.exitCode = 1

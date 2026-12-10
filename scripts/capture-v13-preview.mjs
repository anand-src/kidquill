// Temporary capture/verification for the v1.3.0 UI previews.
import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const out = 'artifacts/redesign-v1.3.0/ui-preview'
const base = 'http://127.0.0.1:5173'
await mkdir(out, { recursive: true })
const browser = await chromium.launch()
const surfaces = ['header', 'menu', 'type', 'buttons', 'glass', 'courses', 'lesson']
const sizes = [{ name: 'desktop', width: 1440, height: 1000 }, { name: 'mobile', width: 390, height: 844 }]
const problems = []
for (const surface of surfaces) {
  for (const theme of ['light', 'dark']) {
    for (const size of sizes) {
      const page = await browser.newPage({ viewport: { width: size.width, height: size.height } })
      const errors = []
      page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(`${base}/#/__v13/${surface}?chrome=0&theme=${theme}`)
      await page.waitForSelector('.pv', { timeout: 15000 })
      await page.waitForTimeout(300)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      if (overflow > 1) problems.push(`${surface}/${theme}/${size.name}: overflow ${overflow}px`)
      if (errors.length) problems.push(`${surface}/${theme}/${size.name}: ${errors.join(' | ')}`)
      await page.screenshot({ path: `${out}/${surface}-${theme}-${size.name}.png`, fullPage: true })
      await page.close()
    }
  }
}
await browser.close()
console.log(problems.length ? problems.join('\n') : 'No overflow or console errors in 28 v1.3 preview captures.')

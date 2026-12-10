// Temporary capture of the multi-course switcher using dev-only fixtures.
import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const out = 'artifacts/redesign-v1.3.0/course-switcher'
await mkdir(out, { recursive: true })
const browser = await chromium.launch()
for (const theme of ['light', 'dark']) {
  for (const size of [{ name: 'desktop', width: 1440, height: 1000 }, { name: 'mobile', width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height } })
    await page.emulateMedia({ colorScheme: theme })
    await page.goto('http://127.0.0.1:5173/#/learn')
    await page.waitForSelector('.course-switch', { timeout: 15000 })
    await page.click('.course-switch')
    await page.waitForSelector('.course-menu')
    await page.screenshot({ path: `${out}/switcher-${theme}-${size.name}.png`, fullPage: true })
    await page.close()
  }
}
await browser.close()
console.log(`Saved switcher captures to ${out}`)

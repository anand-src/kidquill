/* global chrome */
import { chromium, firefox, webkit, expect } from '@playwright/test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

const url = new URL(process.env.CODEQUIZ_AUDIT_URL ?? 'http://127.0.0.1:4174/')
const artifacts = process.env.CODEQUIZ_BROWSER_DIR ?? 'artifacts/phase2-browser'
mkdirSync(artifacts, { recursive: true })
const entries = [
  ['Chrome', chromium, { channel: 'chrome' }],
  ['Edge', chromium, { channel: 'msedge' }],
  ['Firefox', firefox, {}],
  ['WebKit', webkit, {}],
]
const results = []
const issues = []
const supportedWidths = [320, 360, 390, 430, 768, 1024, 1366, 1440, 1920]
for (const [name, launcher, options] of entries) {
  let browser
  try {
    browser = await launcher.launch(options)
    for (const theme of ['light', 'dark']) {
      const context = await browser.newContext({
        viewport: { width: 844, height: 390 }, hasTouch: true, colorScheme: theme, reducedMotion: 'reduce',
      })
      const page = await context.newPage()
      const errors = []
      page.on('pageerror', error => errors.push(error.message))
      await page.goto(url.href)
      await expect(page.getByRole('heading', { name: 'Build your coding skills.' })).toBeVisible()
      await page.getByRole('link', { name: 'Start learning' }).tap()
      await page.getByRole('button', { name: 'Start quiz' }).tap()
      const heading = page.getByRole('heading', { name: 'What will this C code print?' })
      await expect(heading).toBeFocused()
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
      await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
      await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled()
      for (const width of [...supportedWidths, 844]) {
        await page.setViewportSize({ width, height: width === 844 ? 390 : 844 })
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      }
      await page.getByRole('region', { name: 'Code snippet' }).focus()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('group', { name: 'Answer choices' }).getByRole('button').first()).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(page.locator('.feedback')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
      await page.screenshot({ path: `${artifacts}/${name.toLowerCase()}-${theme}-landscape.png`, animations: 'disabled' })
      const snapshot = await page.getByRole('main').ariaSnapshot()
      expect(snapshot).toContain('Answer choices')
      expect(snapshot).toContain('Correct option')
      expect(snapshot).toMatch(/Correct!|Not quite/)
      writeFileSync(`${artifacts}/${name.toLowerCase()}-${theme}.aria.txt`, snapshot)
      await page.reload()
      await expect(page.locator('.feedback')).toBeVisible()
      await page.goto(new URL('/#/learn/c/conditions', url).href)
      await page.getByRole('button', { name: 'Start practice: advanced practice 1' }).click()
      const longPrompt = page.getByRole('heading', { name: /assuming every non-null p here is valid/ })
      await expect(longPrompt).toBeVisible()
      await page.setViewportSize({ width: 320, height: 844 })
      expect(await longPrompt.evaluate(heading => heading.getBoundingClientRect().height > 40 && document.documentElement.scrollWidth <= 320)).toBe(true)
      await page.goto(new URL('/#/learn/c/lesson/program-structure', url).href)
      await expect(page.getByRole('heading', { name: 'Introduction and syntax' })).toBeFocused()
      for (const width of supportedWidths) {
        await page.setViewportSize({ width, height: 844 })
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      }
      await page.setViewportSize({ width: 390, height: 844 })
      await page.screenshot({ path: `${artifacts}/${name.toLowerCase()}-${theme}-reading.png`, animations: 'disabled' })
      await page.goto(new URL('/#/adaptive?mode=diagnostic', url).href)
      const mode = page.getByRole('combobox', { name: 'Practice mode' })
      await expect(mode).toBeVisible()
      await mode.focus()
      await page.keyboard.press('Tab')
      await expect(page.getByRole('combobox', { name: 'Questions' })).toBeFocused()
      for (const width of supportedWidths) {
        await page.setViewportSize({ width, height: 844 })
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      }
      await page.setViewportSize({ width: 390, height: 844 })
      await page.screenshot({ path: `${artifacts}/${name.toLowerCase()}-${theme}-adaptive.png`, animations: 'disabled' })
      expect(errors).toEqual([])
      results.push({ browser: name, version: browser.version(), theme, portraitAndLandscape: [...supportedWidths, 844], readingWidths: 'passed', adaptiveWidths: 'passed', keyboard: 'passed', touch: 'passed', ariaSnapshot: 'passed', sessionReload: 'passed', longPrompt: 'passed' })
      await context.close()
    }
  } catch (error) { issues.push(`${name}: ${error.message}`) }
  finally { await browser?.close() }
}

const root = mkdtempSync(join(process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'Temp', 'opencode') : tmpdir(), 'codequiz-zoom-'))
let zoomContext
try {
  const extension = join(root, 'extension')
  mkdirSync(extension)
  writeFileSync(join(extension, 'manifest.json'), JSON.stringify({
    manifest_version: 3, version: '1.0.0', name: 'CodeQuiz isolated zoom test',
    permissions: ['tabs'], host_permissions: [`${url.protocol}//${url.hostname}/*`],
    background: { service_worker: 'worker.js' },
  }))
  writeFileSync(join(extension, 'worker.js'), 'chrome.runtime.onInstalled.addListener(() => {});')
  zoomContext = await chromium.launchPersistentContext(join(root, 'profile'), {
    channel: 'chromium', args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
    viewport: { width: 1280, height: 900 }, colorScheme: 'dark', reducedMotion: 'reduce',
  })
  const worker = zoomContext.serviceWorkers()[0] ?? await zoomContext.waitForEvent('serviceworker', { timeout: 15_000 })
  const page = zoomContext.pages()[0]
  await page.goto(url.href)
  await expect(page.getByRole('heading', { name: 'Build your coding skills.' })).toBeVisible()
  const before = await page.evaluate(() => ({ width: innerWidth, ratio: devicePixelRatio }))
  const zoom = await worker.evaluate(async origin => {
    const [tab] = (await chrome.tabs.query({})).filter(candidate => candidate.url?.startsWith(origin))
    await chrome.tabs.setZoom(tab.id, 2)
    return chrome.tabs.getZoom(tab.id)
  }, url.origin)
  await expect.poll(() => page.evaluate(() => devicePixelRatio)).toBe(before.ratio * 2)
  for (const route of ['/', '/#/learn', '/#/learn/c', '/#/learn/c/fundamentals', '/#/learn/c/lesson/program-structure', '/#/adaptive', '/#/progress', '/#/bookmarks', '/#/settings']) {
    await page.goto(new URL(route, url).href)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    if (route.endsWith('/adaptive')) await expect(page.getByLabel('Practice mode')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await page.goto(new URL('/#/learn/c/fundamentals', url).href)
  await page.getByRole('button', { name: 'Start quiz' }).click()
  await page.getByRole('button', { name: '15', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Correct!' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.screenshot({ path: `${artifacts}/chromium-200-percent.png`, animations: 'disabled' })
  results.push({ browser: 'Playwright Chromium', zoom, initial: before, effective: await page.evaluate(() => ({ width: innerWidth, ratio: devicePixelRatio })), routes: 10, result: 'passed' })
} catch (error) { issues.push(`Browser zoom: ${error.message}`) }
finally { await zoomContext?.close(); rmSync(root, { recursive: true, force: true, maxRetries: 4 }) }

writeFileSync(`${artifacts}/matrix.json`, `${JSON.stringify({ url: url.href, results, issues }, null, 2)}\n`)
console.log(JSON.stringify({ results, issues }, null, 2))
if (issues.length) process.exitCode = 1

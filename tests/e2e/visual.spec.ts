import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const widths = [320, 360, 390, 430, 768, 1024, 1366, 1440, 1920]
const captures = new Map([[390, 'mobile'], [768, 'tablet'], [1440, 'desktop']])
const views = [
  { path: '/', name: 'overview', heading: 'Overview' },
  { path: '/#/learn', name: 'learn', heading: 'Learn' },
  { path: '/#/learn/c', name: 'roadmap', heading: 'C Programming' },
  { path: '/#/learn/python', name: 'python-roadmap', heading: 'Python Programming' },
  { path: '/#/learn/python/py-getting-started', name: 'python-practice', heading: 'Getting started' },
  { path: '/#/learn/python/lesson/python-introduction', name: 'python-lesson', heading: 'Introduction to Python' },
  { path: '/#/learn/c/fundamentals', name: 'lesson', heading: 'Programming fundamentals' },
  { path: '/#/learn/c/lesson/program-structure', name: 'reading-lesson', heading: 'Introduction and syntax' },
  { path: '/#/progress', name: 'progress', heading: 'Your progress' },
  { path: '/#/adaptive', name: 'adaptive', heading: 'Personalized practice' },
  { path: '/#/bookmarks', name: 'saved', heading: 'Saved questions' },
  { path: '/#/settings', name: 'settings', heading: 'Settings' },
  { path: '/#/account', name: 'account', heading: 'Account' },
]
for (const width of widths) for (const scheme of ['light', 'dark'] as const) {
  test(`${width}px ${scheme}: major screens fit and work`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 950 })
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    const failures: string[] = []
    page.on('pageerror', error => failures.push(error.message))
    page.on('console', message => { if (message.type() === 'error') failures.push(message.text()) })
    page.on('response', response => { if (response.status() >= 400) failures.push(`${response.status()} ${response.url()}`) })
    const capture = captures.get(width)
    const dir = `${process.env.CODEQUIZ_SCREENSHOTS_DIR ?? 'artifacts/screenshots'}/${capture ?? 'other'}/${scheme}`
    if (capture) mkdirSync(dir, { recursive: true })
    async function check(name: string) {
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      expect(await page.locator('main').evaluate(element => {
        return [...element.querySelectorAll<HTMLElement>('.button, .icon-button, .answer')].every(button => button.getBoundingClientRect().height >= 48)
      })).toBe(true)
      if (capture) {
        await page.evaluate(() => document.fonts.ready.then(() => true))
        await page.mouse.move(0, 0)
        await page.screenshot({ path: `${dir}/${name}.png`, animations: 'disabled' })
      }
    }
    for (const { path, name, heading } of views) {
      await page.goto(path)
      await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
      if (name === 'adaptive') await expect(page.getByRole('button', { name: 'Start personalized quiz' })).toBeEnabled()
      await check(name)
    }
    await page.goto('/#/learn/c/fundamentals')
    await page.getByRole('button', { name: 'Start quiz' }).click()
    await expect(page.getByRole('heading', { name: 'What will this C code print?' })).toBeVisible()
    await check('quiz')
    const region = page.getByRole('region', { name: 'Code snippet' })
    const overflow = await region.evaluate(element => {
      const code = element.querySelector('code')!
      const original = [...code.childNodes]
      code.textContent = 'long_identifier_'.repeat(30)
      const result = { internal: element.scrollWidth > element.clientWidth, page: document.documentElement.scrollWidth }
      code.replaceChildren(...original)
      return result
    })
    expect(overflow.internal).toBe(true)
    expect(overflow.page).toBeLessThanOrEqual(width)
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Saved', exact: true })).toBeVisible()
    for (let i = 0; i < 6; i++) {
      const choices = page.getByRole('group', { name: 'Answer choices' })
      await (i === 0 ? choices.getByRole('button', { name: '10', exact: true }) : choices.getByRole('button').first()).click()
      if (i === 5) await page.getByRole('button', { name: 'Check answer' }).click()
      if (i === 0) {
        await expect(page.locator('.feedback')).toBeVisible()
        await check('quiz-feedback')
      }
      await page.getByRole('button', { name: i === 5 ? 'See results' : 'Continue' }).click()
    }
    await expect(page.getByText('LESSON COMPLETE')).toBeVisible()
    await check('results')
    await page.goto('/#/progress')
    await expect(page.getByRole('heading', { name: 'Estimated topic mastery' })).toBeVisible()
    await check('progress-activity')
    await page.goto('/#/bookmarks')
    await expect(page.getByText('What will this C code print?')).toBeVisible()
    await check('saved-questions')
    await page.getByRole('button', { name: 'Practice' }).click()
    await expect(page.getByRole('heading', { name: 'What will this C code print?' })).toBeVisible()
    expect(failures).toEqual([])
  })
}

test.describe('loading and recovery states', () => {
  test.use({ serviceWorkers: 'block' })
  for (const scheme of ['light', 'dark'] as const) {
    test(`${scheme}: curriculum loading and unavailable session`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      const dir = `artifacts/screenshots/mobile/${scheme}`
      mkdirSync(dir, { recursive: true })
      let release!: () => void
      const hold = new Promise<void>(resolve => { release = resolve })
      await page.route('**/assets/c-*.js', async route => { await hold; await route.continue() })
      try {
        await page.goto('/#/learn/c/fundamentals')
        await expect(page.getByRole('status')).toHaveText('Loading practice sets…')
        await page.screenshot({ path: `${dir}/loading.png` })
      } finally { release() }
      await expect(page.getByRole('button', { name: 'Start quiz' })).toBeVisible()
      await page.goto('/#/quiz/unavailable-session')
      await expect(page.getByRole('heading', { name: 'Session unavailable' })).toBeVisible()
      await page.screenshot({ path: `${dir}/unavailable-session.png` })
      await page.getByRole('link', { name: 'Back to Learn' }).click()
      await expect(page.getByRole('heading', { name: 'Learn', exact: true })).toBeVisible()
    })
  }
})

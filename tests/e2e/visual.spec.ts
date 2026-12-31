import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import axe from 'axe-core'
import { checkAnswer, openCoreQuiz } from './quiz-fixtures'

const widths = [320, 360, 390, 430, 768, 1024, 1366, 1440, 1920]
const captures = new Map([[390, 'mobile'], [768, 'tablet'], [1440, 'desktop']])
const views = [
  { path: '/', name: 'home', heading: 'Welcome to Kidquill' },
  { path: '/#/practice', name: 'practice', heading: 'Practice' },
  { path: '/#/practice/python', name: 'language-selection', heading: 'Topics in Python Programming' },
  { path: '/#/practice/python/py-getting-started', name: 'topic-selection', heading: 'Topic Practice' },
  { path: '/#/practice/c/fundamentals', name: 'quiz-configuration', heading: 'Topic Practice' },
  { path: '/#/practice/c/fundamentals?mode=quick', name: 'quick-quiz', heading: 'Quick Quiz' },
  { path: '/#/progress', name: 'progress', heading: 'Your progress' },
  { path: '/#/practice?mode=mixed', name: 'personalized', heading: 'Personalized Practice' },
  { path: '/#/practice?mode=mistakes', name: 'mistake-review', heading: 'Mistake Review' },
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
    const dir = `${process.env.CODEQUIZ_SCREENSHOTS_DIR ?? 'artifacts/v1.5.0/screenshots'}/${capture ?? 'other'}/${scheme}`
    await page.route('**/rest/v1/**', route => route.fulfill({ json: [] }))
    await page.route('**/rest/v1/rpc/kidquill_leaderboard', route => route.fulfill({ json: {
      period: 'weekly', language: 'overall', timeZone: 'Asia/Kolkata', start: null, end: null, entries: [], total: 0, hasMore: false,
    } }))
    if (capture) mkdirSync(dir, { recursive: true })
    async function check(name: string) {
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      expect(await page.locator('main').evaluate(element => {
        return [...element.querySelectorAll<HTMLElement>('.button, .icon-button, .answer')].filter(button => button.checkVisibility())
          .every(button => button.getBoundingClientRect().height >= 48)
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
      if (name === 'home') await expect(page.getByRole('heading', { name: 'Question banks' })).toBeVisible()
      if (name === 'personalized') await expect(page.getByRole('button', { name: 'Start Practice' })).toBeEnabled()
      await check(name)
    }
    await openCoreQuiz(page)
    await expect(page.getByRole('heading', { name: 'What will this C code print?' })).toBeVisible()
    await check('code-output')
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
      if (i === 1) await check('multiple-choice')
      await checkAnswer(page)
      if (i === 0) {
        await expect(page.locator('.feedback')).toBeVisible()
        await check('incorrect-feedback')
      }
      await page.getByRole('button', { name: i === 5 ? 'See results' : 'Continue' }).click()
    }
    await expect(page.getByRole('heading', { name: 'Quiz results' })).toBeVisible()
    await check('results')
    await page.goto('/#/practice/c?mode=mistakes')
    await expect(page.getByRole('button', { name: 'Start Practice' })).toBeEnabled()
    await check('mistake-review')
    await page.goto('/#/progress')
    await expect(page.getByRole('heading', { name: /Estimated topic mastery/ })).toBeVisible()
    await check('progress-activity')
    await page.goto('/#/bookmarks')
    await expect(page.getByText('What will this C code print?')).toBeVisible()
    await check('saved-questions')
    await page.getByRole('button', { name: 'Practice', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'What will this C code print?' })).toBeVisible()
    await page.getByRole('button', { name: '15', exact: true }).click()
    await checkAnswer(page)
    await expect(page.getByRole('heading', { name: 'Correct!' })).toBeVisible()
    await check('correct-feedback')
    await page.goto('/#/practice/python?mode=mock')
    await page.getByRole('button', { name: 'Start Mock Test' }).click()
    await page.getByRole('button', { name: 'Start new quiz' }).click()
    await expect(page.getByRole('button', { name: 'Submit Mock Test' })).toBeVisible()
    await check('mock-test')
    expect(failures).toEqual([])
  })
}

test.describe('loading and recovery states', () => {
  test.use({ serviceWorkers: 'block' })
  for (const scheme of ['light', 'dark'] as const) {
    test(`${scheme}: curriculum loading and unavailable session`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      const dir = `artifacts/v1.5.0/screenshots/mobile/${scheme}`
      mkdirSync(dir, { recursive: true })
      let release!: () => void
      const hold = new Promise<void>(resolve => { release = resolve })
      await page.route('**/assets/c-*.js', async route => { await hold; await route.continue() })
      try {
        await page.goto('/#/learn/c/fundamentals')
        await expect(page.getByText('Loading questions…', { exact: true })).toBeVisible()
        await page.screenshot({ path: `${dir}/loading.png` })
      } finally { release() }
      await expect(page.getByRole('button', { name: 'Start Practice' })).toBeEnabled()
      await page.goto('/#/quiz/unavailable-session')
      await expect(page.getByRole('heading', { name: 'Session unavailable' })).toBeVisible()
      await page.screenshot({ path: `${dir}/unavailable-session.png` })
      await page.getByRole('link', { name: 'Back to Practice' }).click()
      await expect(page.getByRole('heading', { name: 'Practice', exact: true })).toBeVisible()
    })
  }
})

test('home, quiz configuration and a code question pass the axe WCAG checks in both themes', async ({ page }) => {
  await page.route('**/rest/v1/**', route => route.fulfill({ json: [] }))
  await page.setViewportSize({ width: 390, height: 844 })
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    for (const screen of ['home', 'practice', 'quiz']) {
      if (screen === 'quiz') {
        await openCoreQuiz(page)
        await expect(page.getByRole('region', { name: 'Code snippet' })).toBeVisible()
      } else {
        await page.goto(screen === 'home' ? '/' : '/#/practice/c')
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
        if (screen === 'home') await expect(page.getByRole('heading', { name: 'Question banks' })).toBeVisible()
      }
      await page.addScriptTag({ content: axe.source })
      const violations = await page.evaluate(async () => (await (window as Window & { axe?: typeof axe }).axe!.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
      })).violations.map(issue => ({ id: issue.id, targets: issue.nodes.map(node => node.target) })))
      expect(violations, `${screen}, ${colorScheme}`).toEqual([])
    }
  }
})

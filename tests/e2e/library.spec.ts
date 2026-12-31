import { expect, test } from '@playwright/test'
import { libraryCatalogue, openLibrary, stubLibrary } from './library-fixtures'

const widths = [320, 360, 390, 768, 1536]
const viewport = (width: number) => ({ width, height: width < 768 ? (width === 320 ? 640 : width === 360 ? 800 : 844) : width === 768 ? 1024 : 782 })

test.describe('learner quiz library', () => {
  test('keeps the chosen lesson across reload, Back and Forward', async ({ page }) => {
    await stubLibrary(page, libraryCatalogue())
    await openLibrary(page)
    const select = page.getByLabel('Choose a lesson')
    await expect(select).toHaveValue('java-lesson-01')
    await select.selectOption('java-lesson-25')
    await expect(page.getByRole('heading', { name: /Java lesson 25/ })).toBeVisible()
    await expect(page).toHaveURL(/lesson=java-lesson-25/)
    await page.reload()
    await expect(page.getByLabel('Choose a lesson')).toHaveValue('java-lesson-25', { timeout: 15_000 })
    await page.goBack()
    await expect(page.getByLabel('Choose a lesson')).toHaveValue('java-lesson-01', { timeout: 15_000 })
    await page.goForward()
    await expect(page.getByLabel('Choose a lesson')).toHaveValue('java-lesson-25', { timeout: 15_000 })
  })

  test('falls back safely for an unknown lesson id once loaded', async ({ page }) => {
    await stubLibrary(page, libraryCatalogue())
    await openLibrary(page, '/#/library?lesson=java-lesson-99&keep=1')
    await expect(page.getByLabel('Choose a lesson')).toHaveValue('java-lesson-01')
    await expect(page).toHaveURL(/lesson=java-lesson-01/)
    await expect(page).toHaveURL(/keep=1/)
  })

  test('shows eight exercises first, expands to all forty and resets on lesson change', async ({ page }) => {
    await stubLibrary(page, libraryCatalogue())
    await openLibrary(page)
    const grid = page.locator('.lesson-quiz-grid')
    await expect(grid.getByRole('button')).toHaveCount(8)
    const showAll = page.getByRole('button', { name: /Show all \(40\)/ })
    await expect(showAll).toHaveAttribute('aria-expanded', 'false')
    const controls = await showAll.getAttribute('aria-controls')
    await showAll.click()
    await expect(page.locator(`#${controls}`).getByRole('button')).toHaveCount(40)
    await expect(page.getByRole('button', { name: /Show fewer/ })).toHaveAttribute('aria-expanded', 'true')
    const labels = await page.locator('.lesson-quiz').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')))
    expect(new Set(labels).size).toBe(40)
    await page.getByLabel('Choose a lesson').selectOption('java-lesson-02')
    await expect(page.locator('.lesson-quiz-grid').getByRole('button')).toHaveCount(8)
    await expect(page.getByRole('button', { name: /Show all \(40\)/ })).toHaveAttribute('aria-expanded', 'false')
  })

  test('features a daily quiz once and hides its matching quiz from the flat list', async ({ page }) => {
    await stubLibrary(page, libraryCatalogue({
      dailies: [{ id: 'python-basics-10' }],
      extraQuizzes: [
        { id: 'python-basics-10', title: 'Python Basics: 10 Mixed Questions' },
        { id: 'python-basics-11', title: 'Python Basics: 10 Mixed Questions' },
      ],
    }))
    await openLibrary(page)
    await expect(page.getByRole('heading', { name: 'Python Basics: 10 Mixed Questions' })).toHaveCount(1)
    await expect(page.getByText(/\d{1,2} [A-Z][a-z]{2} \d{4} · IST/)).toBeVisible()
    await expect(page.getByText(/Asia\/Kolkata/)).toHaveCount(0)
    await expect(page.locator('.daily-card').getByRole('button', { name: 'Start Python Basics: 10 Mixed Questions' })).toBeVisible()
  })

  test('keeps a same-id quiz when the daily uses another version', async ({ page }) => {
    await stubLibrary(page, libraryCatalogue({
      dailies: [{ id: 'python-basics-10', version: 2 }],
      extraQuizzes: [{ id: 'python-basics-10', title: 'Python Basics: 10 Mixed Questions' }],
    }))
    await openLibrary(page)
    await expect(page.getByRole('heading', { name: 'Python Basics: 10 Mixed Questions' })).toHaveCount(1)
    await expect(page.getByRole('heading', { name: 'Daily version 2' })).toHaveCount(0)
    await expect(page.getByText(/1 available/)).toBeVisible()
  })

  test('supports zero, one and three daily cards and one date per group', async ({ page }) => {
    await stubLibrary(page, libraryCatalogue())
    await openLibrary(page)
    await expect(page.getByText('No daily quiz is available today.')).toBeVisible()
    await expect(page.locator('.daily-card')).toHaveCount(0)

    await page.unroute('**/rest/v1/rpc/kidquill_published_catalog')
    await stubLibrary(page, libraryCatalogue({
      dailies: [{ id: 'java-start-01-01' }, { id: 'java-start-01-02' }, { id: 'java-start-01-03', date: '2026-12-16' }],
    }))
    await page.reload()
    await expect(page.locator('.daily-card')).toHaveCount(3)
    await expect(page.locator('.daily-group')).toHaveCount(2)
    await expect(page.locator('.daily-date')).toHaveCount(2)
    const names = await page.locator('.daily-actions .button').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')))
    expect(new Set(names).size).toBe(names.length)
  })

  test('an expired daily is not featured but its quiz stays playable', async ({ page }) => {
    await stubLibrary(page, libraryCatalogue({
      dailies: [{ id: 'python-basics-10', availableForMs: 0 }],
      extraQuizzes: [{ id: 'python-basics-10', title: 'Python Basics: 10 Mixed Questions' }],
    }))
    await openLibrary(page)
    await expect(page.locator('.daily-card')).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Start Python Basics: 10 Mixed Questions' })).toBeVisible()
  })

  test('reserves the refresh status and keeps content in place', async ({ page }) => {
    await stubLibrary(page, libraryCatalogue())
    await openLibrary(page)
    const section = page.locator('#library-course')
    await expect(section).toBeVisible()
    const offset = () => section.evaluate(element => element.getBoundingClientRect().top + window.scrollY)
    const before = await offset()
    await page.evaluate(() => window.dispatchEvent(new Event('focus')))
    await page.waitForTimeout(800)
    expect(await offset()).toBe(before)
  })

  test('keeps the last downloaded catalogue when the network fails', async ({ page }) => {
    await stubLibrary(page, libraryCatalogue())
    await openLibrary(page)
    await expect(page.locator('#library-course')).toBeVisible()
    await page.unroute('**/rest/v1/rpc/kidquill_published_catalog')
    // Registered last, so it wins over the generic API stub.
    await page.route('**/rest/v1/rpc/kidquill_published_catalog', route => route.abort())
    await page.reload()
    await expect(page.getByText('Showing the last downloaded catalogue.')).toBeVisible()
    await expect(page.locator('#library-course')).toBeVisible()
  })

  test('resumes an active exercise from the library', async ({ page }) => {
    test.setTimeout(120_000)
    await stubLibrary(page, libraryCatalogue({ lessons: 2, quizzesPerLesson: 40 }))
    await openLibrary(page)
    await page.getByRole('button', { name: 'Next quiz' }).click()
    await expect(page).toHaveURL(/#\/quiz\//)
    // Answer one question, then leave the quiz saved.
    await page.getByRole('group', { name: 'Answer choices' }).getByRole('button').first().click()
    await page.getByRole('button', { name: 'Check answer' }).click()
    await page.getByRole('button', { name: 'Exit quiz' }).click()
    await page.getByRole('link', { name: 'Save and exit' }).click()
    await page.goto('/#/library')
    await expect(page.getByRole('region', { name: 'Quiz in progress' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Quiz 01 of 40: resume/ })).toBeVisible()
    await page.getByRole('region', { name: 'Quiz in progress' }).getByRole('link', { name: 'Resume' }).click()
    await expect(page).toHaveURL(/#\/quiz\//)
    await expect(page.getByRole('group', { name: 'Answer choices' })).toBeVisible()
  })

  for (const width of widths) for (const scheme of ['light', 'dark'] as const) {
    test(`${width}px ${scheme}: no overflow, compact Java section and reachable last action`, async ({ page }) => {
      await page.setViewportSize(viewport(width))
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await stubLibrary(page, libraryCatalogue({ lessonTitle: index => `Lesson ${index} with a deliberately long descriptive title that must wrap safely` }))
      await openLibrary(page)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      const course = await page.locator('#library-course').boundingBox()
      expect(course!.height).toBeLessThan(1400)
      const select = await page.getByLabel('Choose a lesson').boundingBox()
      expect(select!.height).toBeGreaterThanOrEqual(44)
      expect(select!.width).toBeLessThanOrEqual(width)
      if (width <= 800) {
        await page.getByRole('button', { name: 'My attempts' }).focus()
        await page.waitForTimeout(200)
        const clear = await page.evaluate(() => {
          const nav = document.querySelector('.mobile-nav')?.getBoundingClientRect()
          const active = document.activeElement?.getBoundingClientRect()
          return !nav || !active || active.bottom <= nav.top + 1
        })
        expect(clear).toBe(true)
      }
    })
  }
})

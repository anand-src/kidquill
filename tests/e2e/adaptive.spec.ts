import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { coreQuestions } from '../../src/data/questions/c'
import { checkAnswer, openCoreQuiz } from './quiz-fixtures'

test('starts a diagnostic, retains an offline answer and reports first-answer evidence', async ({ page, context }) => {
  await page.goto('/#/adaptive?mode=mixed')
  await page.getByRole('combobox', { name: 'Questions', exact: true }).selectOption('10')
  await expect(page.getByText('10 of 10 requested questions', { exact: false })).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  await page.getByRole('combobox', { name: 'Questions', exact: true }).selectOption('10')
  await page.getByRole('button', { name: 'Start Practice' }).click()
  await context.setOffline(true)
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button').first().click()
  await checkAnswer(page)
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
  await page.reload()
  await expect(page.getByRole('heading', { name: /^(Correct!|Not quite)$/ })).toBeVisible()
  await page.goto('/#/progress')
  await expect(page.getByText('Insufficient evidence', { exact: true })).toBeVisible()
  await page.goto('/#/adaptive?mode=revision')
  await expect(page.getByText(/UTC · upcoming/)).toBeVisible()
})

test('shows explainable weak practice and misconception evidence from a completed set', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-08T10:00:00Z'))
  await openCoreQuiz(page)
  const questions = coreQuestions.filter(question => question.topic === 'fundamentals')
  for (const [index, question] of questions.entries()) {
    const wrong = question.options.find(option => !question.correctOptionIds.includes(option.id))!
    await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: wrong.text, exact: true }).click()
    await checkAnswer(page)
    await page.getByRole('button', { name: index + 1 === questions.length ? 'See results' : 'Continue' }).click()
  }
  await expect(page).toHaveURL(/#\/results\/[^/]+$/)
  await openCoreQuiz(page, 'operators')
  await page.getByRole('button', { name: '3.5', exact: true }).click()
  await checkAnswer(page)
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
  await page.goto('/#/progress')
  await expect(page.getByText('Needs practice', { exact: true })).toBeVisible()
  await expect(page.getByText('6 first answers in estimate · 6 distinct')).toBeVisible()
  await expect(page.getByText('mapped option · 1 question')).toBeVisible()
  const dir = 'artifacts/phase4/screenshots'
  mkdirSync(dir, { recursive: true })
  for (const [scheme, width] of [['light', 1440], ['dark', 390]] as const) {
    await page.setViewportSize({ width, height: 900 })
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
    await expect(page.locator('html')).toHaveAttribute('data-theme', scheme)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    await page.screenshot({ path: `${dir}/populated-progress-${scheme}.png`, fullPage: true, animations: 'disabled' })
  }
  await page.getByRole('link', { name: 'Personalized Practice' }).click()
  await expect(page.getByRole('heading', { name: 'Personalized Practice', exact: true })).toBeVisible()
  await expect(page).toHaveURL(/mode=mixed/)
  await expect(page.getByRole('button', { name: 'Start Practice' })).toBeEnabled()
})

test('reopens a local revision plan, postpones an item and completes a due session', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-07T23:00:00Z'))
  await openCoreQuiz(page)
  await page.getByRole('button', { name: '15', exact: true }).click()
  await checkAnswer(page)
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
  await page.clock.setFixedTime(new Date('2026-12-08T01:00:00Z'))
  await page.goto('/#/adaptive?mode=revision')
  await expect(page.getByText(/UTC · today/)).toBeVisible()
  await page.getByRole('button', { name: 'Postpone one day' }).click()
  await expect(page.getByText(/UTC · upcoming/)).toBeVisible()
  await page.reload()
  await expect(page.getByText(/UTC · upcoming/)).toBeVisible()
  await page.clock.setFixedTime(new Date('2026-12-09T20:00:00Z'))
  await page.reload()
  await page.getByRole('button', { name: 'Start Practice' }).click()
  await page.getByRole('button', { name: 'Start new quiz' }).click()
  await page.getByRole('button', { name: '15', exact: true }).click()
  await checkAnswer(page)
  await page.getByRole('button', { name: 'See results' }).click()
  await expect(page.getByRole('heading', { name: 'Quiz results' })).toBeVisible()
})

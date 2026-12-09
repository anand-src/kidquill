import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { coreQuestions } from '../../src/data/questions/c'

test('starts a diagnostic, retains an offline answer and reports first-answer evidence', async ({ page, context }) => {
  await page.goto('/#/adaptive?mode=mixed')
  await expect(page.getByText('This session uses the beginner diagnostic.', { exact: false })).toBeVisible()
  await page.getByLabel('Questions', { exact: true }).selectOption('10')
  await expect(page.getByText('10 of 10 requested questions', { exact: false })).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  await page.getByLabel('Questions', { exact: true }).selectOption('10')
  await page.getByRole('button', { name: 'Start personalized quiz' }).click()
  await context.setOffline(true)
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button').first().click()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
  await page.reload()
  await expect(page.getByRole('heading', { name: /^(Correct!|Not quite)$/ })).toBeVisible()
  await page.goto('/#/progress')
  await expect(page.getByText('Insufficient evidence', { exact: true })).toBeVisible()
  await page.goto('/#/adaptive?mode=revision')
  await expect(page.getByText('Upcoming revision · 1')).toBeVisible()
})

test('shows explainable weak practice and misconception evidence from a completed set', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-08T10:00:00Z'))
  await page.goto('/#/learn/c/fundamentals')
  await page.getByRole('button', { name: 'Start quiz' }).click()
  const questions = coreQuestions.filter(question => question.topic === 'fundamentals')
  for (const [index, question] of questions.entries()) {
    const wrong = question.options.find(option => !question.correctOptionIds.includes(option.id))!
    await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: wrong.text, exact: true }).click()
    if (question.type === 'multiple') await page.getByRole('button', { name: 'Check answer' }).click()
    await page.getByRole('button', { name: index + 1 === questions.length ? 'See results' : 'Continue' }).click()
  }
  await expect(page).toHaveURL(/#\/results\/[^/]+$/)
  await page.goto('/#/learn/c/operators')
  await page.getByRole('button', { name: 'Start quiz' }).click()
  await page.getByRole('button', { name: '3.5', exact: true }).click()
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
  await page.getByRole('link', { name: 'Improve weak topics' }).click()
  await expect(page.getByLabel('Practice mode')).toHaveValue('weak')
  await expect(page.getByRole('button', { name: 'Start personalized quiz' })).toBeEnabled()
})

test('reopens a local revision plan, postpones an item and completes a due session', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-07T23:00:00Z'))
  await page.goto('/#/learn/c/fundamentals')
  await page.getByRole('button', { name: 'Start quiz' }).click()
  await page.getByRole('button', { name: '15', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
  await page.clock.setFixedTime(new Date('2026-12-08T01:00:00Z'))
  await page.goto('/#/adaptive?mode=revision')
  await expect(page.getByText('Due today · 1')).toBeVisible()
  await page.getByRole('button', { name: /Postpone revision/ }).click()
  await expect(page.getByText('Upcoming revision · 1')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Upcoming revision · 1')).toBeVisible()
  await page.clock.setFixedTime(new Date('2026-12-09T20:00:00Z'))
  await page.reload()
  await page.getByRole('button', { name: 'Start personalized quiz' }).click()
  await page.getByRole('button', { name: '15', exact: true }).click()
  await page.getByRole('button', { name: 'See results' }).click()
  await expect(page.getByText('REVISION COMPLETE', { exact: true })).toBeVisible()
})

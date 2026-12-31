import { expect, test } from '@playwright/test'
import { checkAnswer, openCoreQuiz } from '../e2e/quiz-fixtures'

test('progressive hints, instant feedback, Hinglish explanation and similar practice stay local', async ({ page, baseURL }, info) => {
  const external: string[] = []
  await page.route('**/*', route => {
    const origin = new URL(route.request().url()).origin
    if (origin === baseURL) return route.continue()
    external.push(origin)
    return route.abort()
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await openCoreQuiz(page, 'operators')
  await page.getByText('Learning assistance · authored guidance', { exact: true }).click()
  await expect(page.getByRole('button', { name: 'Explain my mistake' })).toHaveCount(0)
  await page.getByLabel('Explanation language').selectOption('hinglish')
  await page.getByRole('button', { name: 'Hint level 1' }).click()
  const guidance = page.getByRole('status').filter({ hasText: 'Authored guidance' })
  await expect(guidance).toContainText('Pehle operands ke types')
  await page.getByRole('button', { name: 'Hint level 2' }).click()
  await expect(guidance).toContainText('floating-point')
  await page.getByRole('button', { name: 'Hint level 3' }).click()
  await expect(guidance).toContainText('whole quotient')
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: '3.5', exact: true }).click()
  await checkAnswer(page)
  await expect(page.getByRole('heading', { name: 'Not quite' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
  await page.getByRole('button', { name: 'Explain my mistake' }).click()
  await expect(guidance).toContainText('Authored guidance · Hinglish')
  await expect(guidance).toContainText('Yahan ek common confusion')
  await page.getByRole('button', { name: 'Similar question' }).click()
  await expect(page.getByRole('heading', { name: 'Similar verified question · unscored' })).toBeVisible()
  for (const width of [320, 360, 390, 430, 768, 1024, 1366, 1440, 1920]) {
    await page.setViewportSize({ width, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: info.outputPath('quiz-dark.png'), fullPage: true, animations: 'disabled' })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/#/learn/c/lesson/conversions-constants')
  await expect(page).toHaveURL(/#\/practice\/c\/variables$/)
  await expect(page.getByRole('heading', { name: 'Type conversion and constants' })).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('related-practice-light.png'), fullPage: true, animations: 'disabled' })
  expect(external).toEqual([])
})

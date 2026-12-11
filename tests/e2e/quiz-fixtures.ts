import type { Page } from '@playwright/test'

export async function openCoreQuiz(page: Page, topic = 'fundamentals') {
  await page.goto(`/#/practice/c/${topic}`)
  await page.getByText('Curated sets & assessments', { exact: true }).click()
  await page.getByRole('button', { name: /^Core questions/ }).click()
  const confirm = page.getByRole('button', { name: 'Start new quiz' })
  if (await confirm.isVisible()) await confirm.click()
}

export async function checkAnswer(page: Page) {
  await page.getByRole('button', { name: 'Check answer', exact: true }).click()
}

import { expect, test } from '@playwright/test'
import { questions } from '../../src/data/questions/c'
import { openCoreQuiz } from './quiz-fixtures'

const first = questions.find(question => question.topic === 'fundamentals')!

test('Home resumes the unfinished C quiz by ID even when Python is the selected course', async ({ page }) => {
  await openCoreQuiz(page)
  await page.waitForURL(/#\/quiz\//)
  const id = page.url().split('/').pop()!
  await page.getByRole('button', { name: 'Exit quiz' }).click()
  await page.getByRole('link', { name: 'Save and exit' }).click()
  // Selecting Python as the active course must not change which session is resumed.
  await page.goto('/#/practice/python')
  await expect(page.getByRole('link', { name: 'Python Programming' })).toBeVisible()
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Resume your C quiz' })).toBeVisible()
  const resume = page.getByRole('link', { name: 'Resume Quiz' })
  await expect(resume).toHaveAttribute('href', `#/quiz/${id}`)
  await resume.click()
  await expect(page).toHaveURL(new RegExp(`#/quiz/${id}`))
  await expect(page.getByRole('heading', { name: first.question })).toBeVisible()
})

test('Practice keeps filter values, reports zero eligible questions and names the active language', async ({ page }) => {
  await page.goto('/#/practice/c')
  await page.getByRole('combobox', { name: 'Questions', exact: true }).selectOption('5')
  await page.getByText('More filters', { exact: true }).click()
  await page.getByLabel('Question format').selectOption('multiple')
  await page.getByLabel('Practice status').selectOption('bookmarked')
  // A fresh guest has no bookmarked questions, so the pool is empty.
  await expect(page.getByText(/^0 available · 0 of 5 requested questions/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Start Practice', exact: true })).toBeDisabled()
  await expect(page.getByText('Starting C Programming · no eligible questions')).toBeVisible()
  // Changing language keeps compatible values and clears the incompatible selection.
  await page.getByRole('link', { name: 'Python Programming' }).click()
  await expect(page.getByRole('combobox', { name: 'Questions', exact: true })).toHaveValue('5')
  await expect(page.getByLabel('Practice status')).toHaveValue('bookmarked')
  await expect(page.getByText(/Starting Python Programming/)).toBeVisible()
})

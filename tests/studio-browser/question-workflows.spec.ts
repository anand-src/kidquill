import { expect, test } from '@playwright/test'
import { adminEmail, signIn, studioFixture } from './fixture'

test('creates a question visually, generates its ID and reviews pasted duplicates', async ({ page, context }) => {
  test.setTimeout(90_000)
  const fixture = await studioFixture()
  await fixture.wire(context)
  try {
    await signIn(page, adminEmail)
    await page.goto('/kq-studio-7x9m4v2p/questions/new/manual')
    await expect(page.getByRole('heading', { name: 'Create a question' })).toBeVisible()
    await page.getByRole('combobox', { name: 'Course', exact: true }).selectOption('c')
    await page.getByRole('combobox', { name: 'Topic', exact: true }).selectOption('fundamentals')
    await page.getByRole('textbox', { name: 'Question text' }).fill('Which fixture keyword declares an immutable value in C?')
    await page.getByRole('textbox', { name: 'Option A text' }).fill('const')
    await page.getByRole('textbox', { name: 'Option B text' }).fill('mutable')
    await page.getByRole('radio', { name: 'Correct' }).first().check()
    await page.getByRole('textbox', { name: 'Explanation', exact: true }).fill('The const qualifier tells the compiler that the fixture value must not change.')
    // The identifier is generated from course, topic and question text before saving.
    await page.getByText('Advanced settings', { exact: true }).click()
    await expect(page.getByRole('textbox', { name: 'Stable ID' })).toHaveValue(/^c-fundamentals-which-fixture-keyword/)
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(page.getByText('Draft saved.')).toBeVisible()
    await expect(page).toHaveURL(/questions\/edit\//)
    // The advanced panel may stay open or close depending on the browser's
    // details rendering; read the saved input directly so the assertion is
    // about the persisted read-only state, not the accordion.
    await expect.poll(() => page.evaluate(() => Array.from(document.querySelectorAll('input'))
      .some(input => input.value.startsWith('c-fundamentals-') && input.readOnly)), { timeout: 10_000 }).toBe(true)

    await page.goto('/kq-studio-7x9m4v2p/questions/new/paste')
    await expect(page.getByRole('heading', { name: 'Paste questions' })).toBeVisible()
    await page.getByRole('combobox', { name: 'Course', exact: true }).selectOption('c')
    await page.getByRole('combobox', { name: 'Topic', exact: true }).selectOption('fundamentals')
    await page.getByRole('textbox', { name: 'Paste questions' }).fill(`Q1. Which operator tests whether two values are equal?
A. ==
B. =
Answer: A
Explanation: The equality operator compares two values and yields a boolean.

Q2. Which fixture function prints text?
A. print
B. scan
Answer: A
Explanation: The fixture print function writes text to the output.`)
    await page.getByRole('button', { name: 'Parse questions' }).click()
    await expect(page.getByRole('heading', { name: 'Review before importing' })).toBeVisible()
    await expect(page.getByText(/c-operators-equal/).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Keep anyway' })).toBeVisible()
    await page.getByRole('button', { name: 'Keep anyway' }).click()
    await page.getByRole('checkbox', { name: /I reviewed these questions/ }).check()
    await page.getByRole('button', { name: 'Import 2 selected drafts' }).click()
    await expect(page.getByText(/draft saved\./).first()).toBeVisible()
  } finally {
    await fixture.close()
  }
})

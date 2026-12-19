import { expect, test } from '@playwright/test'

test('plays at most once per tab and always removes itself', async ({ page }) => {
  await page.goto('/')
  const intro = page.getByTestId('kq-intro')
  // The overlay is decorative and never blocks the page underneath.
  await expect(page.getByRole('heading', { name: 'Welcome to Kidquill' })).toBeVisible()
  await expect(intro).toHaveCount(0, { timeout: 4000 })
  expect(await page.evaluate(() => sessionStorage.getItem('kidquill.intro.played.v1'))).toBe('1')
  await page.reload()
  await expect(intro).toHaveCount(0)
})

test('is skipped when reduced motion is requested', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Welcome to Kidquill' })).toBeVisible()
  await expect(page.getByTestId('kq-intro')).toHaveCount(0)
})

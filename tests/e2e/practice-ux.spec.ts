import { expect, test } from '@playwright/test'

// The sticky action only applies below 800px. It must stay visible above the
// fixed bottom navigation, never cover it, and never create horizontal overflow.
for (const width of [360, 390, 768]) {
  test(`${width}px: sticky Start Practice clears the bottom navigation`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/#/practice/c')
    const start = page.getByRole('button', { name: 'Start Practice', exact: true })
    await expect(start).toBeEnabled()
    const box = await start.boundingBox()
    const nav = await page.locator('.mobile-nav').boundingBox()
    expect(box).not.toBeNull()
    expect(nav).not.toBeNull()
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.y + box!.height).toBeLessThanOrEqual(nav!.y + 1)
    expect(box!.y + box!.height).toBeLessThanOrEqual(844)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
    const position = await start.evaluate(element => getComputedStyle(element.closest('.start-row')!).position)
    expect(position).toBe('sticky')
  })
}

test('1024px: the Start action stays in normal flow', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/#/practice/c')
  const start = page.getByRole('button', { name: 'Start Practice', exact: true })
  await expect(start).toBeEnabled()
  expect(await start.evaluate(element => getComputedStyle(element.closest('.start-row')!).position)).toBe('static')
})

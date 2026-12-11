import { expect, test } from '@playwright/test'

test('pre-caches student learning without pre-caching Studio and handles an offline admin route', async ({ page, context }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Practice. Improve. Compete.' })).toBeVisible()
  await page.evaluate(() => navigator.serviceWorker.ready)
  await page.reload()
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  const keys = await page.evaluate(async () => {
    const cachesFound = await caches.keys()
    return (await Promise.all(cachesFound.map(async key => (await (await caches.open(key)).keys()).map(request => request.url)))).flat()
  })
  expect(keys.some(url => /\/assets\/Studio-/.test(url))).toBe(false)
  expect(keys.some(url => /\/assets\/(?:Learn|LessonPage)-/.test(url))).toBe(false)
  await context.setOffline(true)
  await page.goto('/#/learn/c/lesson/program-structure')
  await expect(page).toHaveURL(/#\/practice\/c\/fundamentals$/)
  await page.goto('/kq-studio-7x9m4v2p')
  await expect(page.getByRole('heading', { name: 'Studio requires a connection' })).toBeVisible()
})

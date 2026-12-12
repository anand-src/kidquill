import { expect, test } from '@playwright/test'
import axe from 'axe-core'
import { newStudentEmail, signInStudent, studioFixture } from './fixture'

test('requires profile completion once and enrolls the learner automatically', async ({ page, context, browserName }) => {
  const fixture = await studioFixture()
  await fixture.wire(context)
  try {
    await signInStudent(page, newStudentEmail)
    await page.goto('/#/practice')
    await expect(page).toHaveURL(/profile-setup/)
    await expect(page.getByRole('heading', { name: 'Complete your profile' })).toBeVisible()
    // Firefox's renderer crashes inside axe on this page (Page crashed), not an
    // accessibility violation. The functional test still runs there and the
    // audit runs in Chromium and WebKit.
    if (browserName === 'firefox') test.info().annotations.push({ type: 'accessibility', description: 'axe audit skipped: Firefox renderer crash' })
    else {
      await page.addScriptTag({ content: axe.source })
      const violations = await page.evaluate(async () => (await (window as Window & { axe?: typeof axe }).axe!.run(
        document.querySelector('.auth-panel') ?? document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
        })).violations.map(issue => issue.id))
      expect(violations).toEqual([])
    }
    await page.getByLabel(/Display name/).fill('New Learner')
    await page.getByLabel(/^Username/).fill('new_learner')
    await expect(page.locator('.username-status')).toHaveText(/Available/)
    await page.getByRole('button', { name: 'Review profile' }).click()
    await expect(page.getByRole('heading', { name: 'Confirm your profile' })).toBeVisible()
    await expect(page.getByText('@new_learner', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Confirm and continue' }).click()
    await expect(page).toHaveURL(/#\/practice$/)
    const profile = (await fixture.database.query<{ username: string; display_name: string; leaderboard_enabled: boolean }>(
      `select username,display_name,leaderboard_enabled from public.kidquill_profiles
       where username=$1`, ['new_learner'])).rows[0]
    expect(profile).toMatchObject({ username: 'new_learner', display_name: 'New Learner', leaderboard_enabled: true })
    await page.goto('/#/practice')
    await expect(page).toHaveURL(/#\/practice$/)
    for (const [width, trigger] of [[1440, 'Open profile menu'], [390, 'Profile']] as const) {
      await page.setViewportSize({ width, height: 900 })
      await page.getByRole('button', { name: trigger, exact: true }).click()
      await expect(page.getByRole('dialog', { name: 'Account menu' })).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
      await page.screenshot({ path: `artifacts/v1.5.0/screenshots/profile-menu-${width}.png` })
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog', { name: 'Account menu' })).toHaveCount(0)
    }
  } finally { await fixture.close() }
})

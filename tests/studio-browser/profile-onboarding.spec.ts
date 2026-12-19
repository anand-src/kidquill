import { expect, test } from '@playwright/test'
import axe from 'axe-core'
import { questions } from '../../src/data/questions/c'
import { newStudentEmail, signInStudent, studentEmail, studioFixture } from './fixture'

test('requires profile completion once and enrolls the learner automatically', async ({ page, context, browserName }) => {
  const fixture = await studioFixture()
  await fixture.wire(context)
  try {
    await signInStudent(page, newStudentEmail)
    await page.goto('/#/practice')
    await expect(page).toHaveURL(/profile-setup/)
    await expect(page.getByRole('heading', { name: 'Complete your profile' })).toBeVisible()
    for (const width of [320, 360, 375, 390, 430, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `${width}px`).toBeLessThanOrEqual(width)
    }
    await page.setViewportSize({ width: 1440, height: 900 })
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

test('profile setup never blocks account management or password recovery', async ({ page, context }) => {
  const fixture = await studioFixture()
  await fixture.wire(context)
  try {
    await signInStudent(page, newStudentEmail)
    await page.goto('/#/practice')
    await expect(page).toHaveURL(/profile-setup/)
    // Account management and recovery stay reachable while setup is pending.
    await page.goto('/account')
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
    await page.goto('/reset-password')
    await expect(page.getByRole('heading', { name: /invalid or expired/ })).toBeVisible()
  } finally { await fixture.close() }
})

test('published quiz questions refresh the student counts without double counting', async ({ page, context }) => {
  const fixture = await studioFixture()
  await fixture.wire(context)
  const question = questions.find(item => item.id === 'c-fundamentals-entry')!
  const quiz = (id: string, questionId: string) => JSON.stringify({
    id, kind: 'quiz', title: `Count fixture ${id}`, provenance: { source: 'manual' },
    data: { language: 'c', topic: 'fundamentals', description: 'Count fixture.', difficulty: 'beginner',
      timeLimitMinutes: null, questions: [{ ...question, id: questionId }] },
  })
  try {
    await signInStudent(page, studentEmail)
    await page.goto('/#/')
    const original = '10440 unique questions across C Programming (340), Python Programming (100) and Java Programming (10000).'
    const published = '10441 unique questions across C Programming (341), Python Programming (100) and Java Programming (10000).'
    const reloadInventory = async () => {
      const refreshed = page.waitForResponse(response => response.url().endsWith('/rpc/kidquill_question_inventory') &&
        response.request().method() === 'POST' && response.ok())
      await page.reload()
      await refreshed
    }
    await expect(page.getByText(original)).toBeVisible()
    await fixture.database.query(`insert into public.kidquill_studio_versions(kind,content_id,version,state,payload,published_at)
      values('quiz','count-published',1,'published',$1,clock_timestamp())`, [quiz('count-published', 'c-count-new')])
    await reloadInventory()
    await expect(page.getByText(published)).toBeVisible()
    // A draft is not learner content and must not change the count.
    await fixture.database.query(`insert into public.kidquill_studio_versions(kind,content_id,version,state,payload)
      values('quiz','count-draft',1,'draft',$1)`, [quiz('count-draft', 'c-count-draft')])
    await reloadInventory()
    await expect(page.getByText(published)).toBeVisible()
    await fixture.database.query("update public.kidquill_studio_versions set state='archived' where content_id='count-published'")
    await reloadInventory()
    await expect(page.getByText(original)).toBeVisible()
  } finally { await fixture.close() }
})

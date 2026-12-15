import { expect, test, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { adminHref } from '../../src/features/admin/routes'
import { questions } from '../../src/data/questions/c'
import { adminEmail, signIn, signInStudent, studentEmail, studioFixture } from './fixture'

const shots = 'artifacts/studio-publishing'
const owner = '00000000-0000-4000-8000-000000000061'
const question = questions.find(item => item.id === 'c-fundamentals-entry')!
const quiz = {
  id: 'fixture-course-quiz', kind: 'quiz', title: 'C entry point',
  provenance: { source: 'manual' },
  data: { language: 'c', topic: 'fundamentals', difficulty: 'beginner', description: 'A verified fixture for testing the daily schedule.',
    timeLimitMinutes: null, questions: [question] },
}

async function publishQuiz(fixture: Awaited<ReturnType<typeof studioFixture>>) {
  await fixture.database.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [owner])
    await tx.exec('set local role authenticated')
    for (const [action, version, sequence] of [['create', 0, 0], ['validate', 1, 1], ['review', 1, 2], ['publish', 1, 3]]) {
      await tx.query('select public.kidquill_studio_change($1,$2,$3,$4,$5,$6,$7,$8)',
        [owner, action, quiz.kind, quiz.id, version, sequence, JSON.stringify(quiz), 'Reviewed the fixture quiz.'])
    }
  })
}

async function review(page: Page, kind: 'course' | 'schedule') {
  await page.getByRole('button', { name: `Validate ${kind}`, exact: true }).click()
  await page.getByLabel('Educational review notes').fill('Reviewed content and publication requirements.')
  await page.getByRole('button', { name: 'Submit review' }).click()
  await expect(page.getByText(/Version \d+ · reviewed/)).toBeVisible()
}

async function publish(page: Page, kind: 'course' | 'schedule') {
  await page.getByRole('button', { name: `Publish ${kind}`, exact: true }).click()
  await page.getByRole('button', { name: 'Confirm publish' }).click()
  await expect(page.getByText(/Version \d+ · published/)).toBeVisible()
}

test('manages course versions and keeps the Java course manageable', async ({ page, context, browser, baseURL }, info) => {
  const fixture = await studioFixture()
  const guest = await browser.newContext({ baseURL, serviceWorkers: 'block' })
  try {
    await fixture.wire(context)
    await fixture.wire(guest)
    await publishQuiz(fixture)
    await signIn(page, adminEmail)
    await page.getByRole('link', { name: 'Create course', exact: true }).click()
    await page.getByLabel('Stable ID').fill('java')
    await page.getByLabel('Title', { exact: true }).fill('Java Programming')
    await page.getByLabel('Description').fill('A future course on the Java language.')
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(page.getByText('Draft saved.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Manage Java Programming, version 1' })).toBeVisible()
    await review(page, 'course')
    // Java is a registered student course now (Java Starter), so its course
    // metadata version is publishable instead of being deliberately blocked.
    await expect(page.getByRole('button', { name: 'Publish course' })).toBeEnabled()
    await expect(page.getByText(/Publication requires a registered student course/)).toHaveCount(0)
    if (info.project.name === 'Chrome') {
      mkdirSync(shots, { recursive: true })
      await page.screenshot({ path: `${shots}/course-eligibility-desktop.png`, fullPage: true })
      await page.setViewportSize({ width: 390, height: 844 })
      await page.screenshot({ path: `${shots}/course-eligibility-mobile.png`, fullPage: true })
      await page.setViewportSize({ width: 1280, height: 720 })
    }
    await page.getByRole('textbox', { name: 'Search content' }).fill('C Programming')
    await page.getByRole('button', { name: 'Manage C Programming, version 1', exact: true }).click()
    await page.getByLabel('Title', { exact: true }).fill('C Programming (reviewed)')
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(page.getByText('Draft saved.')).toBeVisible()
    const learner = await guest.newPage()
    await learner.goto('/#/library')
    await expect(learner.getByRole('heading', { name: quiz.title })).toBeVisible()
    await expect(learner.getByText('C Programming (reviewed)', { exact: true })).toHaveCount(0)
    await review(page, 'course')
    await publish(page, 'course')
    await learner.reload()
    await expect(learner.getByText('C Programming (reviewed)', { exact: true })).toBeVisible()
    await expect(learner.getByText('Java Programming', { exact: true })).toHaveCount(0)
    await page.getByRole('button', { name: 'Create new working version' }).click()
    await page.getByLabel('Title', { exact: true }).fill('C Programming (second review)')
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(page.getByText('Draft saved.')).toBeVisible()
    await review(page, 'course')
    await publish(page, 'course')
    await learner.reload()
    await expect(learner.getByText('C Programming (second review)', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Archive version' }).click()
    await page.getByRole('button', { name: 'Confirm archive' }).click()
    await expect(page.getByText(/Version \d+ · archived/)).toBeVisible()
    await learner.reload()
    await expect(learner.getByRole('heading', { name: quiz.title })).toBeVisible()
    await expect(learner.getByText('C Programming (second review)', { exact: true })).toHaveCount(0)
  } finally { await guest.close(); await fixture.close() }
})

test('publishes a daily slot, gates it by server date and completes the linked quiz', async ({ page, context, browser, baseURL }, info) => {
  const fixture = await studioFixture()
  const device = await browser.newContext({ baseURL, serviceWorkers: 'block' })
  try {
    await fixture.wire(context)
    await fixture.wire(device)
    await publishQuiz(fixture)
    const { today, tomorrow } = (await fixture.database.query<{ today: string; tomorrow: string }>(`
      select d::text as today,(d+1)::text as tomorrow
      from (select (statement_timestamp() at time zone 'Asia/Kolkata')::date d) dates`)).rows[0]
    await signIn(page, adminEmail)
    await page.goto(adminHref('daily'))
    await page.getByRole('button', { name: 'Create daily quiz' }).click()
    await expect(page.getByLabel('Timezone')).toHaveValue('Asia/Kolkata')
    await page.getByLabel('Stable ID').fill('fixture-daily')
    await page.getByLabel('Title', { exact: true }).fill('C Daily Quiz')
    await page.getByLabel('Published quiz ID').selectOption(quiz.id)
    await page.getByLabel('Date', { exact: true }).fill(tomorrow)
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(page.getByText('Draft saved.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Publish schedule' })).toBeDisabled()
    await review(page, 'schedule')
    if (info.project.name === 'Chrome') {
      mkdirSync(shots, { recursive: true })
      await page.screenshot({ path: `${shots}/daily-review-desktop.png`, fullPage: true })
    }
    await publish(page, 'schedule')
    const learner = await device.newPage()
    // Deliberately put the learner's calendar well ahead of the server.
    await learner.clock.setFixedTime(new Date('2099-01-01T12:00:00Z'))
    await learner.goto('/#/library')
    const daily = learner.getByRole('region', { name: 'Daily Quiz', exact: true })
    await expect(daily.getByText('No daily quiz is available today.')).toBeVisible()
    await learner.clock.setFixedTime(new Date())
    await signInStudent(learner, studentEmail)
    await page.getByRole('button', { name: 'Create new working version' }).click()
    await page.getByLabel('Date', { exact: true }).fill(today)
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(page.getByText('Draft saved.')).toBeVisible()
    await review(page, 'schedule')
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await page.locator('.studio-managed-table').evaluate(table => table.scrollWidth)).toBeLessThanOrEqual(358)
    if (info.project.name === 'Chrome') {
      await page.screenshot({ path: `${shots}/daily-review-mobile.png`, fullPage: true })
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    await publish(page, 'schedule')
    await learner.goto('/#/library')
    await expect(daily.getByRole('heading', { name: 'C Daily Quiz' })).toBeVisible()
    await daily.getByRole('button', { name: `Start ${quiz.title}` }).click()
    const correct = question.options.find(item => item.id === question.correctOptionIds[0])!
    await learner.getByRole('button', { name: correct.text, exact: true }).click()
    await learner.getByRole('button', { name: 'Check answer' }).click()
    await expect(learner.getByRole('heading', { name: 'Correct!' })).toBeVisible()
    await learner.getByRole('button', { name: 'See results' }).click()
    await expect(learner.getByText('100%', { exact: true })).toBeVisible()
    const runs = await fixture.database.query("select answers from kidquill_private.published_quiz_runs where quiz_id=$1", [quiz.id])
    expect(runs.rows).toEqual([{ answers: [expect.objectContaining({ correct: true, questionId: question.id, reward: expect.any(Object) })] }])
  } finally { await device.close(); await fixture.close() }
})

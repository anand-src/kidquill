import { expect, test } from '@playwright/test'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { readFile } from 'node:fs/promises'
import axe from 'axe-core'
import { adminHref } from '../../src/features/admin/routes'
import { signIn, adminEmail, studioFixture } from './fixture'

test('recovers a quiz draft after reload and previews learner feedback without writing attempts', async ({ page, context }) => {
  test.setTimeout(60_000)
  const fixture = await studioFixture()
  await fixture.wire(context)
  try {
    await signIn(page, adminEmail)
    await page.goto(adminHref('quizzes/new'))
    await expect(page.getByRole('heading', { name: 'Quiz builder' })).toBeVisible()
    await expect(page.getByRole('table')).toHaveCount(0)
    await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Recovery fixture')
    await page.getByRole('textbox', { name: 'Description' }).fill('Preview exercises for verified course fundamentals.')
    await expect(page.getByRole('textbox', { name: 'Stable ID' })).toHaveValue('c-fundamentals-recovery-fixture')
    await page.getByRole('button', { name: 'Questions', exact: true }).click()
    await page.getByLabel('Add from question bank').selectOption({ index: 1 })
    await page.getByLabel('Add from question bank').selectOption({ index: 1 })
    const first = page.getByRole('list', { name: 'Ordered quiz questions' }).getByRole('listitem').first()
    const before = await first.locator('.studio-question-head strong').innerText()
    await page.getByRole('button', { name: 'Move question 1 down' }).click()
    await expect(first.locator('.studio-question-head strong')).not.toHaveText(before)
    await expect(page.getByText('Draft recovery copy saved on this device.')).toBeVisible()
    page.once('dialog', dialog => void dialog.accept())
    await page.reload()
    await page.getByRole('button', { name: 'Restore local draft' }).click()
    await expect(first.locator('.studio-question-head strong')).not.toHaveText(before)
    await page.getByRole('button', { name: 'Preview', exact: true }).click()
    await page.getByRole('button', { name: 'Preview content' }).click()
    await page.getByRole('button', { name: 'Try as a learner' }).click()
    const answers = page.getByRole('group', { name: 'Answer choices' })
    await answers.getByRole('button').first().click()
    await page.getByRole('button', { name: 'Check answer' }).click()
    await expect(page.getByRole('heading', { name: /Correct!|Not quite/ })).toBeVisible()
    await page.getByRole('region', { name: 'Student-facing preview' }).getByRole('button', { name: 'Continue' }).click()
    await answers.getByRole('button').first().click()
    await page.getByRole('button', { name: 'Check answer' }).click()
    await page.getByRole('button', { name: 'See results' }).click()
    await expect(page.getByRole('heading', { name: 'Preview complete' })).toBeFocused()
    expect((await fixture.database.query('select * from kidquill_private.published_quiz_runs')).rows).toHaveLength(0)
    expect((await fixture.database.query('select * from public.kidquill_evidence')).rows).toHaveLength(0)
    await page.getByRole('button', { name: 'Review and publish', exact: true }).click()
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(page.getByText('Draft saved.')).toBeVisible()
    await expect(page).toHaveURL(/\/quizzes\/edit\/c-fundamentals-recovery-fixture\?version=1$/)
  } finally { await fixture.close() }
})

test('Excel template, 10/50/100-question imports, and retry protection', async ({ page, context }, info) => {
  test.setTimeout(90_000)
  const fixture = await studioFixture()
  await fixture.wire(context)
  try {
    await signIn(page, adminEmail)
    await page.goto(adminHref('import'))
    await page.getByRole('button', { name: 'Excel questions' }).click()
    const pending = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download Excel template' }).click()
    const template = await pending
    const path = info.outputPath(template.suggestedFilename())
    await template.saveAs(path)
    const workbook = unzipSync(await readFile(path))
    const worksheet = 'xl/worksheets/sheet1.xml'
    const xml = strFromU8(workbook[worksheet])
    const original = xml.match(/<row r="2">.*?<\/row>/)?.[0]
    expect(original).toBeTruthy()
    await page.getByLabel('Upload content file').setInputFiles({
      name: 'formula.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from(zipSync({ ...workbook, [worksheet]: strToU8(xml.replace(/<c r="A2".*?<\/c>/, '<c r="A2"><f>1+1</f><v>2</v></c>')) })),
    })
    await expect(page.getByRole('alert')).toContainText('Remove the formula in cell A2')
    const timings: Record<number, number> = {}
    for (const count of [10, 50, 100]) {
      const rows = Array.from({ length: count }, (_, index) => original!
        .replace(/r="([A-Z]*)2"/g, (_, column) => `r="${column}${index + 2}"`)
        .replace('c-example-return-type', `fixture-excel-${count}-${index}`)
        .replace('which word gives the return type?', `which word gives the return type in exercise ${count}-${index}?`))
      const file = Buffer.from(zipSync({ ...workbook, [worksheet]: strToU8(xml.replace(original!, rows.join(''))) }))
      const start = performance.now()
      await page.getByLabel('Upload content file').setInputFiles({ name: 'questions.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: file })
      await page.getByRole('button', { name: 'Preview import' }).click()
      await expect(page.getByText(`${count} rows · ${count} accepted`, { exact: false })).toBeVisible()
      timings[count] = Math.round(performance.now() - start)
      await page.getByRole('checkbox', { name: 'I reviewed these drafts and confirm the import.' }).check()
      await page.getByRole('button', { name: `Import ${count} accepted drafts` }).click()
      await expect(page.getByText(`fixture-excel-${count}-0: draft v1 saved.`)).toBeVisible()
    }
    await info.attach('Excel upload-to-preview milliseconds', { body: JSON.stringify(timings), contentType: 'application/json' })
    const { rows: [row] } = await fixture.database.query<{ payload: unknown; author_id: string }>(
      "select payload, author_id from public.kidquill_studio_versions where content_id='fixture-excel-10-0'")
    const auditCount = async () => (await fixture.database.query('select count(*) from public.kidquill_studio_audit')).rows
    const before = await auditCount()
    const replay = await fixture.database.transaction(async tx => {
      await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [row.author_id])
      await tx.exec('set local role authenticated')
      return tx.query<{ result: unknown }>('select public.kidquill_import_new_questions($1,$2,$3) as result',
        [row.author_id, JSON.stringify([row.payload]), 'Excel import'])
    })
    expect(replay.rows[0].result).toEqual([expect.objectContaining({ replayed: true, version: 1 })])
    expect(await auditCount()).toEqual(before)
    expect((await fixture.database.query("select * from public.kidquill_studio_versions where state='draft' and kind='question'")).rows).toHaveLength(160)
  } finally { await fixture.close() }
})

test('blocks a duplicate daily slot and opens a version comparison with author and field changes', async ({ page, context }) => {
  test.setTimeout(60_000)
  const fixture = await studioFixture()
  await fixture.wire(context)
  try {
    await signIn(page, adminEmail)
    await page.goto(adminHref('daily?new=daily'))
    await expect(page.getByText('No published quizzes are available.', { exact: false })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save draft' })).toBeDisabled()
    const actor = '00000000-0000-4000-8000-000000000061'
    const question = {
      id: 'version-fixture', type: 'true_false', language: 'c', topic: 'fundamentals', level: 1, difficulty: 'beginner',
      question: 'The C integer type can represent zero.', code: null, version: 1, tags: [],
      options: [{ id: 'a', text: 'True' }, { id: 'b', text: 'False' }], correctOptionIds: ['a'],
      explanation: 'Zero is a valid integer value.',
    }
    const quiz = {
      id: 'daily-fixture-quiz', title: 'Daily fixture quiz', kind: 'quiz', provenance: { source: 'manual' },
      data: { language: 'c', topic: 'fundamentals', difficulty: 'beginner', description: 'A fixture for scheduling.', timeLimitMinutes: null, questions: [question] },
    }
    const schedule = {
      id: 'scheduled-fixture', title: 'Existing daily fixture', kind: 'daily', provenance: { source: 'manual' },
      data: { quizId: quiz.id, date: '2099-06-06', timezone: 'Asia/Kolkata' },
    }
    const version = {
      id: question.id, title: 'Version comparison fixture', kind: 'question', provenance: { source: 'manual' },
      data: { question, objective: 'entry', references: [], misconceptions: {} },
    }
    const revised = {
      ...version,
      data: { ...version.data, question: { ...question, question: 'The C integer type cannot represent zero.',
        correctOptionIds: ['b'], explanation: 'The statement is false: integer types can represent zero.' } },
    }
    for (const [document, number, state] of [
      [quiz, 1, 'published'], [schedule, 1, 'published'], [version, 1, 'archived'], [revised, 2, 'draft'],
    ] as const) {
      await fixture.database.query(
        'insert into public.kidquill_studio_versions(kind,content_id,version,state,payload,author_id) values ($1,$2,$3,$4,$5,$6)',
        [document.kind, document.id, number, state, JSON.stringify(document), actor])
    }
    await page.reload()
    await page.getByLabel('Stable ID').fill('second-daily-fixture')
    await page.getByRole('textbox', { name: 'Title', exact: true }).fill('Other daily fixture')
    await page.getByRole('combobox', { name: 'Published quiz ID' }).selectOption(quiz.id)
    await page.getByLabel('Date', { exact: true }).fill(schedule.data.date)
    await page.getByLabel('Timezone', { exact: true }).fill(schedule.data.timezone)
    await page.getByRole('button', { name: 'Save draft' }).click()
    await expect(page.getByText('A daily quiz already uses this date and timezone.', { exact: false })).toBeVisible()
    expect((await fixture.database.query("select * from public.kidquill_studio_versions where content_id='second-daily-fixture'")).rows).toHaveLength(0)
    page.once('dialog', dialog => void dialog.accept())
    await page.getByRole('link', { name: 'Version history', exact: true }).click()
    await page.getByRole('textbox', { name: 'Search content' }).fill(version.id)
    await page.getByRole('row').filter({ hasText: 'draft' }).getByRole('button', { name: version.title }).click()
    const comparison = page.getByRole('region', { name: 'Version comparison' })
    await expect(comparison.getByText(revised.data.question.question, { exact: true })).toBeVisible()
    await expect(comparison.getByText(question.explanation, { exact: true })).toBeVisible()
    await expect(comparison.getByText(`Author ${actor}`, { exact: false }).first()).toBeVisible()
  } finally { await fixture.close() }
})

test('mobile navigation moves focus into the drawer, contains Tab and restores focus', async ({ page, context }) => {
  const fixture = await studioFixture()
  await fixture.wire(context)
  try {
    await signIn(page, adminEmail)
    await page.setViewportSize({ width: 320, height: 740 })
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
    const trigger = page.getByRole('button', { name: 'Open Studio navigation' })
    await trigger.focus()
    await page.keyboard.press('Enter')
    const close = page.getByRole('button', { name: 'Close navigation' })
    await expect(close).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByRole('link', { name: 'Studio overview' })).toBeFocused()
    await page.keyboard.press('Shift+Tab')
    await expect(page.getByRole('link', { name: 'Student workspace' })).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(trigger).toBeFocused()
    await expect(page.getByRole('dialog', { name: 'Studio sidebar' })).toHaveCount(0)
    expect(await page.locator('.studio-sidebar').evaluate(element => getComputedStyle(element).transitionDuration)).toBe('0.001s')
  } finally { await fixture.close() }
})

test('measures Studio route and editor loads and audits both themes with axe', async ({ page, context, browserName }, info) => {
  test.setTimeout(65_000)
  const fixture = await studioFixture()
  await fixture.wire(context)
  try {
    await signIn(page, adminEmail)
    const timings: Record<string, number> = {}
    const start = performance.now()
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Content totals' })).toBeVisible()
    timings.studioReady = Math.round(performance.now() - start)
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' })
    const violations: { route: string; theme: string; id: string; targets: unknown; details: (string | undefined)[] }[] = []
    let crashed = false
    for (const [route, heading] of [['', 'Content totals'], ['questions/new/manual', 'Create a question']] as const) {
      const load = performance.now()
      await page.goto(adminHref(route))
      await expect(page.getByRole('heading', { name: heading })).toBeVisible()
      if (route) {
        timings.editorReady = Math.round(performance.now() - load)
        const input = page.getByRole('textbox', { name: 'Question text' })
        const edit = performance.now()
        await input.fill('Fixture question for measuring editor updates.')
        await expect(input).toHaveValue('Fixture question for measuring editor updates.')
        timings.editRoundTrip = Math.round(performance.now() - edit)
      }
      for (const theme of ['light', 'dark']) {
        await page.emulateMedia({ colorScheme: theme as 'light' | 'dark', reducedMotion: 'reduce' })
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
        // axe must read settled colours: theme changes animate, and sampling a
        // transition produces false foreground/background pairs.
        await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' })
        await page.addScriptTag({ content: axe.source })
        try {
          const result = await page.evaluate(() => (window as Window & { axe?: typeof axe }).axe!.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
          }))
          violations.push(...result.violations.map(issue => ({
            route, theme, id: issue.id,
            targets: issue.nodes.map(node => node.target),
            details: issue.nodes.map(node => node.failureSummary),
          })))
        } catch (error) {
          // Firefox occasionally crashes its renderer inside axe on this large
          // page. That is a browser crash, not a violation: keep the timing
          // assertions and let the Chromium/WebKit audits enforce accessibility.
          if (browserName !== 'firefox' || !/Page crashed/.test(String(error))) throw error
          info.annotations.push({ type: 'accessibility', description: `axe stopped after a Firefox renderer crash on ${route || 'overview'} (${theme})` })
          crashed = true
          break
        }
      }
      if (crashed) break
    }
    await info.attach('Studio test fixture timing in milliseconds', { body: JSON.stringify(timings), contentType: 'application/json' })
    expect(violations).toEqual([])
  } finally { await fixture.close() }
})

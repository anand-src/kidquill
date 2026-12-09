import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { chromium, expect } from '@playwright/test'
import { createClient } from '@supabase/supabase-js'

const origin = 'http://127.0.0.1:4174'
const project = 'https://xjnjusihusezvrkskvle.supabase.co'
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
const students = ['A', 'B'].map(label => ({
  email: process.env[`KIDQUILL_TEST_EMAIL_${label}`],
  password: process.env[`KIDQUILL_TEST_PASSWORD_${label}`],
}))
assert.equal(process.env.VITE_SUPABASE_URL, project)
assert.match(key, /^sb_publishable_/)
assert.ok(students.every(student => /^kidquill-[a-z0-9]+-[ab]@example\.invalid$/.test(student.email) && student.password))
assert.notEqual(students[0].email, students[1].email)

const report = { checks: {}, feedbackMs: [], errors: [] }
const sessionOptions = { auth: { persistSession: false, autoRefreshToken: false } }
const api = () => createClient(project, key, sessionOptions)
const path = '/#/learn/c/fundamentals'
const timeout = { timeout: 15_000 }
const output = process.env.KIDQUILL_TEST_REPORT_DIR ?? 'artifacts/phase2.3/final'
mkdirSync(output, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE })
const runFile = promisify(execFile)

async function signIn(page, student, badPassword = false) {
  await page.goto('/#/account')
  await page.getByLabel('Email', { exact: true }).fill(student.email)
  await page.getByLabel('Password', { exact: true }).fill(badPassword ? 'wrong-disposable-test-password' : student.password)
  const tokenResponse = page.waitForResponse(response => response.url().startsWith(`${project}/auth/v1/token?grant_type=password`) &&
    response.request().method() === 'POST', timeout)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  const response = await tokenResponse
  if (!badPassword && !response.ok()) {
    const body = await response.json()
    throw new Error(`Hosted password sign-in returned ${response.status()} (${body.code ?? body.error_code ?? 'unknown'})`)
  }
  if (badPassword) assert.equal(response.status(), 400)
  try {
    await (badPassword ? page.getByRole('alert') : page.getByRole('heading', { name: 'Signed in' })).waitFor(timeout)
  } catch {
    const heading = await page.locator('h2').allTextContents()
    const alert = await page.locator('.account-page [role="alert"]').count()
    throw new Error(`Auth response ${response.status()} but expected screen did not appear; headings: ${heading.join(', ')}; alert: ${alert > 0}`)
  }
}

async function startQuiz(page) {
  await page.goto(path)
  await page.getByRole('button', { name: 'Start quiz', exact: true }).click(timeout)
  await page.getByRole('group', { name: 'Answer choices' }).waitFor(timeout)
}

async function sampleFeedback(page, option) {
  await page.evaluate(() => {
    let start
    const observer = new MutationObserver(() => {
      if (start === undefined || !document.querySelector('.feedback')) return
      observer.disconnect()
      requestAnimationFrame(() => requestAnimationFrame(() => { window.kidquillFeedback = performance.now() - start }))
    })
    observer.observe(document.body, { childList: true, subtree: true })
    window.addEventListener('click', event => {
      if (event.target.closest('.answer')) start = performance.now()
    }, { capture: true, once: true })
  })
  await option.click(timeout)
  await page.waitForFunction(() => typeof window.kidquillFeedback === 'number')
  return page.evaluate(() => window.kidquillFeedback)
}

const check = async (name, run) => {
  try {
    await run()
    report.checks[name] = 'passed'
  } catch (error) {
    report.checks[name] = 'failed'
    report.errors.push({ name, message: error.message.split('\n').slice(0, 8).join('\n') })
  }
}

const context = () => browser.newContext({ baseURL: origin, serviceWorkers: 'block', viewport: { width: 390, height: 844 } })
const [a, b] = await Promise.all(students.map(async student => {
  const client = api()
  const { data, error } = await client.auth.signInWithPassword(student)
  if (error) throw new Error(`Fixture sign-in failed: ${error.code}`)
  return { ...student, client, session: data.session, id: data.user.id }
}))
const [device1, device2] = await Promise.all([context(), context()])
const [one, two] = await Promise.all([device1.newPage(), device2.newPage()])

const ownRows = async (student, kind) => {
  const query = student.client.from('kidquill_learning').select('*').eq('user_id', student.id)
  const { data, error } = await (kind ? query.eq('kind', kind) : query)
  if (error) throw new Error(`Learning read failed: ${error.code}`)
  return data
}
const write = (student, owner, kind, id, content, base = 0) => student.client.rpc('kidquill_write_learning', {
  owner_id: owner, record_kind: kind, stable_id: id, proposed: content, base_revision: base, keep_existing: false,
})
const sync = async page => {
  await page.goto('/#/account')
  await page.getByRole('button', { name: 'Sync now' }).click(timeout)
}
const deleteRequest = (session, owner, confirmation = 'DELETE') => fetch(`${project}/functions/v1/delete-account`, {
  method: 'POST',
  headers: { Origin: origin, apikey: key, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ owner_id: owner, confirmation }),
})

async function auditSignedIn() {
  const executable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
  const lighthouse = process.env.KIDQUILL_LIGHTHOUSE_CLI
  const temp = process.env.KIDQUILL_TEST_TEMP
  assert.ok(executable && lighthouse && temp, 'Set the Chrome executable, Lighthouse CLI and test temporary directory')
  const profile = await mkdtemp(join(temp, 'kidquill-lighthouse-'))
  const chrome = spawn(executable, ['--headless=new', '--no-first-run', '--remote-debugging-address=127.0.0.1',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' })
  let remote
  try {
    const portFile = join(profile, 'DevToolsActivePort')
    let port
    for (let attempt = 0; attempt < 40 && !port; attempt++) {
      port = await readFile(portFile, 'utf8').then(text => Number(text.split('\n')[0])).catch(() => undefined)
      if (!port) await delay(250)
    }
    assert.ok(port, 'Benchmark Chrome did not expose its local debugging endpoint')
    remote = await chromium.connectOverCDP(`http://127.0.0.1:${port}`)
    const page = await remote.contexts()[0].newPage()
    await page.goto(`${origin}/icon.svg`)
    const state = (await device1.storageState()).origins.find(entry => entry.origin === origin)
    const session = state?.localStorage.find(entry => entry.name === 'kidquill.auth.xjnjusihusezvrkskvle.supabase.co')
    assert.ok(session, 'The authenticated browser did not store its session')
    await page.evaluate(({ name, value }) => window.localStorage.setItem(name, value), session)
    await page.goto(`${origin}/#/account`)
    await expect(page.getByRole('heading', { name: 'Signed in' })).toBeVisible(timeout)
    const cdp = await page.context().newCDPSession(page)
    report.authenticatedLighthouse = []
    for (const label of ['mobile-1', 'mobile-2', 'mobile-3', 'desktop']) {
      await cdp.send('Network.clearBrowserCache')
      const { stdout } = await runFile(process.execPath, [lighthouse, `${origin}/`, `--port=${port}`,
        '--disable-storage-reset', '--only-categories=performance', '--output=json', '--output-path=stdout', '--quiet',
        ...(label === 'desktop' ? ['--preset=desktop'] : [])], { maxBuffer: 8 * 1024 * 1024, timeout: 60_000 })
      const result = JSON.parse(stdout)
      const requests = result.audits['network-requests'].details.items
      assert.ok(requests.some(request => request.url.startsWith(`${project}/rest/v1/kidquill_learning`)), 'Audit did not restore and sync the authenticated session')
      const stored = JSON.parse(session.value)
      assert.ok(!stdout.includes(stored.access_token) && !stdout.includes(stored.refresh_token), 'Lighthouse report contained a token')
      const run = {
        label, score: result.categories.performance.score * 100,
        lcpMs: result.audits['largest-contentful-paint'].numericValue,
        cls: result.audits['cumulative-layout-shift'].numericValue,
        cpuIndex: result.environment.benchmarkIndex,
      }
      report.authenticatedLighthouse.push(run)
      writeFileSync(join(output, `authenticated-${label}.lighthouse.json`), stdout)
    }
    const mobile = report.authenticatedLighthouse.filter(run => run.label.startsWith('mobile')).map(run => run.score).sort((x, y) => x - y)
    assert.ok(mobile[1] >= 95 && report.authenticatedLighthouse.at(-1).score >= 95)
    assert.ok(report.authenticatedLighthouse.every(run => run.lcpMs <= 2500 && run.cls <= 0.1))
  } finally {
    if (remote) await remote.close()
    if (chrome.exitCode === null) chrome.kill()
    await rm(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 500 })
  }
}

let sessionId
try {
  await check('real password sign-in, wrong password, logout and session restoration', async () => {
    await signIn(one, a, true)
    await signIn(one, a)
    await one.reload()
    await expect(one.getByRole('heading', { name: 'Signed in' })).toBeVisible(timeout)
    await one.getByRole('button', { name: 'Sign out', exact: true }).click(timeout)
    await expect(one.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible(timeout)
    await one.reload()
    await expect(one.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible(timeout)
  })

  await check('explicit guest transfer and separate-profile restoration', async () => {
    await startQuiz(one)
    await one.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: '15', exact: true }).click(timeout)
    await expect(one.getByRole('button', { name: 'Continue' })).toBeEnabled(timeout)
    sessionId = new URL(one.url()).hash.split('/').at(-1)
    await signIn(one, a)
    assert.equal((await ownRows(a)).length, 0)
    await one.getByRole('button', { name: 'Review transfer' }).click(timeout)
    await one.getByRole('button', { name: 'Copy my progress' }).click(timeout)
    await expect.poll(async () => (await ownRows(a, 'session')).length, timeout).toBe(1)
    await one.getByRole('button', { name: 'Review transfer' }).click(timeout)
    await one.getByRole('button', { name: 'Copy my progress' }).click(timeout)
    await expect(one.getByText('There are no new guest records to transfer.')).toBeVisible(timeout)
    await signIn(two, a)
    await expect(two.getByText(/Up to date/)).toBeVisible(timeout)
    await two.goto(`/#/quiz/${sessionId}`)
    await expect(two.getByRole('heading', { name: 'Correct!' })).toBeVisible(timeout)
  })

  await check('offline feedback, reconnect, bookmark and preferences synchronization', async () => {
    await one.goto(`/#/quiz/${sessionId}`)
    await one.getByRole('button', { name: 'Continue' }).click(timeout)
    await expect.poll(async () => (await ownRows(a, 'session'))[0]?.content.index, timeout).toBe(1)
    await device1.setOffline(true)
    try {
      const option = one.getByRole('group', { name: 'Answer choices' }).getByRole('button').first()
      report.offlineFeedbackMs = await sampleFeedback(one, option)
      assert.equal((await ownRows(a, 'session'))[0].content.attempts.length, 1)
      await one.getByRole('button', { name: 'Save', exact: true }).click(timeout)
    } finally { await device1.setOffline(false) }
    await expect.poll(async () => (await ownRows(a, 'session'))[0]?.content.attempts.length, timeout).toBe(2)
    await expect.poll(async () => (await ownRows(a, 'bookmark')).length, timeout).toBe(1)
    await one.goto('/#/settings')
    await one.getByRole('button', { name: 'Dark', exact: true }).click(timeout)
    await expect.poll(async () => (await ownRows(a, 'preferences'))[0]?.content.theme, timeout).toBe('dark')
    await sync(two)
    await two.goto('/#/settings')
    await expect(two.getByRole('button', { name: 'Dark', exact: true })).toHaveAttribute('aria-pressed', 'true', timeout)
    await two.goto(`/#/quiz/${sessionId}`)
    await expect(two.getByRole('button', { name: 'Saved', exact: true })).toBeVisible(timeout)
  })

  await check('concurrent updates and idempotent replay', async () => {
    const [prefs] = await ownRows(a, 'preferences')
    const edits = await Promise.all([0.24, 0.63].map(volume => write(a, a.id, 'preferences', 'settings', { ...prefs.content, volume }, prefs.revision)))
    assert.ok(edits.every(edit => !edit.error))
    assert.deepEqual(edits.map(edit => edit.data.conflict).sort(), [false, true])
    const winner = edits.find(edit => !edit.data.conflict).data.record
    const replay = await write(a, a.id, 'preferences', 'settings', winner.content, winner.revision)
    assert.equal(replay.error, null)
    assert.equal(replay.data.record.revision, winner.revision)
  })

  await check('cross-account resource and privilege isolation', async () => {
    const bRecord = await write(b, b.id, 'preferences', 'settings', { theme: 'light', sound: true, volume: 0.4, motion: 'system' })
    assert.equal(bRecord.error, null)
    assert.equal((await ownRows(b, 'preferences')).length, 1)
    for (const [reader, other] of [[a, b], [b, a]]) {
      const otherRecords = await reader.client.from('kidquill_learning').select('record_id').eq('user_id', other.id)
      assert.equal(otherRecords.error, null)
      assert.deepEqual(otherRecords.data, [])
      assert.equal((await write(reader, other.id, 'preferences', 'settings', null)).error.code, '42501')
      const admin = await reader.client.rpc('kidquill_is_admin')
      assert.equal(admin.data, false)
      const role = await reader.client.schema('kidquill_private').from('admin_roles').insert({ user_id: reader.id })
      assert.equal(role.error.code, 'PGRST106')
      const direct = await reader.client.from('kidquill_learning').update({ content: {} }).eq('user_id', reader.id)
      assert.equal(direct.error.code, '42501')
    }
  })

  await check('switch accounts without exposing the prior workspace', async () => {
    await two.goto('/#/account')
    await two.getByRole('button', { name: 'Sign out', exact: true }).click(timeout)
    await expect(two.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible(timeout)
    await signIn(two, b)
    await two.goto(`/#/quiz/${sessionId}`)
    await expect(two.getByRole('heading', { name: 'Session unavailable' })).toBeVisible(timeout)
  })

  await check('authenticated answer-feedback p95', async () => {
    const storageState = await device1.storageState()
    for (let i = 0; i < 20; i++) {
      const isolated = await browser.newContext({ baseURL: origin, storageState, serviceWorkers: 'block', viewport: { width: 390, height: 844 } })
      try {
        await isolated.route(`${project}/rest/v1/**`, route => route.abort())
        const page = await isolated.newPage()
        await page.goto('/#/account')
        await expect(page.getByRole('heading', { name: 'Signed in' })).toBeVisible(timeout)
        const cdp = await isolated.newCDPSession(page)
        await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
        await startQuiz(page)
        const option = page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: '15', exact: true })
        report.feedbackMs.push(await sampleFeedback(page, option))
      } finally { await isolated.close() }
    }
    report.feedbackP95Ms = [...report.feedbackMs].sort((x, y) => x - y)[18]
    assert.ok(report.feedbackP95Ms <= 100, `Authenticated feedback p95: ${report.feedbackP95Ms} ms`)
  })

  await check('authenticated Lighthouse budget', auditSignedIn)

  await check('hosted deletion authorization, UI and live session revocation', async () => {
    assert.equal((await deleteRequest(a.session, b.id)).status, 403)
    assert.equal((await deleteRequest(a.session, a.id, 'no')).status, 400)
    assert.equal((await b.client.auth.getUser()).data.user.id, b.id)
    await one.goto('/#/account')
    await one.getByRole('button', { name: 'Delete account', exact: true }).click(timeout)
    await expect(one.getByRole('button', { name: 'Confirm deletion' })).toBeDisabled()
    await one.getByLabel('Type DELETE to confirm').fill('DELETE')
    await one.getByRole('button', { name: 'Confirm deletion' }).click(timeout)
    await expect(one.getByText('Your account was deleted. Guest learning data is unchanged.')).toBeVisible(timeout)
    assert.ok((await a.client.auth.getUser(a.session.access_token)).error)
    assert.ok((await a.client.auth.refreshSession({ refresh_token: a.session.refresh_token })).error)
    const deletedRows = await fetch(`${project}/rest/v1/kidquill_learning?select=record_id`, {
      headers: { apikey: key, Authorization: `Bearer ${a.session.access_token}` },
    })
    report.deletedTokenDataStatus = deletedRows.status
    if (deletedRows.ok) assert.deepEqual(await deletedRows.json(), [])
    else assert.equal(deletedRows.status, 401)
    await one.goto(`/#/quiz/${sessionId}`)
    await expect(one.getByRole('heading', { name: 'Correct!' })).toBeVisible(timeout)
    assert.equal((await b.client.auth.getUser()).data.user.id, b.id)
  })
} finally {
  await browser.close()
  for (const [label, subject] of [['A', a], ['B', b]]) {
    await check(`fixture ${label} cleanup`, async () => {
      const before = await subject.client.auth.getUser(subject.session.access_token)
      if (before.data.user) assert.equal((await deleteRequest(subject.session, subject.id)).status, 200)
      const after = await subject.client.auth.getUser(subject.session.access_token)
      assert.ok(after.error)
    })
  }
  writeFileSync(join(output, 'hosted-acceptance.json'), `${JSON.stringify(report, null, 2)}\n`)
  console.log(JSON.stringify(report, null, 2))
  if (report.errors.length) process.exitCode = 1
}

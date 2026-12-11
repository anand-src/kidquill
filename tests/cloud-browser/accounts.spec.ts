import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'

const project = 'http://127.0.0.1:54321'
const studentA = '00000000-0000-4000-8000-000000000001'
const studentB = '00000000-0000-4000-8000-000000000002'
const emailA = 'student-a@example.test'
const emailB = 'student-b@example.test'
interface FixtureRow { user_id: string; kind: string; record_id: string; content: unknown; revision: number; updated_at: string }

function fixture() {
  const records = new Map<string, FixtureRow>()
  const calls: { path: string; email?: string; redirectedTo: string | null }[] = []
  let logoutBarrier: Promise<void> | undefined
  function holdLogout() {
    let release!: () => void
    logoutBarrier = new Promise<void>(resolve => { release = resolve })
    return release
  }
  function user(email: string) {
    return { id: email === emailB ? studentB : studentA, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() }
  }
  function session(email: string) {
    const identity = user(email)
    const expires_at = Math.floor(Date.now() / 1000) + 3600
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
    return { access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: identity.id, aud: identity.aud, exp: expires_at })}.test`,
      refresh_token: `fake-refresh-${identity.id}`, token_type: 'bearer', expires_at, expires_in: 3600, user: identity }
  }
  async function wire(context: BrowserContext) {
    await context.route(`${project}/**`, async route => {
      const request = route.request()
      const url = new URL(request.url())
      const body = request.postDataJSON() as Record<string, unknown> | null
      const headers = {
        'access-control-allow-origin': 'http://127.0.0.1:4181', 'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
        'access-control-allow-headers': request.headers()['access-control-request-headers'] ?? '*',
      }
      const reply = (json: unknown, status = 200) => route.fulfill({ status, headers, json })
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      calls.push({ path: url.pathname, email: typeof body?.email === 'string' ? body.email : undefined, redirectedTo: url.searchParams.get('redirect_to') })
      if (url.pathname === '/auth/v1/settings') return reply({ external: { email: true, google: true } })
      if (url.pathname === '/auth/v1/signup') return reply({ user: user(String(body?.email)) })
      if (url.pathname === '/auth/v1/otp') return reply({})
      if (url.pathname === '/auth/v1/resend') {
        return body?.email === emailB ? reply({ code: 'over_email_send_rate_limit' }, 429) : reply({})
      }
      if (url.pathname === '/auth/v1/recover') return reply({})
      if (url.pathname === '/auth/v1/verify') {
        return body?.token_hash === 'isolated-expired' ? reply({ code: 'otp_expired' }, 403) : reply(session(body?.email === emailB ? emailB : emailA))
      }
      if (url.pathname === '/auth/v1/token') {
        if (url.searchParams.get('grant_type') === 'pkce') return reply(session(emailA))
        return reply(session(String(body?.email)))
      }
      if (url.pathname === '/auth/v1/logout') {
        await logoutBarrier
        return route.fulfill({ status: 204, headers })
      }
      const token = request.headers().authorization?.split('.')[1]
      const owner = token ? JSON.parse(Buffer.from(token, 'base64url').toString()).sub as string | undefined : undefined
      if (!owner) return reply({ message: 'Sign in required' }, 401)
      if (url.pathname === '/auth/v1/user') return reply(user(owner === studentB ? emailB : emailA))
      if (url.pathname === '/rest/v1/kidquill_learning') {
        const cursor = Number(url.searchParams.get('revision')?.slice(3) ?? 0)
        return reply([...records.values()].filter(row => row.user_id === owner && row.revision > cursor).sort((a, b) => a.revision - b.revision))
      }
      if (url.pathname === '/rest/v1/rpc/kidquill_write_learning') {
        if (body?.owner_id !== owner) return reply({ message: 'Wrong owner' }, 403)
        const key = `${owner}/${body.record_kind}/${body.stable_id}`
        const prior = records.get(key)
        if (prior && (body.keep_existing || JSON.stringify(prior.content) === JSON.stringify(body.proposed))) return reply({ record: prior, conflict: false })
        const revision = 1 + Math.max(0, ...[...records.values()].filter(row => row.user_id === owner).map(row => row.revision))
        const record = { user_id: owner, kind: String(body.record_kind), record_id: String(body.stable_id),
          content: body.proposed, revision, updated_at: new Date().toISOString() }
        records.set(key, record)
        return reply({ record, conflict: false })
      }
      if (url.pathname === '/functions/v1/delete-account') {
        if (body?.owner_id !== owner || body.confirmation !== 'DELETE') return reply({ deleted: false }, 403)
        for (const [key, row] of records) if (row.user_id === owner) records.delete(key)
        return reply({ deleted: true })
      }
      return reply({ message: 'Unrecognized isolated endpoint' }, 404)
    })
  }
  return { wire, records, calls, holdLogout }
}
async function signIn(page: Page, email: string) {
  await page.goto('/#/account')
  await page.getByLabel('Email', { exact: true }).fill(email)
  await page.getByRole('button', { name: 'Send code', exact: true }).click()
  await page.getByRole('group', { name: 'Email verification code' }).getByRole('textbox').first().fill('112233')
  await page.getByRole('button', { name: 'Verify and continue' }).click()
  await expect(page.getByRole('heading', { name: 'Signed in' })).toBeVisible()
}
async function quiz(page: Page) {
  await page.goto('/#/learn/c/fundamentals')
  await page.getByRole('button', { name: 'Start quiz', exact: true }).click()
  await page.getByRole('button', { name: '15', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
}

test('transfers only after confirmation, syncs to another device and isolates account switches', async ({ page, context, browser, baseURL }) => {
  const supabase = fixture()
  await supabase.wire(context)
  await page.goto('/#/learn/c/lesson/program-structure')
  const objective = page.getByLabel('Locate the entry point', { exact: false })
  await objective.click()
  await expect(objective).toBeChecked()
  await quiz(page)
  expect(supabase.calls.filter(call => call.path.startsWith('/auth/') || call.path.includes('kidquill_learning'))).toHaveLength(0)
  await signIn(page, emailA)
  expect(supabase.calls.some(call => call.path === '/auth/v1/verify')).toBe(true)
  expect(supabase.records.size).toBe(0)
  await page.getByRole('button', { name: 'Review progress' }).click()
  await page.getByRole('button', { name: 'Copy my progress' }).click()
  await expect.poll(() => supabase.records.size).toBe(1)
  await expect(page.getByText(/Up to date/)).toBeVisible()
  mkdirSync('artifacts/kidquill-browser', { recursive: true })
  await page.screenshot({ path: 'artifacts/kidquill-browser/account-synced.png' })
  await page.getByRole('button', { name: 'Review progress' }).click()
  await page.getByRole('button', { name: 'Copy my progress' }).click()
  await expect(page.getByText('There are no new guest records to transfer.')).toBeVisible()
  expect(supabase.records.size).toBe(1)
  await page.goto('/#/learn/c/lesson/program-structure')
  await expect(objective).not.toBeChecked()
  await objective.click()
  await expect(objective).toBeChecked()
  await page.goto('/#/account')
  const device = await browser.newContext({ baseURL, serviceWorkers: 'block' })
  try {
    await supabase.wire(device)
    const other = await device.newPage()
    await signIn(other, emailA)
    await expect(other.getByText(/Up to date/)).toBeVisible()
    await other.goto('/')
    await other.getByRole('link', { name: 'Continue quiz' }).click()
    await expect(other.getByRole('heading', { name: 'Correct!' })).toBeVisible()
  } finally { await device.close() }
  const confirmed = [...supabase.records.values()][0]
  const releaseLogout = supabase.holdLogout()
  try {
    await page.getByRole('button', { name: 'Sign out', exact: true }).click()
    await expect.poll(() => supabase.calls.some(call => call.path === '/auth/v1/logout')).toBe(true)
    await expect(page.getByRole('heading', { name: 'Sign in' })).toHaveCount(0)
  } finally {
    releaseLogout()
  }
  await signIn(page, emailB)
  await page.goto('/#/learn/c/lesson/program-structure')
  await expect(objective).not.toBeChecked()
  await page.goto(`/#/quiz/${confirmed.record_id}`)
  await expect(page.getByRole('heading', { name: 'Session unavailable' })).toBeVisible()
  await page.goto('/#/account')
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Continue with email' })).toBeVisible()
  await page.goto(`/#/quiz/${confirmed.record_id}`)
  await expect(page.getByRole('heading', { name: 'Correct!' })).toBeVisible()
})

test('requests student verification and processes confirmation and recovery callbacks', async ({ page, context }) => {
  const supabase = fixture()
  await supabase.wire(context)
  await page.goto('/#/account')
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
  await page.getByRole('link', { name: 'Create an account', exact: true }).click()
  await page.getByRole('textbox', { name: 'Email address' }).fill(emailA)
  await page.getByRole('button', { name: 'Send verification code' }).click()
  await expect(page.getByRole('heading', { name: 'Verify your email', exact: true, level: 1 })).toBeVisible()
  expect(supabase.calls.find(call => call.path === '/auth/v1/otp')?.email).toBe(emailA)
  await page.getByRole('button', { name: 'Resend code' }).click()
  await expect(page.getByRole('button', { name: /Resend in/ })).toBeDisabled()
  await page.getByRole('button', { name: 'Change email' }).click()
  await page.goto('/auth/callback?kidquill_auth=confirm&token_hash=isolated-expired')
  await expect(page.getByRole('heading', { name: 'Sign-in link unavailable' })).toBeVisible()
  await expect(page).not.toHaveURL(/isolated-expired/)
  await page.goto('/auth/callback?kidquill_auth=confirm&error_code=access_denied')
  await expect(page.getByRole('heading', { name: 'Sign-in link unavailable' })).toBeVisible()
  await expect(page).not.toHaveURL(/access_denied/)
  await page.goto('/auth/callback?kidquill_auth=confirm&token_hash=isolated-confirm')
  await expect(page.getByText('Email verified. Your account is ready.')).toBeVisible()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Continue with email' })).toBeVisible()
  await page.goto('/auth/callback?kidquill_auth=recovery&token_hash=isolated-recovery')
  await expect(page.getByRole('heading', { name: 'Set a new password' })).toBeVisible()
  await expect(page).not.toHaveURL(/isolated-recovery/)
  await page.getByLabel('New password', { exact: true }).fill('updated-test-password')
  await page.getByLabel('Confirm new password', { exact: true }).fill('updated-test-password')
  await page.getByRole('button', { name: 'Update password' }).click()
  await expect(page.getByRole('heading', { name: 'Password updated' })).toBeVisible()
})

test('queues offline work, recovers on reconnect and removes only the confirmed account', async ({ page, context }) => {
  const supabase = fixture()
  await supabase.wire(context)
  await signIn(page, emailA)
  await page.goto('/#/learn/c/fundamentals')
  await page.getByRole('button', { name: 'Start quiz', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'What will this C code print?' })).toBeVisible()
  await expect.poll(() => supabase.records.size).toBe(1)
  await context.setOffline(true)
  await page.getByRole('button', { name: '15', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Correct!' })).toBeVisible()
  expect([...supabase.records.values()][0].content).toMatchObject({ attempts: [] })
  await context.setOffline(false)
  await expect.poll(() => [...supabase.records.values()][0].content).toMatchObject({ attempts: [{ correct: true }] })
  await page.goto('/#/account')
  await page.getByRole('button', { name: 'Delete account', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Confirm deletion' })).toBeDisabled()
  await page.getByLabel('Type DELETE to confirm').fill('DELETE')
  await page.getByRole('button', { name: 'Confirm deletion' }).click()
  await expect.poll(() => supabase.records.size).toBe(0)
  await expect(page.getByRole('heading', { name: 'Continue with email' })).toBeVisible()
})

import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { checkAnswer, openCoreQuiz } from '../e2e/quiz-fixtures'
import { mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
import axe from 'axe-core'

const project = 'http://127.0.0.1:54321'
const studentA = '00000000-0000-4000-8000-000000000001'
const studentB = '00000000-0000-4000-8000-000000000002'
const emailA = 'student-a@example.test'
const emailB = 'student-b@example.test'
interface FixtureRow { user_id: string; kind: string; record_id: string; content: unknown; revision: number; updated_at: string }

function fixture({ autoConfirm = false, reportAutoConfirm = false }: { autoConfirm?: boolean; reportAutoConfirm?: boolean } = {}) {
  const records = new Map<string, FixtureRow>()
  const calls: { path: string; email?: string; redirectedTo: string | null; type?: unknown; createUser?: unknown }[] = []
  const passwords = new Map<string, string>()
  const signupPasswords = new Map<string, string>()
  const displayNames = new Map<string, string>()
  const recoveries = new Map<string, { challenge: string; email: string }>()
  let logoutBarrier: Promise<void> | undefined
  function holdLogout() {
    let release!: () => void
    logoutBarrier = new Promise<void>(resolve => { release = resolve })
    return release
  }
  function user(email: string) {
    return { id: email === emailB ? studentB : studentA, email, aud: 'authenticated', role: 'authenticated',
      app_metadata: {}, user_metadata: { display_name: displayNames.get(email) }, email_confirmed_at: new Date().toISOString(),
      created_at: new Date().toISOString() }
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
      calls.push({ path: url.pathname, email: typeof body?.email === 'string' ? body.email : undefined,
        redirectedTo: url.searchParams.get('redirect_to'), type: body?.type, createUser: body?.create_user })
      if (url.pathname === '/auth/v1/settings') return reply({ external: { email: true, google: true }, mailer_autoconfirm: reportAutoConfirm })
      if (url.pathname === '/auth/v1/signup') {
        const email = String(body?.email)
        signupPasswords.set(email, String(body?.password))
        const metadata = body?.data as { display_name?: string } | undefined
        if (metadata?.display_name) displayNames.set(email, metadata.display_name)
        return reply(autoConfirm ? session(email) : { user: user(email) })
      }
      if (url.pathname === '/auth/v1/otp') {
        return [emailA, emailB].includes(String(body?.email)) ? reply({}) : reply({ code: 'otp_disabled' }, 400)
      }
      if (url.pathname === '/auth/v1/resend') {
        return body?.email === emailB ? reply({ code: 'over_email_send_rate_limit' }, 429) : reply({})
      }
      if (url.pathname === '/auth/v1/recover') {
        recoveries.set('isolated-recovery-code', { challenge: String(body?.code_challenge), email: String(body?.email) })
        return reply({})
      }
      if (url.pathname === '/auth/v1/verify') {
        if (body?.token_hash === 'isolated-expired' || body?.token && body.token !== '112233') return reply({ code: 'otp_expired' }, 403)
        const email = body?.email === emailB ? emailB : emailA
        if (body?.type === 'signup') passwords.set(email, signupPasswords.get(email) ?? '')
        return reply(session(email))
      }
      if (url.pathname === '/auth/v1/token') {
        if (url.searchParams.get('grant_type') === 'pkce') {
          const recovery = recoveries.get(String(body?.auth_code))
          const challenge = createHash('sha256').update(String(body?.code_verifier)).digest('base64url')
          if (recovery?.challenge !== challenge) return reply({ code: 'bad_code_verifier' }, 400)
          recoveries.delete(String(body?.auth_code))
          return reply(session(recovery.email))
        }
        const email = String(body?.email)
        if (url.searchParams.get('grant_type') === 'password' && passwords.get(email) === body?.password) return reply(session(email))
        return reply({ code: 'invalid_credentials', message: 'Invalid login credentials' }, 400)
      }
      if (url.pathname === '/auth/v1/logout') {
        await logoutBarrier
        return route.fulfill({ status: 204, headers })
      }
      const token = request.headers().authorization?.split('.')[1]
      const owner = token ? JSON.parse(Buffer.from(token, 'base64url').toString()).sub as string | undefined : undefined
      if (!owner) return reply({ message: 'Sign in required' }, 401)
      if (url.pathname === '/auth/v1/user') {
        const email = owner === studentB ? emailB : emailA
        if (request.method() === 'PUT' && typeof body?.password === 'string') passwords.set(email, body.password)
        return reply(user(email))
      }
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
  await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
}
async function passwordSignIn(page: Page, email: string, password: string, path = '/sign-in') {
  await page.goto(path)
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
}
async function quiz(page: Page) {
  await openCoreQuiz(page)
  await page.getByRole('button', { name: '15', exact: true }).click()
  await checkAnswer(page)
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
}

test('transfers only after confirmation, syncs to another device and isolates account switches', async ({ page, context, browser, baseURL }) => {
  const supabase = fixture()
  await supabase.wire(context)
  await page.goto('/#/learn/c/lesson/program-structure')
  await expect(page).toHaveURL(/#\/practice\/c\/fundamentals$/)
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
  const device = await browser.newContext({ baseURL, serviceWorkers: 'block' })
  try {
    await supabase.wire(device)
    const other = await device.newPage()
    await signIn(other, emailA)
    await expect(other.getByText(/Up to date/)).toBeVisible()
    await other.goto('/')
    await other.getByRole('link', { name: 'Resume Quiz' }).first().click()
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
  await page.goto(`/#/quiz/${confirmed.record_id}`)
  await expect(page.getByRole('heading', { name: 'Session unavailable' })).toBeVisible()
  await page.goto('/#/account')
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Continue with email' })).toBeVisible()
  await page.goto(`/#/quiz/${confirmed.record_id}`)
  await expect(page.getByRole('heading', { name: 'Correct!' })).toBeVisible()
})

async function createAccount(page: Page) {
  await page.goto('/sign-up?next=%2Fprogress')
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toBeVisible()
  await page.getByLabel('Your name').fill('Fixture Student')
  await page.getByLabel('Email address').fill(emailA)
  await page.getByLabel('Password', { exact: true }).fill('Fixture-password-1')
  await page.getByLabel('Confirm password').fill('Fixture-password-1')
  await page.getByRole('button', { name: 'Create account' }).click()
}

test('confirms signup with a resent OTP, then signs in with a password', async ({ page, context }) => {
  const supabase = fixture()
  await supabase.wire(context)
  await createAccount(page)
  await expect(page.getByRole('heading', { name: 'Verify your email', exact: true, level: 1 })).toBeVisible()
  expect(supabase.calls.find(call => call.path === '/auth/v1/signup')).toMatchObject({ email: emailA, redirectedTo: expect.stringContaining('/auth/callback?kidquill_auth=confirm') })
  const code = page.getByRole('group', { name: 'Email verification code' }).getByRole('textbox').first()
  await code.fill('654321')
  await page.getByRole('button', { name: 'Verify and continue' }).click()
  await expect(page.getByRole('alert')).toContainText('invalid or has expired')
  await page.getByRole('button', { name: 'Resend code' }).click()
  await expect(page.getByRole('button', { name: /Resend code in/ })).toBeDisabled()
  expect(supabase.calls.find(call => call.path === '/auth/v1/resend')).toMatchObject({ type: 'signup', email: emailA })
  await code.fill('112233')
  await page.getByRole('button', { name: 'Verify and continue' }).click()
  await expect(page).toHaveURL('/#/progress')
  await page.goto('/#/account')
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await passwordSignIn(page, emailA, 'Fixture-password-1')
  await expect(page.locator('.profile-hero').getByText(emailA, { exact: true })).toBeVisible()
  expect(supabase.calls.filter(call => call.path === '/auth/v1/verify').map(call => call.type)).toEqual(['signup', 'signup'])
})

test('rejects an unexpected auto-confirmed signup session', async ({ page, context }) => {
  const supabase = fixture({ autoConfirm: true })
  await supabase.wire(context)
  await createAccount(page)
  await expect(page.getByRole('alert')).toContainText('The account could not be created')
  expect(supabase.calls.some(call => call.path === '/auth/v1/logout')).toBe(true)
  await page.goto('/#/account')
  await expect(page.getByRole('heading', { name: 'Continue with email' })).toBeVisible()
})

test('does not create a signup if hosted confirmation is off', async ({ page, context }) => {
  const supabase = fixture({ reportAutoConfirm: true })
  await supabase.wire(context)
  await createAccount(page)
  await expect(page.getByRole('alert')).toContainText('Email verification is unavailable')
  expect(supabase.calls.some(call => call.path === '/auth/v1/signup')).toBe(false)
})

test('handles confirmation and recovery link callbacks', async ({ page, context }) => {
  const supabase = fixture()
  await supabase.wire(context)
  await page.goto('/auth/callback?kidquill_auth=confirm&token_hash=isolated-expired')
  await expect(page.getByRole('heading', { name: 'Sign-in link unavailable' })).toBeVisible()
  await expect(page).not.toHaveURL(/isolated-expired/)
  await page.goto('/auth/callback?kidquill_auth=confirm&error_code=access_denied')
  await expect(page.getByRole('heading', { name: 'Sign-in link unavailable' })).toBeVisible()
  await expect(page).not.toHaveURL(/access_denied/)
  await page.goto('/auth/callback?kidquill_auth=confirm&token_hash=isolated-confirm')
  await expect(page.locator('.profile-hero').getByText(emailA, { exact: true })).toBeVisible()
  await expect(page).toHaveURL('/#/account')
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Continue with email' })).toBeVisible()
  await page.getByRole('link', { name: 'Set or reset your password' }).click()
  await page.getByLabel('Email address').fill(emailA)
  await page.getByRole('button', { name: 'Send reset code' }).click()
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible()
  const returnUrl = new URL(supabase.calls.find(call => call.path === '/auth/v1/recover')!.redirectedTo!)
  expect(returnUrl.searchParams.get('kidquill_auth')).toBe('recovery')
  returnUrl.searchParams.set('code', 'isolated-recovery-code')
  await page.goto(returnUrl.href)
  await expect(page.getByRole('heading', { name: 'Set a new password' })).toBeVisible()
  await expect(page).toHaveURL('/auth/reset-password')
  await page.getByLabel('New password', { exact: true }).fill('updated-test-password-1')
  await page.getByLabel('Confirm new password', { exact: true }).fill('updated-test-password-1')
  await page.getByRole('button', { name: 'Update password' }).click()
  await expect(page.getByRole('heading', { name: 'Password updated' })).toBeVisible()
  await page.getByRole('link', { name: 'Sign in', exact: true }).click()
  await expect(page).toHaveURL('/#/account')
})

test('an OTP-only learner can set a password and resume the same account on another device', async ({ page, context, browser, baseURL }) => {
  // Multi-device auth + quiz + recovery flow: the default 30 s is too tight
  // under a full-suite run (the trace shows steady progress, not a hang).
  test.setTimeout(60_000)
  const supabase = fixture()
  await supabase.wire(context)
  await signIn(page, emailA)
  expect(supabase.calls.find(call => call.path === '/auth/v1/otp')).toMatchObject({ email: emailA, createUser: false })
  await quiz(page)
  await expect.poll(() => [...supabase.records.values()][0]).toMatchObject({ user_id: studentA, content: { attempts: [{ correct: true }] } })
  await page.goto('/reset-password')
  await expect(page.getByRole('heading', { name: /invalid or expired/ })).toBeVisible()
  await page.goto('/#/account')
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await passwordSignIn(page, emailA, 'Fixture-new-password-1')
  await expect(page.getByRole('alert')).toContainText('Email or password is not correct')
  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await page.getByLabel('Email address').fill(emailA)
  await page.getByRole('button', { name: 'Send reset code' }).click()
  await page.getByRole('button', { name: 'Enter reset code' }).click()
  await page.getByRole('group', { name: 'Email verification code' }).getByRole('textbox').first().fill('112233')
  await page.getByRole('button', { name: 'Verify and continue' }).click()
  await page.getByLabel('New password', { exact: true }).fill('Fixture-new-password-1')
  await page.getByLabel('Confirm new password', { exact: true }).fill('Fixture-new-password-1')
  await page.getByRole('button', { name: 'Update password' }).click()
  await expect(page.getByRole('heading', { name: 'Password updated' })).toBeVisible()
  const device = await browser.newContext({ baseURL })
  try {
    await supabase.wire(device)
    const other = await device.newPage()
    await passwordSignIn(other, emailA, 'Fixture-new-password-1', '/sign-in?next=%2Fprogress')
    await expect(other).toHaveURL('/#/progress')
    await expect(other.getByRole('link', { name: /Resume/ })).toBeVisible()
    expect(supabase.calls.filter(call => call.path === '/auth/v1/signup')).toHaveLength(0)
    expect([...supabase.records.values()].map(row => row.user_id)).toEqual([studentA])
  } finally { await device.close() }
})

for (const colorScheme of ['light', 'dark'] as const) {
  for (const width of [320, 390, 1440]) {
    test(`auth forms pass WCAG checks at ${width}px with ${colorScheme} preference`, async ({ page, context }) => {
      await fixture().wire(context)
      await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
      await page.setViewportSize({ width, height: 900 })
      const audit = async (heading: string) => {
        await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible()
        await page.addScriptTag({ content: axe.source })
        const result = await page.evaluate(async () => ({
          overflow: document.documentElement.scrollWidth > innerWidth,
          violations: (await (window as Window & { axe?: typeof axe }).axe!.run(document, {
            runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
          })).violations.map(issue => issue.id),
        }))
        expect(result, `${heading}, ${width}px, ${colorScheme}`).toEqual({ overflow: false, violations: [] })
      }
      await page.goto('/sign-in')
      await audit('Welcome back')
      await page.goto('/sign-up')
      await audit('Create your account')
      await page.goto('/forgot-password')
      await audit('Reset your password')
      await page.getByLabel('Email address').fill(emailA)
      await page.getByRole('button', { name: 'Send reset code' }).click()
      await page.getByRole('button', { name: 'Enter reset code' }).click()
      await audit('Verify your email')
      await page.getByRole('group', { name: 'Email verification code' }).getByRole('textbox').first().fill('112233')
      await page.getByRole('button', { name: 'Verify and continue' }).click()
      await audit('Set a new password')
    })
  }
}

test('queues offline work, recovers on reconnect and removes only the confirmed account', async ({ page, context }) => {
  const supabase = fixture()
  await supabase.wire(context)
  await signIn(page, emailA)
  await openCoreQuiz(page)
  await expect(page.getByRole('heading', { name: 'What will this C code print?' })).toBeVisible()
  await expect.poll(() => supabase.records.size).toBe(1)
  await context.setOffline(true)
  await page.getByRole('button', { name: '15', exact: true }).click()
  await checkAnswer(page)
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

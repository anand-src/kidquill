import { expect, test, type Page } from '@playwright/test'
import { mkdirSync, readFileSync } from 'node:fs'

const dir = 'artifacts/v1.5.0/screenshots/gamification'
mkdirSync(dir, { recursive: true })

const leaderboard = {
  period: 'weekly', language: 'overall', timeZone: 'Asia/Kolkata', start: '2026-12-07', end: '2026-12-13',
  total: 4, hasMore: false, entries: [
    { rank: 1, xp: 420, username: 'anand_codes', displayName: 'Anand Sharma', avatarKey: 'spark', level: 5 },
    { rank: 2, xp: 310, username: 'py_pioneer', displayName: 'Mira', avatarKey: 'leaf', level: 4 },
    { rank: 3, xp: 180, username: 'pointer_pro', displayName: null, avatarKey: 'terminal', level: 3 },
    { rank: 4, xp: 90, username: 'loop_lila', displayName: 'Lila', avatarKey: 'moon', level: 2 },
  ],
}
const profile = {
  username: 'anand_codes', displayName: 'Anand Sharma', avatarKey: 'spark', leaderboardEnabled: true,
  publicProfileEnabled: true, hideDisplayName: false, hideStats: false, moderationStatus: 'active',
  usernameChangedAt: '2026-11-01T05:30:00.000Z', cooldownSeconds: 1_209_600,
}
const summary = {
  xp: 340, level: 3, levelVersion: 1, nextLevelXp: 500, timeZone: 'Asia/Kolkata',
  streak: {
    current: 4, longest: 11, today: '2026-12-11', goalCompleted: true, distinct: 6, correct: 5, target: 5,
    last7: ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']
      .map((date, index) => ({ date, completed: index !== 1 })),
  },
  ranks: { weekly: 7, monthly: 12, allTime: 34, c: 9, python: 21 },
  achievements: {
    unlocked: 5,
    recent: [{ id: 'first_quiz', unlockedAt: '2026-12-09T10:00:00.000Z' }, { id: 'streak_3', unlockedAt: '2026-12-10T10:00:00.000Z' }],
  },
  week: { start: '2026-12-07', end: '2026-12-13' },
}
const achievements = [
  { id: 'first_quiz', title: 'First Step', description: 'Complete your first verified quiz.', icon: 'footprints', rule: 'first_quiz', requirement: 1, unlockedAt: '2026-12-09T10:00:00.000Z', progress: 1 },
  { id: 'correct_10', title: 'Quick Learner', description: 'Answer 10 distinct questions correctly.', icon: 'zap', rule: 'correct_count', requirement: 10, unlockedAt: null, progress: 4 },
  { id: 'streak_3', title: 'Consistent', description: 'Complete a 3-day learning streak.', icon: 'calendar', rule: 'streak', requirement: 3, unlockedAt: '2026-12-10T10:00:00.000Z', progress: 3 },
  { id: 'xp_1000', title: 'XP Collector', description: 'Earn 1,000 verified lifetime XP.', icon: 'sparkles', rule: 'xp', requirement: 1000, unlockedAt: null, progress: 340 },
]
const history = {
  total: 3, hasMore: false, entries: [
    { id: 3, type: 'daily_goal', points: 20, questionId: null, language: null, sessionId: 'session-a', at: '2026-12-11T09:10:00.000Z', status: 'verified', detail: null },
    { id: 2, type: 'question', points: 15, questionId: 'py-if-02', language: 'python', sessionId: 'session-a', at: '2026-12-11T09:08:00.000Z', status: 'verified', detail: null },
    { id: 1, type: 'question', points: 10, questionId: 'c-fundamentals-sum', language: 'c', sessionId: 'session-b', at: '2026-12-10T13:00:00.000Z', status: 'verified', detail: null },
  ],
}
const publicProfile = {
  username: 'anand_codes', displayName: 'Anand Sharma', avatarKey: 'spark', level: 3, xp: 340,
  joinedAt: '2026-10-01T05:30:00.000Z', achievements: ['first_quiz', 'streak_3', 'dual_learner'],
  streak: { current: 4, longest: 11 }, stats: { cCorrect: 22, pythonCorrect: 14 },
}

async function mockApi(page: Page) {
  await page.route('**/rest/v1/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]', headers: { 'content-range': '0-0/0' } }))
  await page.route('**/auth/v1/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }))
  await page.route('**/rest/v1/rpc/kidquill_leaderboard', route => route.fulfill({ json: leaderboard }))
  await page.route('**/rest/v1/rpc/kidquill_my_rank', route => route.fulfill({ json: { participating: true, rank: 7, xp: 120, username: 'anand_codes' } }))
  await page.route('**/rest/v1/rpc/kidquill_my_profile', route => route.fulfill({ json: { status: 'ok', profile } }))
  await page.route('**/rest/v1/rpc/kidquill_gamification_summary', route => route.fulfill({ json: summary }))
  await page.route('**/rest/v1/rpc/kidquill_achievements', route => route.fulfill({ json: achievements }))
  await page.route('**/rest/v1/rpc/kidquill_xp_history', route => route.fulfill({ json: history }))
  await page.route('**/rest/v1/rpc/kidquill_public_profile', route => {
    const username = JSON.parse(route.request().postData() ?? '{}').p_username
    return route.fulfill({ json: username === 'anand_codes' ? publicProfile : null })
  })
}

async function theme(page: Page, value: 'light' | 'dark') {
  await page.addInitScript((theme: string) => {
    localStorage.setItem('codequiz.preferences.v1', JSON.stringify({ theme, sound: false, motion: 'reduced', volume: 0 }))
  }, value)
}

async function fit(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
}

test.describe('guest gamification surfaces', () => {
  test('home previews up to three weekly overall leaders once the panel comes into view', async ({ page }) => {
    await mockApi(page)
    const requests: unknown[] = []
    await page.route('**/rest/v1/rpc/kidquill_leaderboard', route => {
      requests.push(route.request().postDataJSON())
      return route.fulfill({ json: leaderboard })
    })
    await page.goto('/')
    const preview = page.getByRole('region', { name: 'Weekly leaderboard' })
    await preview.scrollIntoViewIfNeeded()
    await expect(preview.getByText('@anand_codes', { exact: true })).toBeVisible()
    await expect(preview.locator('li')).toHaveCount(3)
    await expect(preview.getByText('@loop_lila')).toHaveCount(0)
    expect(requests).toEqual([expect.objectContaining({ p_period: 'weekly', p_language: 'overall', p_limit: 3 })])
    await preview.screenshot({ path: `${dir}/home-weekly-preview.png`, animations: 'disabled' })
  })

  for (const width of [320, 360, 390, 430, 768, 1024, 1366, 1440, 1920]) for (const scheme of ['light', 'dark'] as const) {
    test(`${width}px ${scheme}: leaderboard fits`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 950 })
      await theme(page, scheme)
      await mockApi(page)
      // Synchronize on the actual ranking response instead of racing the
      // lazy route + RPC under parallel workers.
      const standings = page.waitForResponse(response =>
        response.url().includes('/rpc/kidquill_leaderboard') && response.ok())
      await page.goto('/#/leaderboard')
      await standings
      await expect(page.getByRole('heading', { name: 'Learn, earn and compete' })).toBeVisible()
      await expect(page.getByText('@anand_codes').first()).toBeVisible()
      await fit(page, width)
      if ([390, 1440].includes(width)) await page.screenshot({ path: `${dir}/leaderboard-${width}-${scheme}.png`, fullPage: true, animations: 'disabled' })
    })
  }

  test('empty leaderboard and guest profile states are honest', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.route('**/rest/v1/**', route => route.fulfill({ status: 200, contentType: 'application/json', body: '[]', headers: { 'content-range': '0-0/0' } }))
    await page.route('**/rest/v1/rpc/kidquill_leaderboard', route => route.fulfill({
      json: { ...leaderboard, entries: [], total: 0, hasMore: false },
    }))
    await page.goto('/#/leaderboard')
    await expect(page.getByRole('heading', { name: 'No ranked learners yet' })).toBeVisible()
    await expect(page.getByText('You can view rankings as a guest')).toBeVisible()
    await page.screenshot({ path: `${dir}/leaderboard-empty-390-light.png`, fullPage: true, animations: 'disabled' })
  })

  test('public profile shows only whitelisted public data', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await mockApi(page)
    await page.goto('/#/u/anand_codes')
    await expect(page.getByRole('heading', { name: 'Anand Sharma' })).toBeVisible()
    await expect(page.getByText('340 verified XP')).toBeVisible()
    const body = await page.locator('body').innerText()
    expect(body).not.toContain('@example.com')
    expect(body).not.toContain('00000000-0000')
    for (const width of [320, 360, 390, 430, 768, 1024, 1366, 1440, 1920]) for (const scheme of ['light', 'dark'] as const) {
      await page.setViewportSize({ width, height: 900 })
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' })
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme)
      await fit(page, width)
      if ([390, 1440].includes(width)) await page.screenshot({ path: `${dir}/public-profile-${width}-${scheme}.png`, fullPage: true, animations: 'disabled' })
    }
    await page.goto('/#/u/private_person')
    await expect(page.getByRole('heading', { name: 'Profile not available' })).toBeVisible()
  })

  test('guest achievements page explains sign-in without fake progress', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/#/achievements')
    await expect(page.getByRole('heading', { name: 'Achievements' })).toBeVisible()
    await expect(page.locator('main').getByRole('link', { name: 'Sign in' })).toBeVisible()
  })
})

function storedSession(userId: string) {
  let host = ''
  try {
    const env = readFileSync('.env.local', 'utf8')
    const url = env.match(/^VITE_SUPABASE_URL=(.*)$/m)?.[1]?.trim()
    if (process.env.VITE_SUPABASE_URL || url) host = new URL(process.env.VITE_SUPABASE_URL ?? url!).host
  } catch { /* no local configuration */ }
  if (!host) return null
  const now = Math.floor(Date.now() / 1000)
  return {
    key: `kidquill.auth.${host}`,
    value: JSON.stringify({
      access_token: 'test-access-token', refresh_token: 'test-refresh-token', token_type: 'bearer',
      expires_in: 3600, expires_at: now + 10 * 365 * 86_400,
      user: {
        id: userId, aud: 'authenticated', role: 'authenticated', email: 'fixture@example.test',
        email_confirmed_at: '2026-01-01T00:00:00Z', phone: '', confirmed_at: '2026-01-01T00:00:00Z',
        last_sign_in_at: '2026-12-11T00:00:00Z', app_metadata: { provider: 'email', providers: ['email'] },
        user_metadata: { display_name: 'Anand Sharma' }, identities: [], created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z', is_anonymous: false,
      },
    }),
  }
}

test.describe('signed-in gamification surfaces', () => {
  const session = storedSession('00000000-0000-4000-8000-0000000000aa')
  test.skip(!session, 'Requires a local Supabase URL to name the auth storage key.')

  for (const [route, name, width, scheme, expected] of [
    ['/#/', 'dashboard', 1440, 'light', 'Verified complete · +20 XP earned'],
    ['/#/account', 'account', 390, 'dark', '@anand_codes'],
    ['/#/account', 'account', 390, 'light', '@anand_codes'],
    ['/#/account', 'account', 1440, 'dark', '@anand_codes'],
    ['/#/account', 'account', 1440, 'light', '@anand_codes'],
    ['/#/achievements', 'achievements', 390, 'light', 'Milestones that reflect real practice'],
    ['/#/xp', 'xp-history', 390, 'light', 'Your XP history'],
    ['/#/leaderboard', 'leaderboard-signed-in', 1440, 'dark', 'Learn, earn and compete'],
  ] as const) {
    test(`${name} renders real server-shaped data at ${width}px ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: width < 768 ? 844 : 950 })
      await theme(page, scheme)
      await page.addInitScript(value => localStorage.setItem(value.key, value.value), session!)
      await mockApi(page)
      await page.goto(route)
      await expect(page.getByText(expected).first()).toBeVisible()
      await fit(page, width)
      await page.screenshot({ path: `${dir}/${name}-${width}-${scheme}.png`, fullPage: true, animations: 'disabled' })
    })
  }
})

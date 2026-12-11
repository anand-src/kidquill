import { expect, test, type Page } from '@playwright/test'
import { coreQuestions as questions } from '../../src/data/questions/c'
import { checkAnswer, openCoreQuiz } from './quiz-fixtures'

const lesson = questions.filter(q => q.topic === 'fundamentals')
async function start(page: Page) {
  await openCoreQuiz(page)
  await expect(page.getByRole('heading', { name: lesson[0].question })).toBeVisible()
}
async function choose(page: Page, index: number, correctly: boolean) {
  const q = lesson[index]
  await expect(page.getByRole('heading', { name: q.question })).toBeVisible()
  const choices = correctly ? q.options.filter(o => q.correctOptionIds.includes(o.id)) : q.options.filter(o => !q.correctOptionIds.includes(o.id)).slice(0, 1)
  for (const choice of choices) await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: choice.text, exact: true }).click()
  await checkAnswer(page)
  await expect(page.getByRole('heading', { name: correctly ? 'Correct!' : 'Not quite' })).toBeVisible()
}
test('completes a perfect quiz and preserves real progress', async ({ page }) => {
  await start(page)
  for (const index of lesson.keys()) {
    await choose(page, index, true)
    await page.getByRole('button', { name: index === lesson.length - 1 ? 'See results' : 'Continue' }).click()
  }
  await expect(page.getByRole('heading', { name: 'Quiz results' })).toBeVisible()
  await expect(page.getByText('100%', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: 'Return to Practice' }).click()
  await page.getByRole('link', { name: 'Progress', exact: true }).click()
  await expect(page.getByText('Strong understanding')).toBeVisible()
})
test('locks fast clicks, restores feedback, confirms exit, resumes and reviews mistakes', async ({ page }) => {
  await start(page)
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Saved', exact: true })).toBeVisible()
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: '10', exact: true }).evaluate(button => {
    for (let i = 0; i < 8; i++) (button as HTMLButtonElement).click()
  })
  await page.getByRole('button', { name: 'Check answer', exact: true }).evaluate(button => {
    for (let i = 0; i < 8; i++) (button as HTMLButtonElement).click()
  })
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Not quite' })).toBeVisible()
  await page.getByRole('button', { name: 'Exit quiz' }).click()
  await page.getByRole('link', { name: 'Save and exit' }).click()
  await page.getByRole('link', { name: 'Resume Quiz' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  for (const index of [1, 2, 3, 4, 5]) {
    await choose(page, index, false)
    await page.getByRole('button', { name: index === 5 ? 'See results' : 'Continue' }).click()
  }
  await expect(page.getByText('0%', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Practice Mistakes' }).click()
  await expect(page.getByRole('heading', { name: lesson[0].question })).toBeVisible()
})
test('switches themes, system scheme, sound volume and motion, and keeps settings after refresh', async ({ page }) => {
  await page.goto('/#/settings')
  await page.getByRole('button', { name: 'Dark', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: 'Light', exact: true }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.getByRole('button', { name: 'System', exact: true }).click()
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduced')
  await page.getByRole('checkbox', { name: 'Sound effects' }).uncheck()
  await page.getByRole('slider', { name: 'Sound volume' }).fill('62')
  await page.getByLabel('Animation preference').selectOption('reduced')
  await page.reload()
  await expect(page.getByRole('checkbox', { name: 'Sound effects' })).not.toBeChecked()
  await expect(page.getByRole('slider', { name: 'Sound volume' })).toHaveValue('62')
  await expect(page.getByLabel('Animation preference')).toHaveValue('reduced')
})
test('exports, confirms reset, rejects invalid files and restores progress', async ({ page }) => {
  await start(page)
  await choose(page, 0, true)
  await page.getByRole('button', { name: 'Exit quiz' }).click()
  await page.getByRole('link', { name: 'Save and exit' }).click()
  await page.goto('/#/settings')
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export backup' }).click()
  const path = await (await downloaded).path()
  await page.getByRole('button', { name: 'Reset data' }).click()
  await page.getByRole('button', { name: 'Reset learning data' }).click()
  const input = page.getByLabel('Import backup')
  await input.setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') })
  await expect(page.getByRole('alert')).toContainText('invalid')
  await input.setInputFiles(path!)
  await page.getByRole('button', { name: 'Restore backup' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Backup restored.' })).toBeVisible()
  await page.getByRole('link', { name: 'Home', exact: true }).click()
  await page.getByRole('link', { name: 'Resume Quiz' }).click()
  await expect(page.getByRole('heading', { name: 'Correct!' })).toBeVisible()
})
test('supports keyboard navigation through an answer and continue', async ({ page }) => {
  await start(page)
  await expect(page.getByRole('heading', { name: lesson[0].question })).toBeFocused()
  await page.keyboard.press('1')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: lesson[1].question })).toBeFocused()
})
test('production application reloads and starts a canonical quiz offline after installation', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.reload()
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await openCoreQuiz(page)
  await expect(page.getByRole('heading', { name: lesson[0].question })).toBeVisible()
  await choose(page, 0, true)
})

test('resumes an expanded practice set and records distinct mastery', async ({ page }) => {
  await page.goto('/#/learn/c/fundamentals')
  await page.getByText('Curated sets & assessments', { exact: true }).click()
  await page.getByRole('button', { name: /^Practice 1/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Which filename is normally used for a C implementation file?' })).toBeVisible()
  await page.getByRole('button', { name: 'hello.c', exact: true }).click()
  await checkAnswer(page)
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
  await page.getByRole('button', { name: 'Exit quiz' }).click()
  await page.getByRole('link', { name: 'Save and exit' }).click()
  await page.getByRole('link', { name: 'Progress', exact: true }).click()
  await expect(page.getByText('1 first answer in estimate · 1 distinct')).toBeVisible()
  await page.getByRole('link', { name: /Programming fundamentals.*1 distinct/ }).click()
  await page.getByRole('link', { name: 'Resume Quiz' }).click()
  await expect(page.getByRole('heading', { name: 'Correct!' })).toBeVisible()
})

test('starts audio in response to a gesture, reuses the context, and stays muted after reload', async ({ page }) => {
  await page.addInitScript(() => {
    const Original = window.AudioContext
    const audio: { contexts: AudioContext[]; oscillators: number } = { contexts: [], oscillators: 0 }
    Object.defineProperty(window, 'quizAudioTest', { value: audio })
    Object.defineProperty(window, 'AudioContext', { value: class extends Original {
      constructor() { super(); audio.contexts.push(this) }
      createOscillator() { audio.oscillators++; return super.createOscillator() }
    } })
  })
  const readAudio = () => page.evaluate(() => {
    const { contexts, oscillators } = (window as Window & { quizAudioTest?: { contexts: AudioContext[]; oscillators: number } }).quizAudioTest!
    return { contexts: contexts.length, oscillators, state: contexts[0]?.state }
  })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Welcome to Kidquill' })).toBeVisible()
  expect(await readAudio()).toMatchObject({ contexts: 0, oscillators: 0 })
  await openCoreQuiz(page)
  await choose(page, 0, true)
  await expect.poll(readAudio).toMatchObject({ contexts: 1, state: 'running' })
  const beforeMute = (await readAudio()).oscillators
  expect(beforeMute).toBeGreaterThan(1)
  await page.getByRole('button', { name: 'Mute sound' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await choose(page, 1, true)
  expect((await readAudio()).oscillators).toBe(beforeMute)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Unmute sound' })).toBeVisible()
  expect(await readAudio()).toMatchObject({ contexts: 0, oscillators: 0 })
})

test('shows Kidquill branding and keeps guest practice available without a cloud project', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle('Kidquill — Practice. Improve. Compete.')
  const manifest = await (await page.request.get('/manifest.webmanifest')).json()
  expect(manifest.name).toBe('Kidquill')
  await page.goto('/#/account')
  await expect(page.getByRole('heading', { name: 'Account', exact: true })).toBeVisible()
  await page.getByRole('link', { name: /Continue (to Practice|as guest)/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Practice', exact: true })).toBeVisible()
})

test('shows explicit sign in and sign up actions to guests at desktop and 320px', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Open profile menu' }).click()
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Sign in', exact: true })).toBeVisible()
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Create an account', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 320, height: 844 })
  await page.getByRole('button', { name: 'Profile', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Sign in', exact: true })).toBeVisible()
  await expect(page.getByRole('dialog').getByRole('link', { name: 'Create an account', exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('opens dedicated sign-up and sign-in routes', async ({ page }) => {
  await page.goto('/#/sign-up')
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible()
  await expect(page.getByLabel('Email address')).toBeVisible()
  await page.goto('/#/sign-in')
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Create an account' })).toBeVisible()
})

test('validates the full-page sign-up form and opens forgot password', async ({ page }) => {
  await page.goto('/#/sign-up')
  await page.getByLabel('Your name').fill('Test Learner')
  await page.getByLabel('Email address').fill('learner@example.com')
  await page.getByLabel('Password', { exact: true }).fill('Correct-Horse9')
  await page.getByLabel('Confirm password').fill('Correct-Horse8')
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(page.getByRole('alert')).toContainText('The passwords do not match.')
  await page.goto('/#/sign-in')
  await page.getByRole('link', { name: 'Forgot password?' }).click()
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Back to sign in/ })).toBeVisible()
})

test('fails safely on an unknown course route', async ({ page }) => {
  await page.goto('/#/learn/xyz/lesson/program-structure')
  await expect(page.getByText('That lesson has been archived.', { exact: false })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Introduction and syntax' })).toHaveCount(0)
})

test('redirects a clean Python lesson URL and completes a Python question', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/learn/python/lesson/python-introduction')
  await expect(page).toHaveURL(/#\/practice\/python\/py-getting-started$/)
  await expect(page.getByRole('heading', { name: 'Introduction to Python' })).toHaveCount(0)
  await page.getByText('Curated sets & assessments', { exact: true }).click()
  await page.getByRole('button', { name: /^Introduction to Python/ }).click()
  await expect(page.getByRole('heading', { name: 'What does this program print?', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Copy code' }).click()
  await expect(page.getByText('Copied', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('print(')
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: 'Hello, World!', exact: true }).click()
  await checkAnswer(page)
  await expect(page.getByRole('heading', { name: 'Correct!' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Correct!' })).toBeVisible()
})

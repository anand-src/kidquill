import { expect, test, type Page } from '@playwright/test'
import { coreQuestions as questions } from '../../src/data/questions/c'

const lesson = questions.filter(q => q.topic === 'fundamentals')
async function start(page: Page) {
  await page.goto('/')
  await page.getByRole('link', { name: 'Start learning' }).click()
  await page.getByRole('button', { name: 'Start quiz' }).click()
  await expect(page.getByRole('heading', { name: lesson[0].question })).toBeVisible()
}
async function choose(page: Page, index: number, correctly: boolean) {
  const q = lesson[index]
  await expect(page.getByRole('heading', { name: q.question })).toBeVisible()
  const choices = correctly ? q.options.filter(o => q.correctOptionIds.includes(o.id)) : q.options.filter(o => !q.correctOptionIds.includes(o.id)).slice(0, 1)
  for (const choice of choices) await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: choice.text, exact: true }).click()
  if (q.type === 'multiple') await page.getByRole('button', { name: 'Check answer' }).click()
  await expect(page.getByRole('heading', { name: correctly ? 'Correct!' : 'Not quite' })).toBeVisible()
}
test('completes a perfect quiz and preserves real progress', async ({ page }) => {
  await start(page)
  for (const index of lesson.keys()) {
    await choose(page, index, true)
    await page.getByRole('button', { name: index === lesson.length - 1 ? 'See results' : 'Continue' }).click()
  }
  await expect(page.getByRole('heading', { name: 'Perfect practice.' })).toBeVisible()
  await expect(page.getByText('100% accuracy · 6 of 6 correct')).toBeVisible()
  await page.getByRole('link', { name: 'Back to overview' }).click()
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
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Not quite' })).toBeVisible()
  await page.getByRole('button', { name: 'Exit quiz' }).click()
  await page.getByRole('link', { name: 'Save and exit' }).click()
  await page.getByRole('link', { name: 'Continue quiz' }).click()
  await page.getByRole('button', { name: 'Continue' }).click()
  for (const index of [1, 2, 3, 4, 5]) {
    await choose(page, index, false)
    await page.getByRole('button', { name: index === 5 ? 'See results' : 'Continue' }).click()
  }
  await expect(page.getByText('0% accuracy · 0 of 6 correct')).toBeVisible()
  await page.getByRole('button', { name: 'Review mistakes' }).click()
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
  await page.getByRole('link', { name: 'Settings' }).click()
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
  await page.getByRole('link', { name: 'Overview', exact: true }).click()
  await page.getByRole('link', { name: 'Continue quiz' }).click()
  await expect(page.getByRole('heading', { name: 'Correct!' })).toBeVisible()
})
test('supports keyboard navigation through an answer and continue', async ({ page }) => {
  await start(page)
  await expect(page.getByRole('heading', { name: lesson[0].question })).toBeFocused()
  await page.keyboard.press('Tab') // Code region
  await page.keyboard.press('Tab') // First option
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
  for (let i = 0; i < 8 && (await page.evaluate(() => document.activeElement?.textContent?.trim())) !== 'Continue'; i++) await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Continue' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: lesson[1].question })).toBeFocused()
})
test('production application reloads and starts a lesson offline after installation', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await page.reload()
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('link', { name: 'Start learning' }).click()
  await page.getByRole('button', { name: 'Start quiz' }).click()
  await expect(page.getByRole('heading', { name: lesson[0].question })).toBeVisible()
  await choose(page, 0, true)
})

test('resumes an expanded practice set and records distinct mastery', async ({ page }) => {
  await page.goto('/#/learn/c/fundamentals')
  await page.getByRole('button', { name: 'Start practice: beginner practice 1' }).click()
  await expect(page.getByRole('heading', { name: 'Which filename is normally used for a C implementation file?' })).toBeVisible()
  await page.getByRole('button', { name: 'hello.c', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Continue' })).toBeEnabled()
  await page.getByRole('button', { name: 'Exit quiz' }).click()
  await page.getByRole('link', { name: 'Save and exit' }).click()
  await page.getByRole('link', { name: 'Progress', exact: true }).click()
  await expect(page.getByText('1 first answer in estimate · 1 distinct')).toBeVisible()
  await page.getByRole('link', { name: /Programming fundamentals.*1 distinct/ }).click()
  await page.getByRole('button', { name: 'Resume quiz: beginner practice 1' }).click()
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
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible()
  expect(await readAudio()).toMatchObject({ contexts: 0, oscillators: 0 })
  await page.getByRole('link', { name: 'Start learning' }).click()
  await page.getByRole('button', { name: 'Start quiz' }).click()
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
  await expect(page).toHaveTitle('Kidquill — Learn. Code. Grow.')
  const manifest = await (await page.request.get('/manifest.webmanifest')).json()
  expect(manifest.name).toBe('Kidquill')
  await page.goto('/#/account')
  await expect(page.getByRole('heading', { name: 'Account', exact: true })).toBeVisible()
  await page.getByRole('link', { name: /Continue (learning|as guest)/ }).first().click()
  await expect(page.getByRole('heading', { name: 'Learn', exact: true })).toBeVisible()
})

test('shows explicit sign in and sign up actions to guests at desktop and 320px', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in', exact: true })).toBeVisible()
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign up', exact: true })).toBeVisible()
  await page.setViewportSize({ width: 320, height: 844 })
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign in', exact: true })).toBeVisible()
  await expect(page.getByRole('banner').getByRole('link', { name: 'Sign up', exact: true })).toBeVisible()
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

test('fails safely on an unknown course route', async ({ page }) => {
  await page.goto('/#/learn/xyz/lesson/program-structure')
  await expect(page.getByRole('heading', { name: 'Lesson unavailable' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Introduction and syntax' })).toHaveCount(0)
})

test('opens the Python course, reads a lesson and completes a Python practice question', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/#/learn/python')
  await expect(page.getByRole('heading', { name: 'Python Programming', exact: true })).toBeVisible()
  await expect(page.getByText('0 of 20 lessons complete')).toBeVisible()
  await page.getByRole('link', { name: 'Start first lesson' }).click()
  await expect(page.getByRole('heading', { name: 'Introduction to Python' })).toBeFocused()
  // The Python roadmap must never leak C lessons or C-only guidance.
  await expect(page.getByRole('link', { name: 'Introduction and syntax' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Copy example' }).click()
  await expect(page.getByText('Example copied.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('print("Hello, World!")')
  await page.getByLabel('Run your first Python program', { exact: false }).click()
  await expect(page.getByText('1 of 3 checked')).toBeVisible()
  await page.goto('/#/learn/python/py-getting-started')
  await expect(page.getByRole('heading', { name: 'Getting started', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Start quiz', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'What does this program print?', exact: true })).toBeVisible()
  await page.getByRole('group', { name: 'Answer choices' }).getByRole('button', { name: 'Hello, World!', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Correct!' })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Correct!' })).toBeVisible()
})

import { expect, type Page } from '@playwright/test'
import { questions as bundledQuestions } from '../../src/data/questions/c'

const pad = (value: number) => String(value).padStart(2, '0')
const sampleQuestions = bundledQuestions.slice(0, 1)

export interface LibraryOptions {
  lessons?: number
  quizzesPerLesson?: number
  /** Daily slots: each entry picks a quiz and an optional version/date/timezone. */
  dailies?: { id: string; version?: number; date?: string; timezone?: string; availableForMs?: number }[]
  extraQuizzes?: { id: string; title: string; language?: string; topic?: string }[]
  lessonTitle?: (index: number) => string
}

const today = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const value = (type: string) => parts.find(part => part.type === type)?.value ?? ''
  return `${value('year')}-${value('month')}-${value('day')}`
}

export function libraryCatalogue(options: LibraryOptions = {}) {
  const lessons = options.lessons ?? 25
  const perLesson = options.quizzesPerLesson ?? 40
  const rows: { kind: string; id: string; version: number; publishedAt: string; availableForMs?: number; document: unknown }[] = []
  const quiz = (id: string, title: string, language: string, topic: string, lessonId?: string, questions: unknown[] = []) => ({
    id, title, kind: 'quiz', provenance: { source: 'manual' },
    data: {
      language, topic, ...(lessonId ? { lessonId } : {}),
      description: `A ${language} practice set.`, difficulty: 'beginner', format: 'topic', timeLimitMinutes: null, questions,
    },
  })
  const lesson = (index: number) => ({
    id: `java-lesson-${pad(index)}`,
    title: options.lessonTitle?.(index) ?? `Java lesson ${pad(index)}`,
    kind: 'lesson', provenance: { source: 'manual' },
    data: {
      language: 'java', topic: `java-unit-${pad(index)}`, description: `Lesson ${index} description.`, definition: `Lesson ${index} definition.`,
      objectives: [{ id: 'understand', text: 'Understand the lesson.' }], explanation: `Lesson ${index} explanation.`,
      syntax: 'System.out.println(value);',
      example: `public class Demo {\n    public static void main(String[] args) {\n        for (int i = 0; i < 3; i++) {\n            System.out.println(i);\n        }\n    }\n}`,
      output: '0\n1\n2', mistakes: ['Forgetting the semicolon.'], takeaway: 'Practice makes progress.',
      references: [], relatedSets: [],
    },
  })
  const row = (document: { id: string; kind: string }, version = 1) => ({ kind: document.kind, id: document.id, version, publishedAt: '2026-12-15T00:00:00Z', document })
  for (let index = 1; index <= lessons; index++) rows.push(row(lesson(index)))
  for (let index = 1; index <= lessons; index++) for (let number = 1; number <= perLesson; number++) {
    rows.push(row(quiz(`java-start-${pad(index)}-${pad(number)}`, `Java ${pad(index)} · Quiz ${pad(number)}`, 'java', `java-unit-${pad(index)}`, `java-lesson-${pad(index)}`)))
  }
  for (const extra of options.extraQuizzes ?? []) rows.push(row(quiz(extra.id, extra.title, extra.language ?? 'python', extra.topic ?? 'py-getting-started', undefined, sampleQuestions)))
  for (const [index, daily] of (options.dailies ?? []).entries()) {
    const version = daily.version ?? 1
    rows.push({
      kind: 'daily', id: `daily-${index + 1}`, version: 1, publishedAt: '2026-12-15T00:00:00Z',
      availableForMs: daily.availableForMs ?? 3_600_000,
      document: {
        id: `daily-${index + 1}`, title: `Daily ${index + 1}`, kind: 'daily', provenance: { source: 'manual' },
        data: { quizId: daily.id, date: daily.date ?? today(), timezone: daily.timezone ?? 'Asia/Kolkata' },
      },
    })
    // A daily can point at a different version of a quiz that is also listed.
    if (version !== 1) rows.push(row(quiz(daily.id, `Daily version ${version}`, 'python', 'py-getting-started', undefined, sampleQuestions), version))
  }
  return rows
}

/** Stub the published catalogue and the rest of the authenticated API surface. */
export async function stubLibrary(page: Page, rows: ReturnType<typeof libraryCatalogue>) {
  await page.route('**/rest/v1/**', route => route.fulfill({ json: [] }))
  await page.route('**/rest/v1/rpc/kidquill_leaderboard', route => route.fulfill({
    json: { period: 'weekly', language: 'overall', timeZone: 'Asia/Kolkata', start: null, end: null, entries: [], total: 0, hasMore: false },
  }))
  await page.route('**/rest/v1/rpc/kidquill_published_catalog', route => route.fulfill({ json: rows }))
}

export async function openLibrary(page: Page, path = '/#/library') {
  await page.goto(path)
  await expect(page.getByRole('heading', { name: 'Quiz library' })).toBeVisible()
  // WebKit and Firefox can take several seconds to hydrate the full course.
  await expect(page.locator('#library-course')).toBeVisible({ timeout: 20_000 })
}

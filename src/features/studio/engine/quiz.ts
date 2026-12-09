import { z } from 'zod'
import { questionSchema, type Question } from '../../../data/schema'

const id = z.string().regex(/^[a-z0-9-]{1,128}$/)
const text = z.string().trim().min(1).max(12000)
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  const parsed = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}, 'Use a real calendar date in YYYY-MM-DD form.')
export const timezone = z.string().trim().min(1).max(64).refine(value => {
  try { new Intl.DateTimeFormat('en', { timeZone: value }); return true } catch { return false }
}, 'Use an IANA timezone such as Asia/Kolkata.')
export function publicationTimezone() {
  const configured = timezone.safeParse(import.meta.env.VITE_KIDQUILL_PUBLICATION_TIMEZONE)
  return configured.success ? configured.data : 'Asia/Kolkata'
}
export const quizDifficulties = ['beginner', 'intermediate', 'advanced'] as const
export const quizFormats = ['topic', 'mixed', 'revision'] as const
export const quizLimits = { questions: 50, timeMinutes: 180 } as const

export const quizDataSchema = z.object({
  language: id,
  topic: id,
  lessonId: id.optional(),
  description: text,
  difficulty: z.enum(quizDifficulties),
  format: z.enum(quizFormats).optional(),
  timeLimitMinutes: z.number().int().min(1).max(quizLimits.timeMinutes).nullable(),
  // A quiz stores immutable question snapshots. Editing the bank later must not
  // change a published quiz or the meaning of an existing attempt.
  questions: z.array(questionSchema).max(quizLimits.questions),
}).strict()
export type QuizData = z.infer<typeof quizDataSchema>

export const dailyDataSchema = z.object({
  quizId: id,
  date,
  timezone: timezone.default('Asia/Kolkata'),
}).strict()
export type DailyData = z.infer<typeof dailyDataSchema>

export interface QuizCatalogEntry { kind: string; id: string; data: unknown }
export interface QuizValidation { errors: string[]; warnings: string[] }

const normalize = (value: string) => value.trim().replace(/\s+/g, ' ')
const canonical = (value: unknown) => JSON.stringify(value, (_, item: unknown) =>
  item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b, 'en')))
    : item)
const markup = /<(?:script|iframe|object|embed|style|img|svg|a)\b|on[a-z]+\s*=|javascript:/i
const unsafeText = (value: string) => markup.test(value)

function catalogEntry(catalog: readonly QuizCatalogEntry[], kind: string, identifier: string) {
  return catalog.find(item => item.kind === kind && item.id === identifier)
}

function questionProblems(question: Question) {
  const errors: string[] = []
  const optionIds = new Set(question.options.map(option => option.id))
  if (new Set(question.options.map(option => normalize(option.text))).size !== question.options.length) {
    errors.push('Answer options repeat after whitespace normalization.')
  }
  if (!question.correctOptionIds.every(identifier => optionIds.has(identifier))) {
    errors.push('Every correct answer must reference an option in this question.')
  }
  if (question.type !== 'multiple' && question.correctOptionIds.length !== 1) {
    errors.push('A single-answer question needs exactly one correct option.')
  }
  if (question.type === 'multiple' && (question.correctOptionIds.length < 2 || question.correctOptionIds.length >= question.options.length)) {
    errors.push('A multiple-answer question needs at least two correct options and one distractor.')
  }
  if (question.explanation.trim().length < 20) errors.push('The authored explanation is too short to be useful.')
  if (question.code && question.code.length > 20_000) errors.push('Question code exceeds 20,000 characters.')
  if (unsafeText(question.question) || question.options.some(option => unsafeText(option.text)) ||
      unsafeText(question.explanation) || (question.hint ? unsafeText(question.hint) : false)) {
    errors.push('Question text contains markup or active content. Store plain text only.')
  }
  return errors
}

export function validateQuiz(data: QuizData, catalog: readonly QuizCatalogEntry[]): QuizValidation {
  const errors: string[] = []
  const warnings: string[] = []
  if (data.questions.length === 0) errors.push('Add at least one question before publication.')
  if (data.questions.length > quizLimits.questions) errors.push(`A quiz may contain at most ${quizLimits.questions} questions.`)
  const language = catalogEntry(catalog, 'language', data.language)
  if (!language) errors.push(`Unknown course ${data.language}.`)
  const topic = catalogEntry(catalog, 'topic', data.topic)
  const topicData = topic?.data as { language?: string } | undefined
  if (!topic || topic.kind !== 'topic' || topicData?.language !== data.language) {
    errors.push('The quiz topic must belong to the selected course.')
  }
  if (data.lessonId) {
    const lesson = catalogEntry(catalog, 'lesson', data.lessonId)
    const lessonData = lesson?.data as { language?: string } | undefined
    if (!lesson || lessonData?.language !== data.language) errors.push('The linked lesson must belong to the selected course.')
  }
  if (data.description.trim().length < 20) warnings.push('A longer description helps learners decide whether to start.')
  const seen = new Set<string>()
  for (const question of data.questions) {
    if (seen.has(question.id)) errors.push(`Question ${question.id} appears more than once in this quiz.`)
    seen.add(question.id)
    if (question.language !== data.language) errors.push(`Question ${question.id} belongs to another course.`)
    if ((!data.format || data.format === 'topic') && question.topic !== data.topic) errors.push(`Question ${question.id} belongs to another topic.`)
    if (question.id.startsWith('inline-') && question.language === 'c' && question.type === 'output') {
      errors.push('Publish C output questions in the bank with C17 evidence before adding them to a quiz.')
    }
    for (const problem of questionProblems(question)) errors.push(`${question.id}: ${problem}`)
    const published = catalogEntry(catalog, 'question', question.id)
    if (published) {
      const bank = published.data as { question?: Question } | undefined
      if (bank?.question && bank.question.version === question.version && canonical(bank.question) !== canonical(question)) {
        errors.push(`Question ${question.id} reuses version ${question.version} with different content.`)
      }
    }
  }
  return { errors, warnings }
}

export function validateDaily(data: DailyData, catalog: readonly QuizCatalogEntry[]): QuizValidation {
  const errors: string[] = []
  const warnings: string[] = []
  const quiz = catalogEntry(catalog, 'quiz', data.quizId)
  if (!quiz) errors.push(`Unknown quiz ${data.quizId}. Create and publish the quiz before scheduling it.`)
  const quizData = quiz?.data as { questions?: unknown[] } | undefined
  if (quizData?.questions && quizData.questions.length === 0) errors.push('The scheduled quiz has no questions.')
  if (data.date < localDate(data.timezone)) warnings.push('This publication date is in the past; learners will not see it as today\'s quiz.')
  return { errors, warnings }
}

/** Calendar date in a configured IANA timezone, formatted YYYY-MM-DD. */
export function localDate(timeZone = 'Asia/Kolkata', now = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now)
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? ''
  return `${value('year')}-${value('month')}-${value('day')}`
}

export function resolveDaily<T extends { id: string; data: DailyData }>(dailies: readonly T[], date: string, timezoneName: string): T | undefined {
  return dailies.find(item => item.data.date === date && item.data.timezone === timezoneName)
}

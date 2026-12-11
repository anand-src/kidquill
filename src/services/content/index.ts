import { z } from 'zod'
import { cloudClient } from '../cloud/client'
import { cloudConfig } from '../cloud/config'
import { readPublishedCache, writePublishedCache, workspaceDatabase } from '../database'
import { documentSchema, type Document } from '../../features/studio/engine/content'
import {
  dailyDataSchema, localDate, publicationTimezone, quizDataSchema, resolveDaily, type QuizData,
} from '../../features/studio/engine/quiz'

const publicationRow = z.object({
  kind: z.string(),
  id: z.string().regex(/^[a-z0-9-]{1,128}$/),
  version: z.number().int().positive(),
  publishedAt: z.string().nullable(),
  document: z.unknown(),
})
export interface PublishedDocument {
  kind: string
  id: string
  version: number
  publishedAt: string | null
  document: Document
}
export interface PublishedCatalogue {
  documents: PublishedDocument[]
  source: 'network' | 'cache' | 'empty'
  fetchedAt: number
  error?: string
}
export interface PublishedQuiz {
  id: string
  version: number
  publishedAt: string | null
  title: string
  data: QuizData
}
export interface DailyAssignment {
  id: string
  version: number
  date: string
  timezone: string
  quiz: PublishedQuiz
}

function decode(rows: unknown[]) {
  return rows.flatMap(row => {
    const parsed = publicationRow.safeParse(row)
    if (!parsed.success) return []
    const document = documentSchema.safeParse(parsed.data.document)
    if (!document.success || document.data.kind !== parsed.data.kind || document.data.id !== parsed.data.id) return []
    return [{
      key: `${parsed.data.kind}/${parsed.data.id}/${parsed.data.version}`,
      kind: parsed.data.kind, id: parsed.data.id, version: parsed.data.version,
      publishedAt: parsed.data.publishedAt, document: document.data,
    }]
  })
}

/**
 * Published content is read through a security-definer RPC that only returns
 * rows in the published state. Drafts, review notes and author identifiers
 * never cross the student boundary. The last valid catalogue stays cached.
 */
export async function loadPublishedCatalogue(options: { refresh?: boolean } = {}): Promise<PublishedCatalogue> {
  const database = workspaceDatabase()
  const cached = await readPublishedCache(database)
  const cachedRows = decode(cached.documents.filter(row => row.current !== false))
  const base: PublishedCatalogue = {
    documents: cachedRows, fetchedAt: cached.fetchedAt,
    source: cachedRows.length ? 'cache' : 'empty',
  }
  const online = typeof navigator === 'undefined' || navigator.onLine !== false
  if (cloudConfig.state !== 'configured' || options.refresh === false || !online) return base
  try {
    const { data, error } = await (await cloudClient()).rpc('kidquill_published_catalog')
    if (error) throw new Error(error.message)
    const fresh = decode(z.array(publicationRow).parse(data))
    await writePublishedCache(fresh, database)
    return {
      documents: fresh, fetchedAt: Date.now(), source: 'network',
    }
  } catch (cause) {
    return { ...base, error: cause instanceof Error ? cause.message : 'Published content is unavailable.' }
  }
}

export function publishedQuizzes(catalogue: PublishedCatalogue): PublishedQuiz[] {
  return catalogue.documents.flatMap(row => {
    if (row.kind !== 'quiz') return []
    const parsed = quizDataSchema.safeParse(row.document.data)
    if (!parsed.success || !parsed.data.questions.length) return []
    return [{ id: row.id, version: row.version, publishedAt: row.publishedAt, title: row.document.title, data: parsed.data }]
  })
}

export function publishedDailies(catalogue: PublishedCatalogue) {
  return catalogue.documents.flatMap(row => {
    if (row.kind !== 'daily') return []
    const parsed = dailyDataSchema.safeParse(row.document.data)
    if (!parsed.success) return []
    return [{ id: row.id, version: row.version, data: parsed.data }]
  })
}

export function todayDaily(catalogue: PublishedCatalogue, timezoneName = publicationTimezone(), now = new Date()): DailyAssignment | undefined {
  const date = localDate(timezoneName, now)
  const quizzes = new Map(publishedQuizzes(catalogue).map(quiz => [quiz.id, quiz]))
  const assignment = resolveDaily(publishedDailies(catalogue), date, timezoneName)
  if (!assignment) return undefined
  const quiz = quizzes.get(assignment.data.quizId)
  if (!quiz) return undefined
  return {
    id: assignment.id, version: assignment.version, date: assignment.data.date,
    timezone: assignment.data.timezone, quiz,
  }
}

export async function readQuizVersion(id: string, version: number) {
  const { documents } = await readPublishedCache()
  const rows = decode(documents.filter(row => row.kind === 'quiz' && row.id === id && row.version === version))
  return publishedQuizzes({ documents: rows, source: 'cache', fetchedAt: 0 })[0]
}

export async function assignPublishedQuiz(run: string, quiz: PublishedQuiz) {
  const { data, error } = await (await cloudClient()).rpc('kidquill_start_published', {
    run, quiz_id: quiz.id, quiz_version: quiz.version,
  })
  if (error || data !== true) throw new Error(error?.message ?? 'Could not assign this quiz.')
}

export async function gradePublishedAnswer(run: string, questionId: string, selected: string[]) {
  const { data, error } = await (await cloudClient()).rpc('kidquill_grade_published', {
    run, question_id: questionId, selected,
  })
  if (error) throw new Error(error.message)
  return z.object({ selected: z.array(z.string()).min(1), correct: z.boolean(), at: z.number().int().nonnegative() }).parse(data)
}

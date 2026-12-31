import { z } from 'zod'
import { questionSchema } from '../../../data/schema'
import { dailyDataSchema, quizDataSchema, validateDaily, validateQuiz } from './quiz'

export const contentKinds = ['language', 'topic', 'lesson', 'question', 'set', 'settings', 'quiz', 'daily'] as const
export const contentStates = ['draft', 'validated', 'reviewed', 'published', 'archived'] as const
const id = z.string().regex(/^[a-z0-9-]{1,128}$/)
const text = z.string().trim().min(1).max(12000)
const title = z.string().trim().min(1).max(240)
const ids = z.array(id).max(340).refine(values => new Set(values).size === values.length, 'Duplicate identifier.')
const objectives = z.array(z.object({ id, text })).min(1).max(25)
  .refine(values => new Set(values.map(value => value.id)).size === values.length, 'Duplicate objective.')
const references = z.array(z.object({ label: title, url: z.string().url().max(800).refine(value => {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password
  } catch { return false }
}, 'Links must be HTTPS without credentials.') })).max(30)
const provenance = z.discriminatedUnion('source', [
  z.object({ source: z.literal('manual') }).strict(),
  z.object({ source: z.literal('import'), reference: title.optional() }).strict(),
  z.object({ source: z.literal('generated'), provider: title, model: title, templateVersion: title }).strict(),
])
const base = { id, title, provenance }
export const documentSchema = z.discriminatedUnion('kind', [
  z.object({ ...base, kind: z.literal('language'), data: z.object({ description: text }).strict() }).strict(),
  z.object({ ...base, kind: z.literal('topic'), data: z.object({
    language: id, description: text, order: z.number().int().min(1).max(1000), objectives, tags: ids, prerequisites: ids,
  }).strict() }).strict(),
  z.object({ ...base, kind: z.literal('lesson'), data: z.object({
    language: id, topic: id, description: text, definition: text, objectives, explanation: text, syntax: text, example: text,
    input: z.string().max(4000).optional(), output: text, mistakes: z.array(text).min(1).max(25), takeaway: text,
    references, relatedSets: ids, markdown: z.string().max(40000).optional(),
  }).strict() }).strict(),
  z.object({ ...base, kind: z.literal('question'), data: z.object({
    question: questionSchema, objective: id, references, lessonId: id.optional(),
    misconceptions: z.record(id, id), verification: z.object({ method: z.enum(['editorial','gcc-c17']), evidence: text }).optional(),
  }).strict() }).strict(),
  z.object({ ...base, kind: z.literal('set'), data: z.object({
    language: id, topic: id, lessonId: id.optional(), questionIds: ids.refine(values => values.length > 0),
  }).strict() }).strict(),
  z.object({ ...base, kind: z.literal('settings'), data: z.object({ notes: text, releaseLabel: title }).strict() }).strict(),
  z.object({ ...base, kind: z.literal('quiz'), data: quizDataSchema }).strict(),
  z.object({ ...base, kind: z.literal('daily'), data: dailyDataSchema }).strict(),
])
export const studioRowSchema = z.object({
  kind: z.enum(contentKinds), content_id: id, version: z.number().int().positive(), sequence: z.number().int().positive(),
  state: z.enum(contentStates), payload: z.unknown(), author_id: z.string().nullable(), reviewer_id: z.string().nullable(),
  review_note: z.string().nullable(), published_at: z.string().nullable(), created_at: z.string(),
})
export type Document = z.infer<typeof documentSchema>
export type StudioRow = z.infer<typeof studioRowSchema>
export type ContentKind = Document['kind']
export type Catalog = Document[]
export const identity = (doc: Pick<Document, 'kind' | 'id'>) => `${doc.kind}/${doc.id}`

export function hasArchiveDependents(target: Document, catalog: Catalog) {
  // Only daily schedules reference a quiz. Revalidating every unrelated
  // question here would run the bank-wide duplicate scan once per question.
  if (target.kind === 'quiz') return catalog.some(doc => doc.kind === 'daily' && doc.data.quizId === target.id)
  const remaining = catalog.filter(doc => identity(doc) !== identity(target))
  return remaining.some(doc => validateDocument(doc, remaining).errors.some(error => error.includes(target.id)))
}

/** Decodes a stored Studio version, keeping the question's own version in sync. */
export function decodeStudioRow(row: StudioRow): Document | undefined {
  const result = documentSchema.safeParse(row.payload)
  if (!result.success) return undefined
  const doc = result.data
  if (doc.kind === 'question') doc.data.question.version = row.version
  return doc
}

const normalize = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().replace(/\s+/g, ' ')
// Case and punctuation can change the meaning of C tokens and program output.
const normalizeOption = (value: string) => value.trim().replace(/\s+/g, ' ')
const canonicalJson = (value: unknown) => JSON.stringify(value, (_, object: unknown) =>
  object && typeof object === 'object' && !Array.isArray(object)
    ? Object.fromEntries(Object.entries(object).sort(([a], [b]) => a.localeCompare(b, 'en')))
    : object)
const words = (value: string) => new Set(normalize(value).split(' '))

export function validateDocument(raw: unknown, catalog: Catalog) {
  const parsed = documentSchema.safeParse(raw)
  if (!parsed.success) return { errors: parsed.error.issues.map(issue => `${issue.path.join('.') || 'Document'}: ${issue.message}`), warnings: [] }
  const doc = parsed.data
  const find = (kind: ContentKind, identifier: string) => catalog.find(item => item.kind === kind && item.id === identifier)
  const errors: string[] = []
  const warnings: string[] = []
  const data = doc.data
  if ('language' in data && !find('language', data.language)) errors.push('Unknown language.')
  if ('topic' in data) {
    const topic = find('topic', data.topic)
    if (topic?.kind !== 'topic' || topic.data.language !== data.language) errors.push('Topic does not belong to the selected language.')
  }
  if (doc.kind === 'topic') {
    const visited = new Set<string>()
    const visitsCurrent = (item: string): boolean => {
      if (item === doc.id) return true
      if (visited.has(item)) return false
      visited.add(item)
      const node = find('topic', item)
      return node?.kind === 'topic' && node.data.prerequisites.some(visitsCurrent)
    }
    for (const prerequisite of doc.data.prerequisites) {
      const node = find('topic', prerequisite)
      if (node?.kind !== 'topic' || node.data.language !== doc.data.language) errors.push(`Invalid prerequisite ${prerequisite}.`)
      if (visitsCurrent(prerequisite)) errors.push(`Prerequisite cycle via ${prerequisite}.`)
    }
  }
  if (doc.kind === 'lesson') {
    for (const key of doc.data.relatedSets) {
      const row = find('set', key)
      if (row?.kind !== 'set' || row.data.language !== doc.data.language) errors.push(`Invalid related set ${key}.`)
    }
  }
  if (doc.kind === 'question') {
    const q = doc.data.question
    const topic = find('topic', q.topic)
    if (doc.data.lessonId) {
      const lesson = find('lesson', doc.data.lessonId)
      if (lesson?.kind !== 'lesson' || lesson.data.language !== q.language) errors.push('The associated lesson must belong to the question course.')
    }
    if (q.id !== doc.id) errors.push('The stable question ID must match the document ID.')
    if (q.id.startsWith('inline-')) errors.push('The inline- prefix is reserved for questions authored inside a quiz.')
    if (q.code && q.code.length > 20_000) errors.push('Question code exceeds 20,000 characters.')
    if (q.hint && q.hint.length > 12_000) errors.push('The hint exceeds 12,000 characters.')
    if (![q.question, q.explanation, ...q.options.map(option => option.text)].every(value => value.trim().length > 0 && value.length <= 12000)) {
      errors.push('Question, explanation and options require non-blank text within the length limit.')
    }
    if (topic?.kind !== 'topic' || topic.data.language !== q.language) errors.push('Invalid question topic or language.')
    if (topic?.kind === 'topic' && !topic.data.objectives.some(item => item.id === doc.data.objective)) errors.push('Unknown topic objective.')
    if (q.tags.some(tag => !id.safeParse(tag).success || (topic?.kind === 'topic' && !topic.data.tags.includes(tag))) ||
        new Set(q.tags).size !== q.tags.length) errors.push('Use unique concept tags from the topic.')
    if (new Set(q.options.map(option => normalizeOption(option.text))).size !== q.options.length) errors.push('Answer options repeat after normalization.')
    for (const option of Object.keys(doc.data.misconceptions)) {
      if (!q.options.some(item => item.id === option) || q.correctOptionIds.includes(option)) errors.push(`Misconception ${option} must name a wrong option.`)
    }
    const fingerprint = `${normalize(q.question)}\n${q.code?.trim() ?? ''}`
    const tokens = words(q.question)
    for (const candidate of catalog) {
      if (candidate.kind !== 'question' || candidate.id === doc.id || candidate.data.question.language !== q.language) continue
      const other = candidate.data.question
      if (`${normalize(other.question)}\n${other.code?.trim() ?? ''}` === fingerprint) {
        errors.push(`Duplicate of ${other.id}.`)
        continue
      }
      if (tokens.size < 6 || q.topic !== other.topic) continue
      const comparison = words(other.question)
      const overlap = [...tokens].filter(word => comparison.has(word)).length
      if (overlap / (tokens.size + comparison.size - overlap) >= 0.82) warnings.push(`Similar wording to ${other.id}; review before approval.`)
    }
    if (q.language === 'c' && q.type === 'output' && doc.data.verification?.method !== 'gcc-c17') {
      warnings.push('C output requires controlled GCC C17 evidence before review.')
    }
  }
  if (doc.kind === 'set') {
    for (const identifier of doc.data.questionIds) {
      const q = find('question', identifier)
      if (q?.kind !== 'question' || q.data.question.topic !== doc.data.topic || q.data.question.language !== doc.data.language) {
        errors.push(`Question ${identifier} is unavailable or belongs to another topic.`)
      }
    }
    if (doc.data.lessonId) {
      const lesson = find('lesson', doc.data.lessonId)
      if (lesson?.kind !== 'lesson' || lesson.data.language !== doc.data.language) errors.push('Invalid lesson association.')
    }
  }
  if (doc.kind === 'quiz') {
    const quiz = validateQuiz(doc.data, catalog)
    errors.push(...quiz.errors)
    warnings.push(...quiz.warnings)
  }
  if (doc.kind === 'daily') {
    const daily = validateDaily(doc.data, catalog)
    errors.push(...daily.errors)
    warnings.push(...daily.warnings)
    const linked = find('quiz', doc.data.quizId)
    if (linked?.kind === 'quiz' && catalog.some(item => {
      if (item.kind !== 'daily' || item.id === doc.id ||
        item.data.date !== doc.data.date || item.data.timezone !== doc.data.timezone) return false
      const other = find('quiz', item.data.quizId)
      return other?.kind === 'quiz' && other.data.language === linked.data.language
    })) {
      errors.push('A daily quiz already uses this date and timezone for this course. Choose another course or date.')
    }
  }
  return { document: doc, errors, warnings }
}

export function parseImport(text: string, catalog: Catalog) {
  if (new TextEncoder().encode(text).length > 512_000) return { error: 'Import exceeds 512 KB.', items: [] }
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return { error: 'Invalid JSON.', items: [] } }
  const batch = z.object({ version: z.literal(1), documents: z.array(z.unknown()).min(1).max(100) }).strict().safeParse(raw)
  if (!batch.success) return { error: 'Expected a version 1 content export with 1–100 documents.', items: [] }
  const valid = batch.data.documents.flatMap(item => {
    const doc = documentSchema.safeParse(item)
    return doc.success ? [doc.data] : []
  })
  const candidateCatalog = [...valid, ...catalog]
  const keys = new Set<string>()
  return { items: batch.data.documents.map(entry => {
    const result = validateDocument(entry, candidateCatalog)
    const doc = result.document
    const previous = doc && catalog.find(item => identity(item) === identity(doc))
    const prior = doc && keys.has(identity(doc))
    if (doc) keys.add(identity(doc))
    if (prior) result.errors.push('Repeated identity in this import.')
    const unchanged = previous && canonicalJson(previous) === canonicalJson(doc)
    return { ...result, disposition: unchanged ? 'unchanged' : previous ? 'new version' : 'addition' }
  }) }
}

import Dexie, { type Table } from 'dexie'
import type { Session } from '../../features/quiz/engine'
import type { Question } from '../../data/schema'
import { sameQuestions } from '../../lib/questions'
import { workspaceScope } from './workspace'
import type { Preferences } from '../../stores/preferences'
import { isHostedBookmark, isHostedPractice } from '../../data/curriculum'
import { localDay } from '../../features/progress/date'
import type { PracticeMode } from '../../features/adaptive/modes'
import type { RevisionPostponement } from '../../features/adaptive/engine/revision'
import { evidenceEnabled, hintEvidence, postponementEvidence, queueEvidence, type PendingEvidence } from './evidence'

export interface Bookmark { questionId: string; savedAt: number }
export interface LessonProgress { lessonId: string; objectiveIds: string[]; viewedAt: number; completedAt: number | null }
export interface CachedPublication {
  key: string
  kind: string
  id: string
  version: number
  publishedAt: string | null
  document: unknown
  current?: boolean
}
export interface ImportHistoryEntry {
  id: string
  at: number
  source: string
  total: number
  accepted: number
  rejected: number
  unchanged: number
}
export interface AttemptHint {
  sessionId: string
  questionId: string
  at: number
  selected: string[]
  used?: boolean
  version?: number
}
export type RecordKind = 'session' | 'bookmark' | 'preferences'
export type RecordContent = Session | Bookmark | Preferences | null
export interface PendingRecord { key: string; kind: RecordKind; id: string; content: RecordContent; base: number; nonce: string; preserve: boolean }

export class LearningDatabase extends Dexie {
  sessions!: Table<Session, string>
  bookmarks!: Table<Bookmark, string>
  lessons!: Table<LessonProgress, string>
  attemptHints!: Table<AttemptHint, [string, string]>
  openHints!: Table<{ sessionId: string; questionId: string }, [string, string]>
  postponements!: Table<RevisionPostponement, string>
  pending!: Table<PendingRecord, string>
  versions!: Table<{ key: string; revision: number }, string>
  metadata!: Table<{ key: string; value: number }, string>
  evidencePending!: Table<PendingEvidence, string>
  evidenceReading!: Table<PendingEvidence, string>
  publishedContent!: Table<CachedPublication, string>
  contentSync!: Table<{ key: string; fetchedAt: number }, string>
  importHistory!: Table<ImportHistoryEntry, string>

  constructor(readonly scope: string | null) {
    super(scope ? `codequiz-learning.account.${scope}` : 'codequiz-learning')
    this.version(1).stores({ sessions: 'id, [language+topic], status, updatedAt', bookmarks: 'questionId, savedAt' })
    if (scope) this.version(2).stores({ pending: 'key', versions: 'key', metadata: 'key' })
    this.version(3).stores({ lessons: 'lessonId, viewedAt', attemptHints: '[sessionId+questionId]' })
    this.version(4).stores({ postponements: 'questionId', openHints: '[sessionId+questionId]' })
    if (scope) this.version(5).stores({ evidencePending: 'key,kind', evidenceReading: 'key' })
    this.version(6).stores({
      publishedContent: 'key, kind, id', contentSync: 'key', importHistory: 'id, at',
    })
  }
}
export const db = new LearningDatabase(null)
const accounts = new Map<string, LearningDatabase>()
export function workspaceDatabase(scope = workspaceScope()) {
  if (!scope) return db
  let database = accounts.get(scope)
  if (!database) {
    database = new LearningDatabase(scope)
    accounts.set(scope, database)
  }
  return database
}
async function validatedSessions(sessions: Session[]) {
  if (sessions.length) {
    const { sessionSchema } = await import('../../features/quiz/engine')
    for (const row of sessions) sessionSchema.parse(row)
  }
  return sessions
}

/** Home subscribes only to sessions. Bookmark and lesson writes don't invalidate it. */
export async function readDashboardSessions(database = workspaceDatabase()) {
  return validatedSessions(await database.sessions.orderBy('updatedAt').reverse().toArray())
}

export async function readLearning(database = workspaceDatabase()) {
  const [sessions, bookmarks, lessons] = await database.transaction('r', database.sessions, database.bookmarks, database.lessons, () => Promise.all([
    database.sessions.orderBy('updatedAt').reverse().toArray(),
    database.bookmarks.orderBy('savedAt').reverse().toArray(),
    database.lessons.orderBy('viewedAt').reverse().toArray(),
  ]))
  return { sessions: await validatedSessions(sessions), bookmarks, lessons }
}
function writableTables(database: LearningDatabase) {
  const tables = [database.sessions, database.bookmarks]
  return database.scope ? [...tables, database.pending, database.versions, ...(evidenceEnabled ? [database.evidencePending] : [])] : tables
}
export async function queueRecord(database: LearningDatabase, kind: RecordKind, id: string, content: RecordContent, preserve = false) {
  if (!database.scope) return
  const key = `${kind}/${id}`
  const prior = await database.pending.get(key)
  const revision = await database.versions.get(key)
  await database.pending.put({ key, kind, id, content, base: prior?.base ?? revision?.revision ?? 0, nonce: crypto.randomUUID(), preserve })
}
export async function startSession(language: string, topic: string, questionIds: string[], kind: Session['kind'] = 'lesson', database = workspaceDatabase(), mode?: PracticeMode, issuedId?: string) {
  const { sessionSchema } = await import('../../features/quiz/engine')
  return database.transaction('rw', writableTables(database), async () => {
    const matching = await database.sessions.where('[language+topic]').equals([language, topic]).toArray()
    const active = matching.find(s => s.status === 'active' && !s.assessment && s.kind === kind && s.mode === mode && sameQuestions(s.questionIds, questionIds))
    if (active) return active
    const now = Date.now()
    const session = sessionSchema.parse({
      id: issuedId ?? crypto.randomUUID(), language, topic, questionIds, kind, mode, status: 'active', attempts: [], index: 0, startedAt: now, updatedAt: now,
    })
    await database.sessions.add(session)
    if (isHostedPractice(session)) await queueRecord(database, 'session', session.id, session)
    else await queueEvidence(database, { kind: 'session', id: session.id, content: session })
    return session
  })
}
export function startAdaptiveSession(questionIds: string[], mode: PracticeMode, language = 'c', issuedId?: string) {
  return startSession(language, 'adaptive', questionIds, 'adaptive', workspaceDatabase(), mode, issuedId)
}

/** Personal assessments stay in this workspace and never enter either reward protocol. */
export async function startMockTest(language: string, questionIds: string[], minutes: NonNullable<Session['assessment']>['minutes']) {
  const database = workspaceDatabase()
  const { sessionSchema } = await import('../../features/quiz/engine')
  const now = Date.now()
  const session = sessionSchema.parse({
    id: crypto.randomUUID(), language, topic: 'adaptive', kind: 'adaptive', mode: 'mixed', questionIds,
    index: 0, attempts: [], startedAt: now, updatedAt: now, status: 'active',
    assessment: { minutes, picks: {}, flagged: [] },
  })
  await database.sessions.add(session)
  return session
}

export async function updateMockTest(id: string, action:
  { index: number } | { question: Question; optionId: string } | { flag: string } | { submit: Question[] }) {
  const database = workspaceDatabase()
  const { grade, sessionSchema } = await import('../../features/quiz/engine')
  return database.transaction('rw', database.sessions, async () => {
    const session = await database.sessions.get(id)
    if (!session?.assessment || session.status !== 'active') return
    const assessment = { ...session.assessment }
    const deadline = assessment.minutes ? session.startedAt + assessment.minutes * 60_000 : Infinity
    const now = Date.now()
    let next: Session = { ...session, assessment, updatedAt: Math.max(session.updatedAt, now) }
    if ('submit' in action) {
      const questions = new Map(action.submit.map(question => [question.id, question]))
      const at = Math.max(session.updatedAt, Math.min(deadline, now))
      const attempts = session.questionIds.flatMap(questionId => {
        const selected = assessment.picks[questionId]
        if (!selected) return []
        const question = questions.get(questionId)
        if (!question || question.language !== session.language) throw new Error('Question unavailable.')
        return [{ questionId, selected, correct: grade(question, selected), at, day: localDay(new Date(at)) }]
      })
      next = { ...next, attempts, status: 'complete', updatedAt: at }
    } else if (now >= deadline) return
    else if ('index' in action) next.index = action.index
    else if ('flag' in action) {
      assessment.flagged = assessment.flagged.includes(action.flag)
        ? assessment.flagged.filter(item => item !== action.flag) : [...assessment.flagged, action.flag]
    } else {
      const { question, optionId } = action
      if (question.id !== session.questionIds[session.index] || !question.options.some(option => option.id === optionId)) return
      const previous = assessment.picks[question.id] ?? []
      const picks = previous.includes(optionId) ? previous.filter(option => option !== optionId)
        : question.type === 'multiple' ? [...previous, optionId] : [optionId]
      assessment.picks = { ...assessment.picks }
      if (picks.length) assessment.picks[question.id] = picks
      else delete assessment.picks[question.id]
    }
    await database.sessions.put(sessionSchema.parse(next))
  })
}
/** Starts a session against one immutable published quiz version. */
export async function startQuizSession(quiz: {
  id: string; version: number; title: string; language: string; topic: string; questions: Question[]; timeLimitMinutes: number | null
}, database = workspaceDatabase()) {
  const { sessionSchema } = await import('../../features/quiz/engine')
  return database.transaction('rw', database.sessions, async () => {
    const questionIds = quiz.questions.map(question => question.id)
    const matching = await database.sessions.where('[language+topic]').equals([quiz.language, quiz.topic]).toArray()
    const now = Date.now()
    const active = matching.find(s => s.status === 'active' && s.kind === 'quiz' &&
      s.quiz?.id === quiz.id && s.quiz.version === quiz.version &&
      (!quiz.timeLimitMinutes || now < s.startedAt + quiz.timeLimitMinutes * 60_000))
    if (active) return active
    const session = sessionSchema.parse({
      id: crypto.randomUUID(), language: quiz.language, topic: quiz.topic, kind: 'quiz',
      quiz: { id: quiz.id, version: quiz.version, title: quiz.title },
      questionVersions: quiz.questions.map(question => question.version),
      questionIds, status: 'active', attempts: [], index: 0, startedAt: now, updatedAt: now,
    })
    await database.sessions.add(session)
    return session
  })
}
/** Published content is cached locally so an interrupted connection never removes a learner's quizzes. */
export async function readPublishedCache(database = workspaceDatabase()) {
  const [documents, meta] = await Promise.all([
    database.publishedContent.toArray(), database.contentSync.get('published'),
  ])
  return { documents, fetchedAt: meta?.fetchedAt ?? 0 }
}
export async function writePublishedCache(rows: CachedPublication[], database = workspaceDatabase()) {
  await database.transaction('rw', database.publishedContent, database.contentSync, async () => {
    await database.publishedContent.toCollection().modify({ current: false })
    await database.publishedContent.bulkPut(rows.map(row => ({ ...row, current: true })))
    await database.contentSync.put({ key: 'published', fetchedAt: Date.now() })
  })
}
export async function readImportHistory(database = workspaceDatabase()) {
  return database.importHistory.orderBy('at').reverse().limit(25).toArray()
}
export async function recordImport(entry: ImportHistoryEntry, database = workspaceDatabase()) {
  await database.importHistory.put(entry)
  if (await database.importHistory.count() > 100) {
    const stale = await database.importHistory.orderBy('at').reverse().offset(100).primaryKeys()
    await database.importHistory.bulkDelete(stale)
  }
}

async function updateSession(database: LearningDatabase, id: string, update: (previous: Session) => Session, observation?: { used?: boolean; version: number }) {
  const tables = observation ? [...writableTables(database), database.attemptHints, database.openHints] : writableTables(database)
  return database.transaction('rw', tables, async () => {
    const previous = await database.sessions.get(id)
    if (!previous) throw new Error('This session is no longer available.')
    if (previous.assessment) throw new Error('Use assessment controls to update this session.')
    const next = update(previous)
    if (next !== previous) {
      await database.sessions.put(next)
      if (observation && previous.kind !== 'quiz') {
        const { questionId, at, selected } = next.attempts[previous.index]
        const key: [string, string] = [id, questionId]
        const opened = observation.used === true || Boolean(await database.openHints.get(key))
        const hint = { sessionId: id, questionId, at, selected, version: observation.version, used: opened || observation.used }
        await database.attemptHints.put(hint)
        await queueEvidence(database, hintEvidence(hint))
        if (opened) await database.openHints.delete(key)
      }
      if (isHostedPractice(next)) await queueRecord(database, 'session', next.id, next)
      else if (next.kind !== 'quiz') await queueEvidence(database, { kind: 'session', id: next.id, content: next })
    }
    return next
  })
}
export async function saveAnswer(id: string, question: Question, selected: string[], hintUsed?: boolean) {
  const database = workspaceDatabase()
  const { submit } = await import('../../features/quiz/engine')
  return updateSession(database, id, s => submit(s, question, selected), { used: hintUsed, version: question.version })
}
export async function saveGradedQuizAnswer(id: string, question: Question, answer: { selected: string[]; correct: boolean; at: number }, database = workspaceDatabase()) {
  const { submitGraded } = await import('../../features/quiz/engine')
  return updateSession(database, id, session => {
    if (session.kind !== 'quiz' || question.version !== session.questionVersions?.[session.index]) return session
    return submitGraded(session, question, answer.selected, answer.correct, answer.at)
  })
}
export async function finishPublishedQuiz(id: string) {
  const database = workspaceDatabase()
  const { sessionSchema } = await import('../../features/quiz/engine')
  return updateSession(database, id, session => {
    if (session.kind !== 'quiz' || session.status !== 'active') return session
    const full = session.attempts.length === session.questionIds.length
    return sessionSchema.parse({
      ...session, submittedEarly: full ? undefined : true, status: 'complete', updatedAt: Math.max(Date.now(), session.updatedAt),
    })
  })
}
export async function recordHintOpened(sessionId: string, questionId: string) {
  const database = workspaceDatabase()
  await database.transaction('rw', database.sessions, database.openHints, async () => {
    const session = await database.sessions.get(sessionId)
    if (session?.status === 'active' && session.questionIds[session.index] === questionId && !session.attempts[session.index]) {
      await database.openHints.put({ sessionId, questionId })
    }
  })
}
export async function nextQuestion(id: string, questionId: string) {
  const database = workspaceDatabase()
  const { advance } = await import('../../features/quiz/engine')
  return updateSession(database, id, s => advance(s, questionId))
}
export async function toggleBookmark(questionId: string) {
  const database = workspaceDatabase()
  await database.transaction('rw', writableTables(database), async () => {
    const bookmark = await database.bookmarks.get(questionId) ? null : { questionId, savedAt: Date.now() }
    if (bookmark) await database.bookmarks.add(bookmark)
    else await database.bookmarks.delete(questionId)
    if (isHostedBookmark(questionId)) await queueRecord(database, 'bookmark', questionId, bookmark)
  })
}
export async function recordLessonVisit(lessonId: string, database = workspaceDatabase()) {
  await database.transaction('rw', [database.lessons, ...(database.scope && evidenceEnabled ? [database.evidenceReading, database.evidencePending] : [])], async () => {
    const current = await database.lessons.get(lessonId)
    const viewedAt = Math.max(Date.now(), current?.viewedAt ?? 0)
    await database.lessons.put({ lessonId, objectiveIds: [], completedAt: null, ...current, viewedAt })
    await queueEvidence(database, { kind: 'visit', id: lessonId, content: { lessonId, at: viewedAt } })
  })
}

export async function setLessonObjective(lessonId: string, objectiveId: string, checked: boolean, objectiveCount: number) {
  const database = workspaceDatabase()
  await database.transaction('rw', [database.lessons, ...(database.scope && evidenceEnabled ? [database.evidenceReading, database.evidencePending] : [])], async () => {
    const current = await database.lessons.get(lessonId)
    const objectiveIds = new Set(current?.objectiveIds)
    if (checked) objectiveIds.add(objectiveId)
    else objectiveIds.delete(objectiveId)
    const now = Date.now()
    await database.lessons.put({
      lessonId, objectiveIds: [...objectiveIds], viewedAt: now,
      completedAt: objectiveIds.size === objectiveCount ? current?.completedAt ?? now : null,
    })
    if (database.scope && evidenceEnabled) {
      const id = `${lessonId}/${objectiveId}`
      const prior = await database.evidenceReading.get(`objective/${id}`)
      const at = Math.max(now, (prior?.kind === 'objective' ? prior.content.at : 0) + 1)
      await queueEvidence(database, { kind: 'objective', id, content: { lessonId, objectiveId, at, checked } })
    }
  })
}

export function readAdaptiveRecords(database = workspaceDatabase()) {
  return database.transaction('r', database.attemptHints, database.postponements, async () => ({
    hints: await database.attemptHints.toArray(), postponements: await database.postponements.toArray(),
  }))
}

export async function postponeRevision(note: RevisionPostponement, database = workspaceDatabase()) {
  await database.transaction('rw', [database.sessions, database.postponements, ...(database.scope && evidenceEnabled ? [database.evidencePending] : [])], async () => {
    const session = await database.sessions.get(note.sessionId)
    if (!session?.attempts.some(attempt => attempt.questionId === note.questionId && attempt.at === note.attemptAt)) return
    const prior = await database.postponements.get(note.questionId)
    if (prior && (prior.attemptAt > note.attemptAt ||
      (prior.attemptAt === note.attemptAt && prior.sessionId === note.sessionId && prior.until >= note.until))) return
    await database.postponements.put(note)
    await queueEvidence(database, postponementEvidence(note))
  })
}

export async function replaceLearning(data: {
  sessions: Session[]; bookmarks: Bookmark[]; lessons?: LessonProgress[]; attemptHints?: AttemptHint[]
  postponements?: RevisionPostponement[]; publicationRows?: CachedPublication[]
}) {
  if (workspaceScope()) throw new Error('Switch to guest mode before replacing local learning data.')
  await db.transaction('rw', [db.sessions, db.bookmarks, db.lessons, db.attemptHints, db.postponements, db.openHints, db.publishedContent], async () => {
    await db.sessions.clear()
    await db.bookmarks.clear()
    await db.lessons.clear()
    await db.attemptHints.clear()
    await db.postponements.clear()
    await db.openHints.clear()
    await db.sessions.bulkAdd(data.sessions)
    await db.bookmarks.bulkAdd(data.bookmarks)
    await db.lessons.bulkAdd(data.lessons ?? [])
    await db.attemptHints.bulkAdd(data.attemptHints ?? [])
    await db.postponements.bulkAdd(data.postponements ?? [])
    for (const row of data.publicationRows ?? []) if (!await db.publishedContent.get(row.key)) {
      await db.publishedContent.add({ ...row, current: false })
    }
  })
}

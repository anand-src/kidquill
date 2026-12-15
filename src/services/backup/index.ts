import { z } from 'zod'
import { loadBank, languages } from '../../data/curriculum'
import { courseFinalAssessment, coursePracticeSets } from '../../data/practice'
import { sameQuestions } from '../../lib/questions'
import { lessonsFor } from '../../data/lesson-index'
import { grade, sessionSchema } from '../../features/quiz/engine'
import { matchesHintAttempt } from '../../features/learn/engine'
import { loadLessonContent } from '../../features/learn/content'
import { readAdaptiveRecords, readLearning, readPublishedCache, replaceLearning, workspaceDatabase, type AttemptHint } from '../database'
import { dayMs } from '../../features/adaptive/engine/revision'
import { useSettings } from '../../stores/settings'
import { workspaceScope } from '../database/workspace'
import { themes, motionPreferences } from '../../stores/preferences'

const backup = z.object({
  version: z.literal(1), exportedAt: z.string().datetime(),
  preferences: z.object({ theme: z.enum(themes), motion: z.enum(motionPreferences), volume: z.number().min(0).max(1), sound: z.boolean() }),
  sessions: z.array(sessionSchema),
  bookmarks: z.array(z.object({ questionId: z.string().min(1), savedAt: z.number().int().nonnegative() })),
  lessons: z.array(z.object({
    lessonId: z.string().min(1), objectiveIds: z.array(z.string()), viewedAt: z.number().int().nonnegative(),
    completedAt: z.number().int().nonnegative().nullable(),
  })).optional(),
  attemptHints: z.array(z.object({
    sessionId: z.string(), questionId: z.string(), at: z.number().int().nonnegative(),
    selected: z.array(z.string()).min(1), used: z.boolean().optional(), version: z.number().int().positive().optional(),
  })).optional(),
  postponements: z.array(z.object({
    questionId: z.string().min(1), sessionId: z.string().min(1), attemptAt: z.number().int().nonnegative(),
    until: z.number().int().positive().max(8_640_000_000_000_000),
  })).optional(),
  publications: z.array(z.object({
    id: z.string().regex(/^[a-z0-9-]{1,128}$/), version: z.number().int().positive(),
    document: z.unknown(),
  })).optional(),
})

function attemptLookup(sessions: Awaited<ReturnType<typeof readLearning>>['sessions']) {
  const attempts = new Map(sessions.map(session => [session.id, new Map(session.attempts.map(attempt => [attempt.questionId, attempt]))]))
  return (hint: AttemptHint) => matchesHintAttempt(hint, attempts.get(hint.sessionId)?.get(hint.questionId))
}

export async function exportLearning() {
  const database = workspaceDatabase()
  const preferences = useSettings.getState().preferences
  const data = await readLearning(database)
  const { hints, postponements } = await readAdaptiveRecords(database)
  const attemptHints = hints.filter(attemptLookup(data.sessions))
  const used = new Set(data.sessions.flatMap(session => session.quiz ? [`${session.quiz.id}/${session.quiz.version}`] : []))
  const publications = used.size ? (await readPublishedCache(database)).documents
    .filter(row => row.kind === 'quiz' && used.has(`${row.id}/${row.version}`))
    .map(({ id, version, document }) => ({ id, version, document })) : []
  return JSON.stringify({
    version: 1, exportedAt: new Date().toISOString(), preferences, ...data, attemptHints, postponements: validPostponements(data.sessions, postponements),
    ...(publications.length ? { publications } : {}),
  }, null, 2)
}
export async function validateBackup(text: string) {
  const data = backup.parse(JSON.parse(text))
  const questions = new Map((await loadBank()).map(q => [q.id, q]))
  const { quizDataSchema } = await import('../../features/studio/engine/quiz')
  const envelope = z.object({
    kind: z.literal('quiz'), id: z.string(), title: z.string().min(1).max(240),
    provenance: z.object({ source: z.literal('manual') }), data: quizDataSchema,
  })
  const retained = new Map((await readPublishedCache()).documents.filter(row => row.kind === 'quiz').map(row => [row.key, row]))
  const publicationRows = (data.publications ?? []).map(row => {
    const document = envelope.parse(row.document)
    const key = `quiz/${row.id}/${row.version}`
    if (document.id !== row.id) throw new Error('Invalid published quiz snapshot.')
    return { key, kind: document.kind, id: row.id, version: row.version, document, publishedAt: null, current: false }
  })
  if (new Set(publicationRows.map(row => row.key)).size !== publicationRows.length) throw new Error('Duplicate published snapshots.')
  const quizBanks = new Map([...publicationRows, ...retained.values()].map(row =>
    [row.key, envelope.parse(row.document)]))
  const archivedLessonIds = new Set(languages.flatMap(language => lessonsFor(language.id).map(lesson => lesson.id)))
  if (new Set(data.sessions.map(s => s.id)).size !== data.sessions.length ||
      new Set(data.bookmarks.map(b => b.questionId)).size !== data.bookmarks.length ||
      data.bookmarks.some(b => !questions.has(b.questionId) &&
        !archivedLessonIds.has(b.questionId.replace(/^lesson:/, '')))) throw new Error('Duplicate or unavailable records.')
  for (const s of data.sessions) {
    if (s.quiz) {
      const quiz = quizBanks.get(`quiz/${s.quiz.id}/${s.quiz.version}`)
      if (!quiz || quiz.title !== s.quiz.title || quiz.data.language !== s.language || quiz.data.topic !== s.topic) {
        throw new Error('The original published quiz snapshot is missing.')
      }
      const quizBank = quiz.data.questions
      const quizQuestions = new Map(quizBank.map(question => [question.id, question]))
      if (quizBank.length !== s.questionIds.length ||
        quizBank.some((question, index) => question.id !== s.questionIds[index] || question.version !== s.questionVersions?.[index]) ||
        s.attempts.some(a => !quizQuestions.has(a.questionId) || grade(quizQuestions.get(a.questionId)!, a.selected) !== a.correct)) {
        throw new Error('Invalid published quiz attempt.')
      }
      continue
    }
    const bank = [...questions.values()].filter(q => q.language === s.language && (s.kind === 'adaptive' || q.topic === s.topic))
    const assessment = courseFinalAssessment(s.language)
    const knownSet = coursePracticeSets(s.language, s.topic, bank, lessonsFor(s.language)).some(set => sameQuestions(set.ids, s.questionIds)) ||
      Boolean(assessment && sameQuestions(assessment.ids, s.questionIds))
    if (s.questionIds.some(id => !bank.some(q => q.id === id)) ||
        (s.kind === 'lesson' && !knownSet) ||
        s.attempts.some(a => grade(questions.get(a.questionId)!, a.selected) !== a.correct)) throw new Error('Invalid question or score.')
    for (const [id, picks] of Object.entries(s.assessment?.picks ?? {})) grade(questions.get(id)!, picks)
  }
  if (data.lessons?.length) {
    // A registered course may have no bundled lesson bodies (for example a
    // Studio-authored course). Its records still validate against the schema,
    // and the other courses keep their full objective checks.
    const banks = await Promise.all(languages.map(course => loadLessonContent(course.id).catch(() => ({}))))
    const lessons: Record<string, { objectives: { id: string }[] }> = Object.assign({}, ...banks)
    if (new Set(data.lessons.map(record => record.lessonId)).size !== data.lessons.length || data.lessons.some(record => {
      if (!Object.hasOwn(lessons, record.lessonId)) return true
      const objectives = lessons[record.lessonId].objectives
      return new Set(record.objectiveIds).size !== record.objectiveIds.length ||
        record.objectiveIds.some(id => !objectives.some(objective => objective.id === id)) ||
        (record.completedAt !== null) !== (record.objectiveIds.length === objectives.length) ||
        (record.completedAt !== null && record.completedAt > record.viewedAt)
    })) throw new Error('Invalid lesson progress.')
  }
  if (data.attemptHints?.length) {
    const keys = data.attemptHints.map(hint => JSON.stringify([hint.sessionId, hint.questionId]))
    if (new Set(keys).size !== keys.length || !data.attemptHints.every(attemptLookup(data.sessions)) ||
      data.attemptHints.some(hint => hint.version !== undefined && hint.version > (questions.get(hint.questionId)?.version ?? 0))) throw new Error('Invalid attempt hints.')
  }
  if (data.postponements && validPostponements(data.sessions, data.postponements).length !== data.postponements.length) throw new Error('Invalid revision postponements.')
  return { ...data, publicationRows }
}

function validPostponements(sessions: Awaited<ReturnType<typeof readLearning>>['sessions'], notes: NonNullable<z.infer<typeof backup>['postponements']>) {
  const byId = new Map(sessions.map(session => [session.id, session]))
  const seen = new Set<string>()
  return notes.filter(note => {
    if (seen.has(note.questionId) || note.until % dayMs !== 0 || note.until <= note.attemptAt ||
      !byId.get(note.sessionId)?.attempts.some(attempt => attempt.questionId === note.questionId && attempt.at === note.attemptAt)) return false
    seen.add(note.questionId)
    return true
  })
}
export async function restoreLearning(data: Awaited<ReturnType<typeof validateBackup>>) {
  await replaceLearning(data)
  if (!workspaceScope()) useSettings.getState().update(data.preferences)
}

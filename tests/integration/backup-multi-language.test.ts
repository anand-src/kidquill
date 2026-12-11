import 'fake-indexeddb/auto'
import { afterEach, expect, it } from 'vitest'
import { exportLearning, restoreLearning, validateBackup } from '../../src/services/backup'
import { nextQuestion, readLearning, recordLessonVisit, replaceLearning, saveAnswer, setLessonObjective, startSession, toggleBookmark } from '../../src/services/database'
import { pythonQuestions } from '../../src/data/questions/python'
import { pythonLessons } from '../../src/features/learn/content/python'
import { pythonLessonSets } from '../../src/data/python-sets'
import { coreQuestions } from '../../src/data/questions/c'

const cLessonQuestions = coreQuestions.filter(question => question.topic === 'fundamentals')
const cLessonIds = cLessonQuestions.map(question => question.id)
const pythonLessonId = 'python-introduction'
const pythonSet = pythonLessonSets[pythonLessonId]
const pythonById = new Map(pythonQuestions.map(question => [question.id, question]))

afterEach(async () => { await replaceLearning({ sessions: [], bookmarks: [] }) })

it('round-trips C and Python sessions, bookmarks and lesson completion without mixing course progress', async () => {
  const cSession = await startSession('c', 'fundamentals', cLessonIds)
  await saveAnswer(cSession.id, cLessonQuestions[0], cLessonQuestions[0].correctOptionIds)
  const pythonSession = await startSession('python', 'py-getting-started', pythonSet)
  const first = pythonById.get(pythonSet[0])!
  await saveAnswer(pythonSession.id, first, first.correctOptionIds)
  await toggleBookmark(cLessonQuestions[0].id)
  await toggleBookmark(first.id)
  const archivedBookmark = `lesson:${pythonLessonId}`
  await toggleBookmark(archivedBookmark)
  await recordLessonVisit(pythonLessonId)
  const objectives = pythonLessons[pythonLessonId].objectives
  for (const objective of objectives) await setLessonObjective(pythonLessonId, objective.id, true, objectives.length)

  const text = await exportLearning()
  await replaceLearning({ sessions: [], bookmarks: [] })
  await restoreLearning(await validateBackup(text))
  const restored = await readLearning()

  expect(restored.sessions.map(session => session.language).sort()).toEqual(['c', 'python'])
  expect(restored.sessions.find(session => session.language === 'c')?.attempts).toHaveLength(1)
  expect(restored.sessions.find(session => session.language === 'python')?.attempts).toHaveLength(1)
  expect(restored.bookmarks.map(bookmark => bookmark.questionId).sort()).toEqual([cLessonQuestions[0].id, first.id, archivedBookmark].sort())
  expect(restored.lessons.find(lesson => lesson.lessonId === pythonLessonId)?.completedAt).not.toBeNull()
  // Restoring the same backup again must not duplicate or reorder records.
  await restoreLearning(await validateBackup(text))
  const repeated = await readLearning()
  expect(repeated.sessions).toHaveLength(restored.sessions.length)
  expect(repeated.bookmarks).toHaveLength(restored.bookmarks.length)
  expect(repeated.lessons).toHaveLength(restored.lessons.length)
})

it('restores an unfinished multi-language quiz at its saved position', async () => {
  const session = await startSession('python', 'py-getting-started', pythonSet)
  const first = pythonById.get(pythonSet[0])!
  await saveAnswer(session.id, first, first.correctOptionIds)
  await nextQuestion(session.id, first.id)
  const text = await exportLearning()
  await replaceLearning({ sessions: [], bookmarks: [] })
  await restoreLearning(await validateBackup(text))
  const [restored] = (await readLearning()).sessions
  expect(restored).toMatchObject({ language: 'python', status: 'active', index: 1 })
  expect(restored.questionIds).toEqual(pythonSet)
  expect(restored.attempts).toHaveLength(1)
})

it('keeps accepting a legacy C-only backup that has no optional collections', async () => {
  const session = await startSession('c', 'fundamentals', cLessonIds)
  await saveAnswer(session.id, cLessonQuestions[0], cLessonQuestions[0].correctOptionIds)
  const legacy = JSON.parse(await exportLearning())
  for (const key of ['lessons', 'attemptHints', 'postponements', 'publications']) delete legacy[key]
  await replaceLearning({ sessions: [], bookmarks: [] })
  await restoreLearning(await validateBackup(JSON.stringify(legacy)))
  expect((await readLearning()).sessions[0].language).toBe('c')
})

it('rejects malformed and manipulated backups', async () => {
  await expect(validateBackup('{')).rejects.toThrow()
  const session = await startSession('python', 'py-getting-started', pythonSet)
  const first = pythonById.get(pythonSet[0])!
  await saveAnswer(session.id, first, first.correctOptionIds)
  const tampered = JSON.parse(await exportLearning())
  tampered.sessions[0].attempts[0].selected = [first.options.find(option => !first.correctOptionIds.includes(option.id))!.id]
  await expect(validateBackup(JSON.stringify(tampered))).rejects.toThrow('Invalid question or score.')
  const unknown = JSON.parse(await exportLearning())
  unknown.sessions[0].questionIds[0] = 'py-does-not-exist'
  unknown.sessions[0].attempts[0].questionId = 'py-does-not-exist'
  await expect(validateBackup(JSON.stringify(unknown))).rejects.toThrow('Invalid question or score.')
})

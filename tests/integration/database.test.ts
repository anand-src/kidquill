import 'fake-indexeddb/auto'
import { afterEach, expect, it } from 'vitest'
import { coreQuestions as questions, questions as expandedBank } from '../../src/data/questions/c'
import { practiceSets } from '../../src/data/practice'
import { db, LearningDatabase, nextQuestion, readLearning, recordLessonVisit, replaceLearning, saveAnswer, setLessonObjective, startSession, toggleBookmark } from '../../src/services/database'
import { exportLearning, restoreLearning, validateBackup } from '../../src/services/backup'
import { buildStudyProfile } from '../../src/features/learn/engine'

const lesson = questions.filter(q => q.topic === 'fundamentals')
const ids = lesson.map(q => q.id)
afterEach(async () => { await replaceLearning({ sessions: [], bookmarks: [] }) })

it('reopens an answered session after close and prevents concurrent duplicate answers and advances', async () => {
  const [first, second] = await Promise.all([startSession('c', 'fundamentals', ids), startSession('c', 'fundamentals', ids)])
  expect(first.id).toBe(second.id)
  await Promise.all([saveAnswer(first.id, lesson[0], lesson[0].correctOptionIds), saveAnswer(first.id, lesson[0], ['a'])])
  db.close({ disableAutoOpen: false })
  expect((await readLearning()).sessions[0].attempts).toHaveLength(1)
  await Promise.all([nextQuestion(first.id, ids[0]), nextQuestion(first.id, ids[0])])
  expect((await readLearning()).sessions[0].index).toBe(1)
})
it('validates restored scores and restores sessions and bookmarks atomically', async () => {
  const session = await startSession('c', 'fundamentals', ids)
  await saveAnswer(session.id, lesson[0], lesson[0].correctOptionIds)
  await toggleBookmark(ids[0])
  const text = await exportLearning()
  const bad = JSON.parse(text)
  bad.sessions[0].attempts[0].correct = false
  await expect(validateBackup(JSON.stringify(bad))).rejects.toThrow('Invalid question or score.')
  expect((await readLearning()).bookmarks).toHaveLength(1)
  await replaceLearning({ sessions: [], bookmarks: [] })
  await restoreLearning(await validateBackup(text))
  const restored = await readLearning()
  expect(restored.sessions[0].attempts[0].correct).toBe(true)
  expect(restored.bookmarks[0].questionId).toBe(ids[0])
})

it('restores legacy and expanded sets together without changing their question order', async () => {
  const sets = practiceSets(expandedBank.filter(q => q.topic === 'fundamentals'))
  const before = await startSession('c', 'fundamentals', ids)
  const after = await startSession('c', 'fundamentals', sets[1].ids)
  const data = await validateBackup(await exportLearning())
  expect(data.sessions.find(session => session.id === before.id)?.questionIds).toEqual(ids)
  expect(data.sessions.find(session => session.id === after.id)?.questionIds).toEqual(sets[1].ids)
  expect((await startSession('c', 'fundamentals', sets[1].ids)).id).toBe(after.id)
  data.sessions.find(session => session.id === after.id)!.questionIds.pop()
  await expect(validateBackup(JSON.stringify(data))).rejects.toThrow('Invalid question or score.')
})

it('keeps reading evidence scoped and restores objectives and hint observations from a v1 backup', async () => {
  const account = new LearningDatabase('lesson-scope-test')
  try {
    await recordLessonVisit('program-structure')
    await Promise.all([
      setLessonObjective('program-structure', 'entry', true, 2),
      setLessonObjective('program-structure', 'statements', true, 2),
    ])
    expect((await readLearning(account)).lessons).toHaveLength(0)
    const session = await startSession('c', 'fundamentals', ids)
    await saveAnswer(session.id, lesson[0], ['a'], true)
    await saveAnswer(session.id, lesson[0], lesson[0].correctOptionIds, false)
    const text = await exportLearning()
    await replaceLearning({ sessions: [], bookmarks: [] })
    await restoreLearning(await validateBackup(text))
    const result = await readLearning()
    const profile = buildStudyProfile(result.sessions, expandedBank, result.lessons, await db.attemptHints.toArray())
    expect(profile.lessons[0]).toMatchObject({ objectiveIds: ['entry', 'statements'], completedAt: expect.any(Number) })
    expect(profile.attempts).toHaveLength(1)
    expect(profile.attempts[0]).toMatchObject({ correct: false, hintUsed: true, misconceptions: expect.arrayContaining(['fundamentals']) })
    expect(profile.topics[0]).toMatchObject({ accuracy: 0, lastPracticeAt: expect.any(Number) })
    const [saved] = result.sessions
    const replacement = {
      ...saved,
      attempts: [{ ...saved.attempts[0], selected: lesson[0].correctOptionIds, correct: true }],
    }
    await db.sessions.put(replacement)
    expect(buildStudyProfile([replacement], expandedBank, [], await db.attemptHints.toArray()).attempts[0].hintUsed).toBeNull()
    expect((await validateBackup(await exportLearning())).attemptHints).toEqual([])
    await setLessonObjective('program-structure', 'entry', false, 2)
    expect((await readLearning()).lessons[0].completedAt).toBeNull()
  } finally { await account.delete() }
})

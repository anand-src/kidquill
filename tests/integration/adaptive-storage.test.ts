import 'fake-indexeddb/auto'
import { afterEach, expect, it } from 'vitest'
import { db, LearningDatabase, nextQuestion, postponeRevision, readAdaptiveRecords, readLearning, recordHintOpened, replaceLearning, saveAnswer, startAdaptiveSession, startSession } from '../../src/services/database'
import { workspaceScope, setWorkspaceScope } from '../../src/services/database/workspace'
import { exportLearning, restoreLearning, validateBackup } from '../../src/services/backup'
import { coreQuestions } from '../../src/data/questions/c'
import { supplementalQuestions } from '../../src/data/questions/supplemental'
import { dayMs, utcDay } from '../../src/features/adaptive/engine/revision'
import { stageGuestLearning } from '../../src/services/cloud/replica'

afterEach(async () => {
  setWorkspaceScope(null)
  await replaceLearning({ sessions: [], bookmarks: [] })
})

it('persists a mixed session and a single revision postponement through reload, backup and restore', async () => {
  const question = coreQuestions[0]
  const ids = [question.id, supplementalQuestions[0].id]
  const session = await startAdaptiveSession(ids, 'mixed')
  await Promise.all([saveAnswer(session.id, question, question.correctOptionIds, false), saveAnswer(session.id, question, ['a'], true)])
  const saved = await nextQuestion(session.id, question.id)
  const at = saved.attempts[0].at
  const until = (utcDay(at) + 2) * dayMs
  const note = { questionId: question.id, sessionId: session.id, attemptAt: at, until }
  await Promise.all([postponeRevision(note), postponeRevision({ ...note, until: until + dayMs })])
  db.close({ disableAutoOpen: false })
  expect((await readLearning()).sessions[0]).toMatchObject({ mode: 'mixed', questionIds: ids, index: 1 })
  const text = await exportLearning()
  await replaceLearning({ sessions: [], bookmarks: [] })
  await restoreLearning(await validateBackup(text))
  expect(await readAdaptiveRecords()).toMatchObject({ hints: [{ version: 1, used: false }], postponements: [{ until: until + dayMs }] })
  const invalid = JSON.parse(text)
  invalid.postponements[0].attemptAt++
  await expect(validateBackup(JSON.stringify(invalid))).rejects.toThrow('Invalid revision postponements')
})

it('keeps local-only activity isolated and out of the hosted transfer and outbox', async () => {
  const account = new LearningDatabase('phase4-isolation-test')
  try {
    const legacy = coreQuestions.filter(q => q.topic === 'fundamentals')
    await startSession('c', 'fundamentals', legacy.map(q => q.id))
    await startAdaptiveSession([legacy[0].id], 'diagnostic')
    await startSession('c', 'structures', [supplementalQuestions[0].id], 'review', account)
    expect(await account.pending.count()).toBe(0)
    expect(await stageGuestLearning(account)).toBe(1)
    expect((await readLearning(account)).sessions.map(item => item.topic).sort()).toEqual(['fundamentals', 'structures'])
    expect((await readLearning()).sessions.map(item => item.topic).sort()).toEqual(['adaptive', 'fundamentals'])
    expect(workspaceScope()).toBeNull()
  } finally { await account.delete() }
})

it('remembers an opened hint across a reload without inventing answers or exporting unfinished observations', async () => {
  const question = coreQuestions[0]
  const session = await startAdaptiveSession([question.id], 'diagnostic')
  await recordHintOpened(session.id, question.id)
  expect((await validateBackup(await exportLearning())).attemptHints).toEqual([])
  db.close({ disableAutoOpen: false })
  await saveAnswer(session.id, question, question.correctOptionIds, false)
  expect((await readAdaptiveRecords()).hints).toMatchObject([{ questionId: question.id, used: true, version: 1 }])
  expect(await db.openHints.count()).toBe(0)
})

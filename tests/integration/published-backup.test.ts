import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { questions } from '../../src/data/questions/c'
import { exportLearning, restoreLearning, validateBackup } from '../../src/services/backup'
import { db, nextQuestion, readPublishedCache, saveAnswer, startQuizSession, writePublishedCache } from '../../src/services/database'

it('restores a guest attempt against its original archived quiz version on a new workspace', async () => {
  const question = questions[0]
  const data = { language: question.language, topic: question.topic, description: 'A retained quiz.',
    timeLimitMinutes: null, difficulty: question.difficulty, questions: [question] }
  const document = { kind: 'quiz', id: 'retained-quiz', title: 'Retained quiz', provenance: { source: 'manual' }, data }
  const snapshot = { key: 'quiz/retained-quiz/1', kind: 'quiz', id: document.id, version: 1, publishedAt: null, document }
  await writePublishedCache([snapshot])
  const session = await startQuizSession({ ...data, id: document.id, title: document.title, version: 1 })
  await saveAnswer(session.id, question, question.correctOptionIds)
  await nextQuestion(session.id, question.id)
  await writePublishedCache([])
  expect((await readPublishedCache()).documents).toEqual([expect.objectContaining({ key: snapshot.key, current: false })])
  const backup = await exportLearning()
  // Simulate restoring onto an empty guest profile.
  await db.delete()
  await db.open()
  await restoreLearning(await validateBackup(backup))
  expect(await db.sessions.get(session.id)).toMatchObject({ status: 'complete', attempts: [{ correct: true }] })
  expect(await db.publishedContent.get(snapshot.key)).toMatchObject({ current: false, version: 1, document })
  const changed = JSON.parse(backup)
  changed.sessions[0].attempts[0].correct = false
  await expect(validateBackup(JSON.stringify(changed))).rejects.toThrow('Invalid published quiz attempt')
  db.close()
})

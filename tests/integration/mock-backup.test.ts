import 'fake-indexeddb/auto'
import { expect, it } from 'vitest'
import { coreQuestions } from '../../src/data/questions/c'
import { exportLearning, validateBackup } from '../../src/services/backup'
import { db, readLearning, startMockTest, updateMockTest } from '../../src/services/database'

it('round-trips a personal mock with skipped questions and rejects altered selections or grades', async () => {
  const [first, second] = coreQuestions
  const run = await startMockTest('c', [first.id, second.id], 10)
  await updateMockTest(run.id, { index: 1 })
  await updateMockTest(run.id, { question: second, optionId: second.correctOptionIds[0] })
  await updateMockTest(run.id, { flag: second.id })
  const [resumed] = (await readLearning()).sessions
  expect(resumed).toMatchObject({ index: 1, attempts: [], assessment: { picks: { [second.id]: second.correctOptionIds }, flagged: [second.id] } })
  const draft = JSON.parse(await exportLearning())
  draft.sessions[0].assessment.picks[second.id] = ['invalid-option']
  await expect(validateBackup(JSON.stringify(draft))).rejects.toThrow()
  await updateMockTest(run.id, { submit: [first, second] })
  await updateMockTest(run.id, { question: second, optionId: second.correctOptionIds[0] })
  const backup = await exportLearning()
  expect((await validateBackup(backup)).sessions[0]).toMatchObject({
    status: 'complete', attempts: [{ questionId: second.id, correct: true }],
  })
  const tampered = JSON.parse(backup)
  tampered.sessions[0].attempts[0].correct = false
  await expect(validateBackup(JSON.stringify(tampered))).rejects.toThrow('Invalid question or score')
  db.close()
})

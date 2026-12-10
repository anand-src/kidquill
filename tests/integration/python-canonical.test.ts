import { afterAll, beforeAll, expect, it } from 'vitest'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'
import { pythonQuestions } from '../../src/data/questions/python'
import { pythonLessons } from '../../src/features/learn/content/python'
import { pythonFinalAssessment, pythonLessonSets, pythonRevisionSets } from '../../src/data/python-sets'

const owner = '00000000-0000-4000-8000-000000000061'
let database: Awaited<ReturnType<typeof openIsolatedPostgres>>
beforeAll(async () => {
  database = await openIsolatedPostgres()
  await database.query('insert into auth.users values ($1)', [owner])
}, 30_000)
afterAll(async () => { await database?.close() })

function write(kind: string, id: string, content: unknown) {
  return database.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [owner])
    await tx.exec('set local role authenticated')
    return tx.query<{ result: { content: { attempts: { correct: boolean }[]; language?: string } } }>(
      'select public.kidquill_write_evidence($1,$2,$3,$4) as result', [owner, kind, id, JSON.stringify(content)])
  })
}

const lessonId = 'python-introduction'
const topic = 'py-getting-started'
const ids = pythonLessonSets[lessonId]
const byId = new Map(pythonQuestions.map(question => [question.id, question]))
const session = {
  id: 'python-canonical-fixture', language: 'python', topic, kind: 'lesson',
  questionIds: ids, questionVersions: ids.map(() => 1), index: 0,
  startedAt: 1000, updatedAt: 2000, status: 'active',
  attempts: [{ questionId: ids[0], selected: byId.get(ids[0])!.correctOptionIds, at: 2000, day: '2026-12-10' }],
}

it('grades a canonical Python lesson set with the server-side key and rejects manipulated sessions', async () => {
  const accepted = (await write('session', session.id, session)).rows[0].result
  expect(accepted.content.attempts[0].correct).toBe(true)
  // The client's correctness flag is never authoritative: a wrong selection is graded false.
  const wrong = (await write('session', 'python-canonical-wrong', {
    ...session, id: 'python-canonical-wrong',
    attempts: [{ ...session.attempts[0], selected: [byId.get(ids[0])!.options.find(option => !byId.get(ids[0])!.correctOptionIds.includes(option.id))!.id], correct: true }],
  })).rows[0].result
  expect(wrong.content.attempts[0].correct).toBe(false)
  await expect(write('session', 'python-canonical-language', { ...session, id: 'python-canonical-language', language: 'c' }))
    .rejects.toThrow(/Use the existing practice protocol|Invalid session progress/)
  await expect(write('session', 'python-canonical-mixed', { ...session, id: 'python-canonical-mixed', questionIds: [ids[0], 'c-fundamentals-sum'], questionVersions: [1, 1] }))
    .rejects.toThrow(/Invalid session progress|Unknown question version/)
  await expect(write('session', 'python-canonical-array', { ...session, id: 'python-canonical-array', questionIds: [ids[1], ...ids.slice(1)] }))
    .rejects.toThrow(/Invalid session progress/)
})

it('accepts Python revision sets and the final assessment through the adaptive protocol', async () => {
  const runs = [
    ['python-revision-set', 'revision', pythonRevisionSets['revision-getting-started']],
    ['python-final-assessment', 'mixed', pythonFinalAssessment],
  ] as const
  for (const [id, mode, ids] of runs) {
    const result = await write('session', id, {
      id, language: 'python', topic: 'adaptive', kind: 'adaptive', mode,
      questionIds: ids, questionVersions: ids.map(() => 1), index: 0,
      startedAt: 1000, updatedAt: 2000, status: 'active', attempts: [],
    })
    expect(result.rows[0].result.content.language).toBe('python')
  }
})

it('accepts Python reading visits and objectives and rejects unknown ones', async () => {
  const objective = pythonLessons[lessonId].objectives[0]
  const visit = (await write('visit', lessonId, { lessonId, at: 100 })).rows[0].result
  expect(visit.content).toMatchObject({ lessonId })
  const saved = (await write('objective', `${lessonId}/${objective.id}`, { lessonId, objectiveId: objective.id, checked: true, at: 200 })).rows[0].result
  expect(saved.content).toMatchObject({ lessonId, objectiveId: objective.id, checked: true })
  await expect(write('objective', `${lessonId}/not-an-objective`, { lessonId, objectiveId: 'not-an-objective', checked: true, at: 300 }))
    .rejects.toThrow('Unknown lesson or objective')
})

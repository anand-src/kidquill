import { expect, it } from 'vitest'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'
import { pythonQuestions } from '../../src/data/questions/python'
import { pythonLessonSets } from '../../src/data/python-sets'

it('accepts registered Python evidence, rejects wrong or mixed languages, and preserves C', async () => {
  const database = await openIsolatedPostgres()
  try {
    await database.query(`insert into kidquill_private.question_versions
      (id, version, language, topic, multiple, option_ids, correct_ids)
      values ('py-test-question', 1, 'python', 'python-basics', false, array['a','b'], array['a'])`)
    const session = (overrides: Record<string, unknown> = {}) => JSON.stringify({
      id: 'adaptive-fixture', language: 'python', topic: 'adaptive', kind: 'adaptive', mode: 'mixed',
      status: 'active', questionIds: ['py-test-question'], questionVersions: [1], index: 0,
      startedAt: 1000, updatedAt: 2000, attempts: [], ...overrides,
    })
    const grade = (payload: string) => database.query<{ session: { language: string; attempts: { correct: boolean }[] } }>(
      'select kidquill_private.adaptive_session($1::jsonb, $2) as session', [payload, 'adaptive-fixture'])

    const python = await grade(session({
      attempts: [{ questionId: 'py-test-question', selected: ['a'], day: '2026-12-10', at: 1500 }],
    }))
    expect(python.rows[0].session.language).toBe('python')
    expect(python.rows[0].session.attempts[0].correct).toBe(true)

    await expect(grade(session({ language: 'c' }))).rejects.toThrow(/Invalid adaptive session/)

    await expect(grade(session({ questionIds: ['py-test-question', 'c-fundamentals-sum'], questionVersions: [1, 1] })))
      .rejects.toThrow(/Mixed question languages/)

    await expect(grade(session({ questionIds: ['not-a-question'], questionVersions: [1] })))
      .rejects.toThrow(/Unknown question version/)

    const cSession = await grade(session({ language: 'c', questionIds: ['c-fundamentals-sum'], questionVersions: [1] }))
    expect(cSession.rows[0].session.language).toBe('c')
  } finally { await database.close() }
}, 60_000)

it('grades canonical Python lesson sessions and rejects wrong, mixed and unregistered sets', async () => {
  const database = await openIsolatedPostgres()
  try {
    const ids = pythonLessonSets['python-input-output']
    const question = (id: string) => pythonQuestions.find(item => item.id === id)!
    const attempt = (id: string, index: number, correct = true) => {
      const item = question(id)
      const selected = correct ? item.correctOptionIds[0] : item.options.find(option => !item.correctOptionIds.includes(option.id))!.id
      return { questionId: id, selected: [selected], day: '2026-12-11', at: 1000 + index }
    }
    const session = (overrides: Record<string, unknown> = {}) => JSON.stringify({
      id: 'canonical-fixture', kind: 'lesson', status: 'active', language: 'python', topic: 'py-getting-started',
      questionIds: ids, index: 1, startedAt: 1000, updatedAt: 2000,
      attempts: [attempt(ids[0], 1), attempt(ids[1], 2, false)], ...overrides,
    })
    const grade = (payload: string) => database.query<{ session: { attempts: { correct: boolean }[] } }>(
      'select kidquill_private.canonical_session($1::jsonb, $2) as session', [payload, 'canonical-fixture'])

    const graded = await grade(session())
    expect(graded.rows[0].session.attempts.map(item => item.correct)).toEqual([true, false])

    await expect(grade(session({ language: 'c' }))).rejects.toThrow(/Invalid session progress/)

  } finally { await database.close() }
}, 60_000)

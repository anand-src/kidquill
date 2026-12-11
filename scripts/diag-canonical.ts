import { openIsolatedPostgres } from './isolated-postgres'
import { pythonQuestions } from '../src/data/questions/python'
import { pythonLessonSets } from '../src/data/python-sets'

const database = await openIsolatedPostgres()
try {
  const ids = pythonLessonSets['python-input-output']
  const question = (id: string) => pythonQuestions.find(item => item.id === id)!
  const attempt = (id: string, index: number, correct = true) => {
    const item = question(id)
    const selected = correct ? item.correctOptionIds[0] : item.options.find(option => !item.correctOptionIds.includes(option.id))!.id
    return { questionId: id, selected: [selected], day: '2026-12-11', at: 1000 + index }
  }
  const payload = {
    id: 'canonical-fixture', kind: 'lesson', status: 'active', language: 'python', topic: 'py-getting-started',
    questionIds: ids, index: 1, startedAt: 1000, updatedAt: 2000,
    attempts: [attempt(ids[0], 1), attempt(ids[1], 2, false)],
  }
  console.log(JSON.stringify(payload).slice(0, 400))
  for (const variant of [
    payload,
    { ...payload, attempts: [], index: 0 },
    { ...payload, attempts: [attempt(ids[0], 1)], index: 0 },
  ]) {
    try {
      const result = await database.query('select kidquill_private.canonical_session($1::jsonb, $2) as session', [JSON.stringify(variant), 'canonical-fixture'])
      console.log('OK', JSON.stringify(result.rows[0]).slice(0, 200))
    } catch (error) { console.log('ERR', (error as Error).message) }
  }
} finally { await database.close() }

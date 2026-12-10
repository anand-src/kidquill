import { expect, it } from 'vitest'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'
import { pythonQuestions } from '../../src/data/questions/python'
import { pythonLessons } from '../../src/features/learn/content/python'
import { pythonLessonSets } from '../../src/data/python-sets'

it('matches the generated server-side Python seed to the TypeScript content exactly', async () => {
  const database = await openIsolatedPostgres()
  try {
    const keys = await database.query<{ id: string; language: string; topic: string; multiple: boolean; option_ids: string[]; correct_ids: string[] }>(
      "select id, language, topic, multiple, option_ids, correct_ids from kidquill_private.question_keys where language = 'python'")
    expect(keys.rows).toHaveLength(100)
    for (const question of pythonQuestions) {
      const row = keys.rows.find(item => item.id === question.id)
      expect(row, question.id).toMatchObject({
        language: 'python', topic: question.topic, multiple: question.type === 'multiple',
        option_ids: question.options.map(option => option.id), correct_ids: question.correctOptionIds,
      })
    }
    const versions = await database.query<{ id: string; version: number }>("select id, version from kidquill_private.question_versions where language = 'python'")
    expect(new Set(versions.rows.map(row => `${row.id}/${row.version}`))).toEqual(new Set(pythonQuestions.map(question => `${question.id}/${question.version}`)))
    const objectives = await database.query<{ lesson_id: string; ids: string[] }>('select lesson_id, ids from kidquill_private.reading_objectives')
    for (const [id, lesson] of Object.entries(pythonLessons)) {
      expect(objectives.rows.find(row => row.lesson_id === id)?.ids, id).toEqual(lesson.objectives.map(objective => objective.id))
    }
    const sets = await database.query<{ topic: string; question_ids: string[] }>("select topic, question_ids from kidquill_private.lesson_sets where language = 'python'")
    expect(sets.rows).toHaveLength(Object.keys(pythonLessonSets).length)
    for (const [lesson, ids] of Object.entries(pythonLessonSets)) {
      expect(sets.rows.some(row => JSON.stringify(row.question_ids) === JSON.stringify(ids)), lesson).toBe(true)
    }
  } finally { await database.close() }
}, 60_000)

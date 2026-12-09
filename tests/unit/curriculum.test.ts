import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { cLessons } from '../../src/data/lesson-index'
import { languages } from '../../src/data/curriculum'
import { practiceSets } from '../../src/data/practice'
import { questions } from '../../src/data/questions/c'
import { lessons } from '../../src/features/learn/content/c'
import { questionConcepts } from '../../src/features/learn/engine'

it('maps every published lesson to existing questions, objectives and references', () => {
  expect(cLessons).toHaveLength(14)
  expect(new Set(cLessons.map(lesson => lesson.id)).size).toBe(cLessons.length)
  const byId = new Map(questions.map(question => [question.id, question]))
  expect(byId.size).toBe(320)
  for (const entry of cLessons) {
    const lesson = lessons[entry.id]
    expect(entry.tags.length).toBeGreaterThan(0)
    expect(new Set(lesson.objectives.map(objective => objective.id)).size).toBe(lesson.objectives.length)
    expect(lesson.objectives.length).toBeGreaterThan(0)
    for (const section of [lesson.definition, lesson.explanation, lesson.syntax, lesson.example, lesson.output, lesson.takeaway]) {
      expect(section.trim().length).toBeGreaterThan(0)
    }
    expect(lesson.mistakes.length).toBeGreaterThan(0)
    expect(lesson.questions.length).toBeGreaterThan(0)
    for (const id of lesson.questions) expect(byId.get(id), `${entry.id}: ${id}`).toBeDefined()
    for (const [, path] of lesson.references) expect(path).toMatch(/^(?:c_|ref_)[a-z0-9_]+\.php$/)
  }
  expect(questions.every(question => questionConcepts(question).length > 0)).toBe(true)
})

it('keeps the ordered 61 local set sequences identical to the cloud grading snapshot', () => {
  const snapshot = readFileSync('supabase/migrations/20261205000200_kidquill_question_keys.sql', 'utf8')
    .split('insert into kidquill_private.lesson_sets')[1]
  const rows = [...snapshot.matchAll(/\('c', '([^']+)', array\[([^\]]+)\]\)/g)]
  expect(rows).toHaveLength(61)
  const expected = rows.map(([, topic, ids]) => ({ topic, ids: ids.split(',').map(id => id.trim().slice(1, -1)) }))
  const actual = languages[0].topics.flatMap(topic =>
    practiceSets(questions.filter(question => question.topic === topic.id)).map(set => ({ topic: topic.id, ids: set.ids })))
  expect(actual).toEqual(expected)
  expect(new Set(actual.flatMap(set => set.ids)).size).toBe(320)
})

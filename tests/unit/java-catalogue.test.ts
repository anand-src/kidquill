import { expect, it } from 'vitest'
import { javaCourse } from '../../src/data/java-course'
import raw from '../../src/data/java-data'

it('keeps the lightweight Java catalogue in bank order with accurate counts', async () => {
  const counts = new Map<string, number>()
  for (const question of await javaCourse.load()) counts.set(question.topic, (counts.get(question.topic) ?? 0) + 1)
  const units = raw as unknown[][]
  expect(javaCourse.topics.map(t => [t.title, t.description])).toEqual(units.map(unit => unit.slice(0, 2)))
  expect(javaCourse.topics.map(t => counts.get(t.id))).toEqual(javaCourse.topics.map(t => t.questionCount))
})

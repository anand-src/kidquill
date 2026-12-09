import { describe, expect, it } from 'vitest'
import { questions } from '../../src/data/questions/c'
import { legacyTopics } from '../../src/data/curriculum'
import { practiceSets } from '../../src/data/practice'
import { questionSchema } from '../../src/data/schema'
import { advance, grade, sessionSchema, shuffleOptions, submit } from '../../src/features/quiz/engine'
import { latestAttempts, summarize } from '../../src/features/progress/metrics'

const q = questions[0]
const initial = sessionSchema.parse({
  id: 'session', language: q.language, topic: q.topic, kind: 'lesson', index: 0,
  questionIds: [q.id], attempts: [], status: 'active', startedAt: 1, updatedAt: 1,
})
describe('question bank', () => {
  it('has all ten topics, all formats, valid answers, unique IDs and no identical prompt/code pairs', () => {
    expect(new Set(questions.map(q => q.id)).size).toBe(questions.length)
    expect(new Set(questions.map(q => `${q.question}/${q.code}`)).size).toBe(questions.length)
    expect(new Set(questions.map(q => q.type)).size).toBe(6)
    const normalized = questions.map(q => `${q.question} ${q.code ?? ''}`.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim())
    expect(new Set(normalized).size).toBe(320)
    expect(questions).toHaveLength(320)
    for (const topic of legacyTopics) {
      const bank = questions.filter(q => q.topic === topic.id)
      expect(bank).toHaveLength(topic.questionCount)
      const sets = practiceSets(bank)
      expect(sets.every(set => set.ids.length <= 7)).toBe(true)
      expect(sets.flatMap(set => set.ids).sort()).toEqual(bank.map(q => q.id).sort())
    }
    for (const q of questions) expect(questionSchema.safeParse(q).success).toBe(true)
  })
})
describe('quiz engine', () => {
  it('rejects unknown, empty and duplicate answer IDs', () => {
    for (const selection of [[], ['z'], ['a', 'a']]) expect(() => grade(q, selection)).toThrow('Invalid answer')
  })
  it('grades a multiple answer as an exact set', () => {
    const multiple = questions.find(q => q.type === 'multiple')!
    expect(grade(multiple, [...multiple.correctOptionIds].reverse())).toBe(true)
    expect(grade(multiple, multiple.correctOptionIds.slice(0, 1))).toBe(false)
    expect(grade(multiple, multiple.options.map(o => o.id))).toBe(false)
  })
  it('shuffles deterministically and preserves stable IDs', () => {
    expect(shuffleOptions(q, initial.id)).toEqual(shuffleOptions(q, initial.id))
    expect(shuffleOptions(q, initial.id).map(o => o.id).sort()).toEqual(q.options.map(o => o.id).sort())
  })
  it('locks answers, ignores repeated calls, and awards XP from committed records', () => {
    expect(advance(initial, q.id)).toBe(initial)
    const answered = submit(initial, q, q.correctOptionIds, 2)
    expect(submit(answered, q, ['a'], 3)).toBe(answered)
    const finished = advance(answered, q.id, 4)
    expect(finished.status).toBe('complete')
    expect(advance(finished, q.id)).toBe(finished)
    expect(summarize([finished])).toMatchObject({ correct: 1, attempted: 1, xp: 10, accuracy: 100, completed: 1 })
  })
  it('derives mastery and pending revision from the latest answer per question', () => {
    const correct = submit(initial, q, q.correctOptionIds, 2)
    const incorrect = submit({ ...initial, id: 'retry' }, q, ['a'], 3)
    expect([...latestAttempts([incorrect, correct]).values()]).toEqual(incorrect.attempts)
    expect(summarize([correct, incorrect]).attempted).toBe(2)
  })
})

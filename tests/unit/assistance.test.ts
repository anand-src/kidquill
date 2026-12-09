import { expect, it } from 'vitest'
import { questions } from '../../src/data/questions/c'
import { prepareAssistance, selectSimilarQuestion, validateAssistance } from '../../src/features/assistance/engine/assistance'
import { cards } from '../../src/features/assistance/engine/cards'

const question = questions.find(item => item.id === 'c-operators-div')!

it('produces authored cards for hints, mistakes, simplification and code without any provider', () => {
  for (const language of ['en', 'hi', 'hinglish'] as const) {
    for (const type of ['mistake', 'simplify'] as const) {
      const prepared = prepareAssistance({ id: `local-${type}`, type, language, question, selected: ['b'], style: 'simple' })
      expect(prepared.choices.length).toBeGreaterThan(0)
      for (const choice of prepared.choices) {
        expect(validateAssistance(JSON.stringify(choice), prepared)).toBeDefined()
        expect(choice.language).toBe(language)
        expect(choice.answerOptionIds).toEqual(question.correctOptionIds)
      }
    }
    for (const level of [1, 2, 3] as const) {
      const prepared = prepareAssistance({ id: `hint-${level}`, type: 'hint', language, question, level })
      const decision = validateAssistance(JSON.stringify(prepared.choices[0]), prepared)
      expect(decision?.language).toBe(language)
      expect(decision?.answerOptionIds).toBeNull()
      expect(JSON.stringify(prepared.context)).not.toContain('authoredExplanation')
      expect(JSON.stringify(prepared.context)).not.toContain('selected')
    }
  }
  const code = prepareAssistance({ id: 'code', type: 'code', lessonId: 'loops', language: 'en' })
  expect(code.curated.explanation.length).toBeGreaterThan(20)
  expect(validateAssistance(JSON.stringify(code.choices[0]), code)).toBeDefined()
})

it('provides progressively distinct hints and rejects stronger-card replay or answer leakage', () => {
  const make = (level: 1 | 2 | 3) => prepareAssistance({ id: 'hint', type: 'hint', question, level, language: 'en' })
  expect(new Set(([1, 2, 3] as const).map(level => make(level).choices[0].explanation)).size).toBe(3)
  expect(validateAssistance(JSON.stringify(make(3).choices[0]), make(1))).toBeUndefined()
  expect(validateAssistance(JSON.stringify({ ...make(1).choices[0], explanation: 'The answer is 3.' }), make(1))).toBeUndefined()
  expect(validateAssistance(JSON.stringify({ ...make(1).choices[0], answerOptionIds: ['a'] }), make(1))).toBeUndefined()
  expect(validateAssistance(JSON.stringify({ ...make(1).choices[0], lessonIds: ['outside-curriculum'] }), make(1))).toBeUndefined()
  expect(validateAssistance(JSON.stringify({ ...make(1).choices[0], tool: 'execute' }), make(1))).toBeUndefined()
})

it('requires an incorrect selection for mistake assistance', () => {
  expect(() => prepareAssistance({
    id: 'answered-correctly', type: 'mistake', language: 'en', question, selected: question.correctOptionIds, style: 'simple',
  })).toThrow(/incorrect selection/)
})

it('selects a similar verified exercise without repeating recent unseen alternatives', () => {
  const first = selectSimilarQuestion(questions, question, new Set())!
  const second = selectSimilarQuestion(questions, question, new Set([first.id]))!
  expect(first).toMatchObject({ topic: question.topic, difficulty: question.difficulty })
  expect(new Set([question.id, first.id, second.id]).size).toBe(3)
})

it('falls back to the curated authored text when a question has no authored card', () => {
  const plain = questions.find(item => !cards[item.id] && !item.hint) ?? questions[0]
  const prepared = prepareAssistance({ id: 'plain', type: 'hint', language: 'en', question: plain, level: 1 })
  expect(prepared.curated.explanation.length).toBeGreaterThan(0)
  expect(prepared.choices).toEqual([])
})

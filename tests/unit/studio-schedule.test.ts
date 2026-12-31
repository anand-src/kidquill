import { expect, it } from 'vitest'
import { hasArchiveDependents, validateDocument, type Document } from '../../src/features/studio/engine/content'

const schedule: Extract<Document, { kind: 'daily' }> = {
  id: 'daily-one', kind: 'daily', title: 'Daily schedule', provenance: { source: 'manual' },
  data: { quizId: 'quiz-one', date: '2099-05-18', timezone: 'Asia/Kolkata' },
}
const publishedQuiz: Extract<Document, { kind: 'quiz' }> = {
  id: 'quiz-one', kind: 'quiz', title: 'Fixture quiz', provenance: { source: 'manual' },
  data: { language: 'c', topic: 'fundamentals', description: 'A fixture for scheduling.', difficulty: 'beginner', timeLimitMinutes: null,
    questions: [{
      id: 'inline-fixture', language: 'c', topic: 'fundamentals', level: 1, difficulty: 'beginner',
      type: 'true_false', question: 'The integer type can represent zero.', code: null, version: 1,
      options: [{ id: 'a', text: 'True' }, { id: 'b', text: 'False' }],
      correctOptionIds: ['a'], explanation: 'Zero is an integer value.', tags: [],
    }],
  },
}

it('blocks archiving a scheduled quiz and distinguishes IDs with a shared prefix', () => {
  expect(hasArchiveDependents(publishedQuiz, [publishedQuiz, schedule])).toBe(true)
  expect(hasArchiveDependents(publishedQuiz, [publishedQuiz, { ...schedule, data: { ...schedule.data, quizId: 'quiz-one-more' } }])).toBe(false)
})

it('requires an eligible quiz, accepts real dates and timezones, and detects conflicting schedules', () => {
  expect(validateDocument(schedule, []).errors).toContain('Unknown quiz quiz-one. Create and publish the quiz before scheduling it.')
  expect(validateDocument(schedule, [publishedQuiz, schedule]).errors).toEqual([])
  expect(validateDocument({ ...schedule, id: 'daily-two' }, [publishedQuiz, schedule]).errors).toEqual([
    'A daily quiz already uses this date and timezone for this course. Choose another course or date.',
  ])
  for (const patch of [{ date: '2099-02-29' }, { timezone: 'Not/A-Timezone' }]) {
    expect(validateDocument({ ...schedule, data: { ...schedule.data, ...patch } }, [publishedQuiz]).errors).not.toHaveLength(0)
  }
})

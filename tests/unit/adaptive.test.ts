import { describe, expect, it } from 'vitest'
import { languages } from '../../src/data/curriculum'
import { practiceSets } from '../../src/data/practice'
import { questions } from '../../src/data/questions/c'
import { supplementalQuestions } from '../../src/data/questions/supplemental'
import { collectEvidence } from '../../src/features/adaptive/engine/evidence'
import { calculateMastery } from '../../src/features/adaptive/engine/mastery'
import { recommendDifficulty } from '../../src/features/adaptive/engine/difficulty'
import { allocateMixed, selectPractice } from '../../src/features/adaptive/engine/practice'
import { dayMs, revisionQueue, utcDay } from '../../src/features/adaptive/engine/revision'
import { analyzeMisconceptions, mappedOptions } from '../../src/features/adaptive/engine/misconceptions'
import { buildLearningContext } from '../../src/features/adaptive/engine/context'
import type { Question } from '../../src/data/schema'
import type { AttemptHint } from '../../src/services/database'
import type { Session } from '../../src/features/quiz/engine'

const bank = [...questions, ...supplementalQuestions]
const fundamentals = questions.filter(item => item.topic === 'fundamentals')
function answer(question: Question, id: string, at: number, correct: boolean, used?: boolean) {
  const selected = correct ? question.correctOptionIds : [question.options.find(option => !question.correctOptionIds.includes(option.id))!.id]
  const attempt = { selected, questionId: question.id, correct, at, day: '2026-12-07' }
  const session: Session = { id, language: 'c', topic: question.topic, kind: 'review', status: 'complete',
    attempts: [attempt], questionIds: [question.id], index: 0, startedAt: at, updatedAt: at }
  const hint: AttemptHint | undefined = used === undefined ? undefined : { ...attempt, used, sessionId: id, version: question.version }
  return { session, hint }
}
function evidence(records: ReturnType<typeof answer>[]) {
  return collectEvidence(records.map(record => record.session), bank, [], records.flatMap(record => record.hint ?? []))
}

describe('learning estimates', () => {
  it('keeps early and lesson-only evidence below the threshold and never counts a repeat twice', () => {
    const attempts = fundamentals.slice(0, 4).map((q, i) => answer(q, `s${i}`, i + 1, true, false))
    const repeated = answer(fundamentals[0], 'repeat', 10, true, false)
    const checked = { lessonId: 'program-structure', objectiveIds: ['entry', 'statements'], completedAt: 2, viewedAt: 2 }
    const profile = collectEvidence([...attempts, repeated].map(item => item.session), bank, [checked], [])
    const [score] = calculateMastery(profile, ['fundamentals'], 'topic')
    expect(score).toMatchObject({ score: null, distinct: 4, category: 'Insufficient evidence' })
    expect(profile.history.get(fundamentals[0].id)).toHaveLength(2)
  })

  it('weights independent, hinted, unknown and incorrect answers and bounds the window', () => {
    const attempts = fundamentals.slice(0, 6).map((q, i) => answer(q, `s${i}`, i + 1, i !== 5, i === 2 ? true : i === 3 ? undefined : false))
    const profile = evidence([...attempts, answer(fundamentals[5], 'fixed', 50, true, false)])
    const [estimate] = calculateMastery(profile, ['fundamentals'], 'topic')
    expect(estimate).toMatchObject({ distinct: 6, unknown: 1, category: 'Improving' })
    expect(estimate.score).toBeCloseTo(4.55 / 6)
    expect(calculateMastery(profile, ['fundamentals'], 'topic', { window: 5, minimum: 5, hinted: 0.7, unknown: 0.85, developing: 0.5, improving: 0.7, strong: 0.85 })[0].sample).toBe(5)
  })

  it('progresses through difficulty only with independent successes and responds to distinct recent mistakes', () => {
    const beginners = fundamentals.filter(q => q.difficulty === 'beginner').slice(0, 5).map((q, i) => answer(q, `s${i}`, i + 1, true, false))
    const intermediate = fundamentals.filter(q => q.difficulty === 'intermediate').slice(0, 5).map((q, i) => answer(q, `i${i}`, i + 10, true, false))
    expect(recommendDifficulty(evidence([]), 'fundamentals').level).toBe('beginner')
    expect(recommendDifficulty(evidence(beginners), 'fundamentals').level).toBe('intermediate')
    expect(recommendDifficulty(evidence([...beginners, ...intermediate]), 'fundamentals').level).toBe('advanced')
    const misses = beginners.slice(0, 2).map((item, i) => answer(fundamentals[i], `miss-${item.session.id}`, 30 + i, false))
    expect(recommendDifficulty(evidence([...beginners, ...intermediate, ...misses]), 'fundamentals').level).toBe('intermediate')
  })
})

it('allocates deterministic integers, falls back to diagnostics and handles small or empty pools', () => {
  expect([5, 10, 15, 20].map(allocateMixed)).toEqual([[3, 2, 0], [6, 3, 1], [9, 5, 1], [12, 6, 2]])
  const profile = evidence([answer(fundamentals[0], 'recent', 500, false)])
  const options = { evidence: profile, topics: [], concepts: [], revision: [], mode: 'mixed', size: 20, now: 600 } as const
  const plan = selectPractice({ ...options, bank, topics: [], concepts: [], revision: [] })
  expect(plan.mode).toBe('diagnostic')
  expect(plan.questions).toHaveLength(20)
  expect(plan.questions.every(q => q.difficulty === 'beginner' && q.level <= 4)).toBe(true)
  const pool = fundamentals.slice(0, 3)
  expect(selectPractice({ ...options, bank: pool, topics: [], concepts: [], revision: [] }).questions.map(q => q.id).at(-1)).toBe(fundamentals[0].id)
  expect(selectPractice({ ...options, bank: [], topics: [], concepts: [], revision: [] }).questions).toEqual([])
})

it('uses UTC boundaries consistently across offsets and advances only qualifying revision attempts', () => {
  const seed = Date.parse('2026-12-07T23:59:00Z')
  const boundary = Date.parse('2026-12-08T00:00:00Z')
  const q = fundamentals[0]
  const first = answer(q, 'first', seed, true, false)
  expect(utcDay(boundary)).toBe(utcDay(Date.parse('2026-12-07T19:00:00-05:00')))
  expect(revisionQueue(evidence([first]), [], boundary - 1)[0].status).toBe('upcoming')
  expect(revisionQueue(evidence([first]), [], boundary)[0].status).toBe('today')
  const unknown = answer(q, 'unknown', boundary, true)
  expect(revisionQueue(evidence([first, unknown]), [], boundary)[0]).toMatchObject({ stage: 0, dueAt: boundary + dayMs })
  const reviewed = answer(q, 'reviewed', boundary + dayMs, true, false)
  expect(revisionQueue(evidence([first, unknown, reviewed]), [], boundary)[0]).toMatchObject({ stage: 1, dueAt: boundary + 4 * dayMs })
  const wrong = answer(q, 'wrong', boundary + 2 * dayMs, false)
  expect(revisionQueue(evidence([first, unknown, reviewed, wrong]), [], boundary + 4 * dayMs)[0]).toMatchObject({ stage: 0, status: 'overdue' })
  expect(revisionQueue(evidence([first]), [{ questionId: q.id, sessionId: 'first', attemptAt: seed, until: boundary + dayMs }], boundary)[0].status).toBe('upcoming')
})

it('maps only actual distractors and produces a bounded context without answer or account data', () => {
  for (const [id, options] of Object.entries(mappedOptions)) {
    const question = bank.find(q => q.id === id)!
    expect(question).toBeDefined()
    expect(Object.keys(options).every(option => question.options.some(o => o.id === option) && !question.correctOptionIds.includes(option))).toBe(true)
  }
  const q = bank.find(item => item.id === 'c-operators-equal')!
  const profile = evidence([answer(q, 'private-session-id', 10, false)])
  expect(analyzeMisconceptions(profile)[0]).toMatchObject({ id: 'equality', confidence: 'mapped option', lessonId: 'operators-booleans' })
  const context = buildLearningContext(profile, calculateMastery(profile, ['operators'], 'topic'), [], 'mistakes')
  expect(context).toMatchObject({ version: 1, language: 'c', recentQuestionIds: [q.id], requestedMode: 'mistakes' })
  expect(JSON.stringify(context)).not.toMatch(/private-session-id|selected|email|token/)
})

it('publishes four dedicated structure and file sets without changing legacy IDs or sections', async () => {
  const published = await languages[0].load()
  expect(new Set(published.map(q => q.id)).size).toBe(340)
  const normalized = published.map(q => `${q.question}\n${q.code ?? ''}`.toLowerCase().replaceAll(/\s+/g, ' '))
  expect(new Set(normalized).size).toBe(340)
  for (const topic of ['structures', 'files']) {
    const subset = published.filter(q => q.topic === topic)
    expect(subset).toHaveLength(10)
    expect(practiceSets(subset)).toHaveLength(2)
    const profile = collectEvidence([], published, [{ lessonId: 'structures-files', objectiveIds: ['members', 'streams'], completedAt: 1, viewedAt: 1 }], [])
    const plan = selectPractice({ bank: subset, evidence: profile, concepts: [], topics: [], revision: [], mode: 'lessons', size: 5, now: 10 })
    expect(plan.questions).toHaveLength(5)
    expect(plan.questions.every(q => q.topic === topic)).toBe(true)
  }
})

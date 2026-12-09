import type { Question } from '../../../data/schema'
import type { AttemptHint, LessonProgress } from '../../../services/database'
import { matchesHintAttempt, questionConcepts } from '../../learn/engine'
import type { Session } from '../../quiz/engine'

export const conceptsFor = (question: Question) => [...new Set([...question.tags, ...questionConcepts(question)])]

export function collectEvidence(sessions: Session[], bank: Question[], lessons: LessonProgress[], hints: AttemptHint[]) {
  const questions = new Map(bank.map(question => [question.id, question]))
  const observations = new Map(hints.map(hint => [hint.sessionId, new Map<string, AttemptHint>()]))
  for (const hint of hints) observations.get(hint.sessionId)?.set(hint.questionId, hint)
  const history = new Map<string, AttemptEvidence[]>()
  for (const session of sessions) {
    for (const attempt of session.attempts) {
      const question = questions.get(attempt.questionId)
      if (!question) continue
      const hint = observations.get(session.id)?.get(attempt.questionId)
      const observed = hint && matchesHintAttempt(hint, attempt) ? hint : undefined
      const evidence = {
        ...attempt, sessionId: session.id, question, concepts: conceptsFor(question),
        hintUsed: observed?.used ?? null, version: observed?.version ?? null,
        wrongOptions: attempt.selected.filter(id => !question.correctOptionIds.includes(id)),
      }
      const prior = history.get(question.id)
      if (prior) prior.push(evidence)
      else history.set(question.id, [evidence])
    }
  }
  for (const attempts of history.values()) attempts.sort(compareAttempts)
  const first = [...history.values()].map(attempts => attempts[0]).sort(compareAttempts)
  const latest = new Map([...history].map(([id, attempts]) => [id, attempts[attempts.length - 1]]))
  return { history, first, latest, lessons }
}

export type AttemptEvidence = Session['attempts'][number] & {
  sessionId: string
  question: Question
  concepts: string[]
  hintUsed: boolean | null
  version: number | null
  wrongOptions: string[]
}

export function compareAttempts(a: AttemptEvidence, b: AttemptEvidence) {
  return a.at - b.at || a.sessionId.localeCompare(b.sessionId, 'en') || a.questionId.localeCompare(b.questionId, 'en')
}
export type LearningEvidence = ReturnType<typeof collectEvidence>

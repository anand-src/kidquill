import type { Session } from '../quiz/engine'
import { localDay } from './date'

export function latestAttempts(sessions: Session[]) {
  const latest = new Map<string, Session['attempts'][number]>()
  for (const session of sessions) {
    for (const attempt of session.attempts) {
      const previous = latest.get(attempt.questionId)
      if (!previous || previous.at < attempt.at) latest.set(attempt.questionId, attempt)
    }
  }
  return latest
}

export function summarize(sessions: Session[]) {
  const attempts = sessions.flatMap(s => s.attempts)
  const correct = attempts.filter(a => a.correct).length
  const days = new Set(attempts.map(a => a.day))
  const cursor = new Date()
  if (!days.has(localDay(cursor))) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (days.has(localDay(cursor))) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return {
    attempted: attempts.length, correct, xp: correct * 10, streak,
    accuracy: attempts.length ? Math.round(correct / attempts.length * 100) : null,
    completed: new Set(sessions.filter(s => s.status === 'complete' && s.kind === 'lesson').map(s => `${s.language}/${s.topic}`)).size,
  }
}

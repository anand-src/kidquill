import type { Session } from '../../quiz/engine'

export function dailyQuestions(sessions: Session[], midnightIST: number) {
  const ids = new Set<string>()
  for (const session of sessions) {
    if (session.assessment) continue
    for (const { at, questionId } of session.attempts) {
      if (at >= midnightIST && at < midnightIST + 86_400_000) ids.add(questionId)
    }
  }
  return ids.size
}

/** Sessions arrive in descending updatedAt order from the workspace index. */
export function activityStats(sessions: Session[]) {
  let completed = 0, correct = 0, attempted = 0
  const recent: Session[] = []
  for (const session of sessions) {
    if (session.status === 'complete') {
      completed++
      if (session.attempts.length && recent.length < 3) recent.push(session)
    }
    attempted += session.attempts.length
    for (const attempt of session.attempts) if (attempt.correct) correct++
  }
  return { completed, recent, accuracy: attempted ? Math.round(100 * correct / attempted) : null }
}

import type { LearningEvidence } from './evidence'

export const dayMs = 86_400_000
export const revisionIntervals = [1, 3, 7, 14, 30] as const
export const utcDay = (at: number) => Math.floor(at / dayMs)
export const revisionDate = (at: number) => new Date(at).toLocaleDateString(undefined, { timeZone: 'UTC', dateStyle: 'medium' })

export interface RevisionPostponement {
  questionId: string
  attemptAt: number
  sessionId: string
  until: number
}

export function revisionQueue(evidence: LearningEvidence, postponements: RevisionPostponement[], now: number) {
  const notes = new Map(postponements.map(note => [note.questionId, note]))
  return [...evidence.history].map(([id, attempts]) => {
    let stage = 0
    let dueAt = (utcDay(attempts[0].at) + 1) * dayMs
    let lastRevisionAt: number | null = null
    for (const attempt of attempts.slice(1)) {
      if (utcDay(attempt.at) >= utcDay(dueAt)) {
        lastRevisionAt = attempt.at
        if (attempt.correct && attempt.hintUsed === false) stage = Math.min(stage + 1, revisionIntervals.length - 1)
        else if (!attempt.correct) stage = 0
        dueAt = (utcDay(attempt.at) + revisionIntervals[stage]) * dayMs
      } else if (!attempt.correct) {
        stage = 0
        dueAt = (utcDay(attempt.at) + 1) * dayMs
      }
    }
    const latest = attempts[attempts.length - 1]
    const note = notes.get(id)
    if (note?.attemptAt === latest.at && note.sessionId === latest.sessionId) dueAt = Math.max(dueAt, note.until)
    const status = utcDay(dueAt) < utcDay(now) ? 'overdue' : utcDay(dueAt) === utcDay(now) ? 'today' : 'upcoming'
    return { id, dueAt, stage, status, lastRevisionAt, latest } as const
  }).sort((a, b) => a.dueAt - b.dueAt || a.id.localeCompare(b.id, 'en'))
}
export type RevisionItem = ReturnType<typeof revisionQueue>[number]

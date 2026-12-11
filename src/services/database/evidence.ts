import type { Session } from '../../features/quiz/engine'
import type { AttemptHint, LearningDatabase } from './index'
import type { RevisionPostponement } from '../../features/adaptive/engine/revision'

export type Evidence =
  | { kind: 'session'; id: string; content: Session }
  | { kind: 'visit'; id: string; content: { lessonId: string; at: number } }
  | { kind: 'objective'; id: string; content: { lessonId: string; objectiveId: string; at: number; checked: boolean } }
  | { kind: 'hint'; id: string; content: AttemptHint }
  | { kind: 'postpone'; id: string; content: { sessionId: string; questionId: string; at: number; until: number } }
export type PendingEvidence = Evidence & { key: string; nonce: string }
export const evidenceEnabled = import.meta.env.VITE_KIDQUILL_EVIDENCE_SYNC === 'true'
export const evidenceKey = (item: Pick<Evidence, 'kind' | 'id'>) => `${item.kind}/${item.id}`
export const attemptEvidenceId = (session: string, question: string, at: number) => `${session}/${question}/${at}`

export async function queueEvidence(database: LearningDatabase, item: Evidence) {
  if (!database.scope || !evidenceEnabled || (item.kind === 'session' && item.content.assessment)) return
  const key = evidenceKey(item)
  const record = { ...item, key, nonce: crypto.randomUUID() }
  await database.evidencePending.put(record)
  if (item.kind === 'objective' || item.kind === 'visit') await database.evidenceReading.put(record)
}

export function hintEvidence(content: AttemptHint): Evidence {
  return { kind: 'hint', id: attemptEvidenceId(content.sessionId, content.questionId, content.at), content }
}
export function postponementEvidence(note: RevisionPostponement): Evidence {
  return { kind: 'postpone', id: attemptEvidenceId(note.sessionId, note.questionId, note.attemptAt),
    content: { sessionId: note.sessionId, questionId: note.questionId, at: note.attemptAt, until: note.until } }
}

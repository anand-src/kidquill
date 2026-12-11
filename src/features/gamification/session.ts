import { startAdaptiveSession, startSession } from '../../services/database'
import { workspaceScope } from '../../services/database/workspace'
import type { Session } from '../quiz/engine'
import type { PracticeMode } from '../adaptive/modes'
import { startLearningSession } from './api'

/**
 * Opens a learning session through the server when possible. If the learner is
 * a guest or offline, the session still starts locally and keeps all
 * educational progress; it simply cannot earn competitive XP until a future
 * online session is issued by the server.
 */
async function issue(input: {
  language: string; topic: string; kind: 'lesson' | 'review' | 'adaptive'; mode?: string | null; questionIds: string[]
}): Promise<string | undefined> {
  if (!workspaceScope()) return undefined
  if (typeof navigator !== 'undefined' && !navigator.onLine) return undefined
  try { return (await startLearningSession(input)).sessionId } catch { return undefined }
}

export async function startVerifiedSession(language: string, topic: string, questionIds: string[], kind: 'lesson' | 'review' = 'lesson'): Promise<Session> {
  const sessionId = await issue({ language, topic, kind, questionIds })
  return startSession(language, topic, questionIds, kind, undefined, undefined, sessionId)
}

export async function startVerifiedAdaptiveSession(questionIds: string[], mode: PracticeMode, language = 'c'): Promise<Session> {
  const sessionId = await issue({ language, topic: 'adaptive', kind: 'adaptive', mode, questionIds })
  return startAdaptiveSession(questionIds, mode, language, sessionId)
}

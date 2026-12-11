import { startSession, workspaceDatabase } from '../../services/database'
import { sameQuestions } from '../../lib/questions'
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
  try {
    const grant = await startLearningSession(input)
    if (grant.language === input.language && grant.topic === input.topic && grant.kind === input.kind &&
        sameQuestions(grant.questionIds, input.questionIds) && grant.questionVersions.length === input.questionIds.length &&
        grant.questionVersions.every(version => version === 1)) return grant.sessionId
  } catch { /* personal practice remains available */ }
  return undefined
}

export async function startVerifiedSession(language: string, topic: string, questionIds: string[], kind: 'lesson' | 'review' = 'lesson'): Promise<Session> {
  const database = workspaceDatabase()
  const sessionId = await issue({ language, topic, kind, questionIds })
  if (database.scope !== workspaceScope()) throw new Error('Workspace changed')
  return startSession(language, topic, questionIds, kind, database, undefined, sessionId)
}

export async function startVerifiedAdaptiveSession(questionIds: string[], mode: PracticeMode, language = 'c'): Promise<Session> {
  const database = workspaceDatabase()
  const sessionId = await issue({ language, topic: 'adaptive', kind: 'adaptive', mode, questionIds })
  if (database.scope !== workspaceScope()) throw new Error('Workspace changed')
  return startSession(language, 'adaptive', questionIds, 'adaptive', database, mode, sessionId)
}

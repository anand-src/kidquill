import { useEffect, useState } from 'react'
import { CloudOff, Sparkles, Zap } from 'lucide-react'
import { useAccount } from '../../../services/cloud/account'
import { workspaceDatabase } from '../../../services/database'
import { readSessionRewards } from '../api'
import '../gamification.css'

/**
 * Shows only server-reported rewards. A local prediction is never presented as
 * confirmed XP: while offline or before synchronization the line says pending.
 */
export function AnswerReward({ sessionId, attempt }: {
  sessionId: string
  attempt?: { questionId: string; correct: boolean; at: number }
}) {
  const user = useAccount(state => state.user)
  const [line, setLine] = useState<{ points: number; pending: boolean; eligible: boolean }>()

  useEffect(() => {
    if (!user || !attempt) { setLine(undefined); return }
    let active = true
    void readSessionRewards(sessionId).then(async result => {
      if (!active) return
      const points = result.lines.filter(item => item.questionId === attempt.questionId)
        .reduce((sum, item) => sum + item.points, 0)
      // A queued evidence or learning row means this answer is not on the server
      // yet; never claim it was already rewarded.
      const database = workspaceDatabase()
      const pendingRow = database.scope
        ? (await database.evidencePending.get(`session/${sessionId}`)) ?? (await database.pending.get(`session/${sessionId}`))
        : undefined
      if (active) setLine({ points, pending: points === 0 && Boolean(pendingRow), eligible: result.eligible })
    }, () => { if (active) setLine({ points: 0, pending: true, eligible: false }) })
    return () => { active = false }
  }, [sessionId, attempt, user])

  if (!user || !attempt || !line) return null
  if (line.pending) return <p className="reward-pending"><CloudOff size={13} aria-hidden="true" /> XP pending verification.</p>
  if (!attempt.correct) return <p className="reward-line is-empty">No XP for an incorrect answer · review the explanation and retry</p>
  if (line.points > 0) return <p className="reward-line"><Zap size={13} aria-hidden="true" /> +{line.points} verified XP</p>
  if (!line.eligible) return <p className="reward-line is-empty"><CloudOff size={13} aria-hidden="true" /> Practice saved · competitive XP needs a verified online session</p>
  return <p className="reward-line is-empty"><Sparkles size={13} aria-hidden="true" /> You have already earned XP for this question. Practicing it again helps strengthen your understanding.</p>
}

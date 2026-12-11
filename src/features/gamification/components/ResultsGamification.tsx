import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Flame, Target, Trophy, Zap } from 'lucide-react'
import { useAccount } from '../../../services/cloud/account'
import { workspaceDatabase } from '../../../services/database'
import { useGamification, useGamificationData } from '../../../stores/gamification'
import { readSessionRewards, type SessionRewards } from '../api'
import { LevelMeter } from './Bits'
import { ACHIEVEMENT_BY_ID } from '../engine/achievements'
import '../gamification.css'

/** Compact reward recap under the existing results score. */
export function ResultsGamification({ sessionId }: { sessionId: string }) {
  const user = useAccount(state => state.user)
  const { status } = useGamificationData()
  const summary = useGamification(state => state.summary)
  const refresh = useGamification(state => state.refresh)
  const [rewards, setRewards] = useState<SessionRewards>()
  const [pending, setPending] = useState(false)
  useEffect(() => {
    if (!user) return
    void refresh()
    let active = true
    void readSessionRewards(sessionId).then(async value => {
      if (!active) return
      setRewards(value)
      const database = workspaceDatabase()
      const pendingRow = database.scope
        ? (await database.evidencePending.get(`session/${sessionId}`)) ?? (await database.pending.get(`session/${sessionId}`))
        : undefined
      if (active) setPending(Boolean(pendingRow))
    }, () => { if (active) setPending(true) })
    return () => { active = false }
  }, [sessionId, user, refresh])
  if (!user) return null
  if (!summary && status === 'error') return null
  return <section className="results-gamify" aria-label="Verified rewards for this session">
    <div className="results-gamify-grid">
      <div className="results-gamify-item"><strong>{rewards ? `+${rewards.total}` : pending ? 'Pending' : '…'}</strong><small><Zap size={11} aria-hidden="true" /> Verified XP this session</small></div>
      <div className="results-gamify-item"><strong>{summary ? `${summary.streak.current}` : '–'}</strong><small><Flame size={11} aria-hidden="true" /> Current streak</small></div>
      <div className="results-gamify-item"><strong>{summary ? `${Math.min(summary.streak.distinct, summary.streak.target)}/${summary.streak.target}` : '–'}</strong><small><Target size={11} aria-hidden="true" /> Daily goal</small></div>
      <div className="results-gamify-item"><strong>{summary?.ranks.weekly ? `#${summary.ranks.weekly}` : '–'}</strong><small><Trophy size={11} aria-hidden="true" /> Weekly rank</small></div>
    </div>
    {summary && <div className="panel">
      <LevelMeter xp={summary.xp} />
      {summary.achievements.recent.length > 0 && <p style={{ margin: '10px 0 0', fontSize: 12 }}>
        <Award size={12} aria-hidden="true" /> Recently unlocked: {summary.achievements.recent.map(item => ACHIEVEMENT_BY_ID.get(item.id)?.title ?? item.id).join(', ')}
      </p>}
      <p className="muted" style={{ margin: '8px 0 0', fontSize: 11.5 }}>
        {rewards && rewards.total === 0 ? 'No new XP this time. Repeated questions remain useful for revision, but each question is rewarded once.' : 'XP is verified by the server. Offline answers sync later and count toward the day they are accepted.'}
      </p>
      <div className="panel-actions"><Link className="button quiet" to="/achievements">Achievements</Link><Link className="button quiet" to="/leaderboard">Leaderboard</Link></div>
    </div>}
    {pending && <p className="reward-pending">XP pending synchronization. Reconnect to verify this session.</p>}
    {rewards && !rewards.eligible && !pending && <p className="reward-pending">This session was not server-issued. Practice is saved, but no competitive XP was awarded.</p>}
  </section>
}

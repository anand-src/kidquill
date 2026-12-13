import { Link } from 'react-router-dom'
import { ArrowRight, Flame, Sparkles, Target, Trophy, Zap } from 'lucide-react'
import { useAccount } from '../../../services/cloud/account'
import { useGamification, useGamificationData } from '../../../stores/gamification'
import { levelProgress } from '../engine/levels'
import { ACHIEVEMENT_BY_ID } from '../engine/achievements'
import { BONUS_XP } from '../engine/rewards'
import { AchievementIcon, Avatar, GoalRing, LevelMeter, Metric, StreakCalendar } from './Bits'
import '../gamification.css'

/**
 * Compact gamification strip for the Overview page. It stays secondary to the
 * learning content and renders nothing for guests (they already get a sign-in
 * prompt) or when the account backend is unavailable.
 */
export function DashboardGamification() {
  const user = useAccount(state => state.user)
  const { status } = useGamificationData()
  const profile = useGamification(state => state.profile)
  const summary = useGamification(state => state.summary)
  const error = useGamification(state => state.error)
  const refresh = useGamification(state => state.refresh)
  if (!user) return null
  if (status === 'error' && !summary) return <section className="panel challenge-card" aria-labelledby="gamify-error">
    <h3 id="gamify-error"><Trophy size={16} aria-hidden="true" /> Rewards unavailable</h3>
    <p>{error}</p>
    <div className="panel-actions"><button className="button secondary" onClick={() => void refresh()}>Retry</button></div>
  </section>
  if (status === 'loading' && !summary) return <p role="status">Loading your learning rewards…</p>
  if (!profile) {
    return <section className="panel challenge-card" aria-labelledby="gamify-empty">
      <h3 id="gamify-empty"><Sparkles size={16} aria-hidden="true" /> Finish your learner profile</h3>
      <p>Choose a display name and unique username to earn verified XP, keep a streak and appear on the leaderboard. Your lessons and saved progress stay exactly as they are.</p>
      <div className="panel-actions">
        <Link className="button primary" to="/profile-setup">Complete profile <ArrowRight size={15} /></Link>
      </div>
    </section>
  }
  if (!summary) return null
  const progress = levelProgress(summary.xp)
  const rank = summary.ranks.weekly
  return <section className="panel challenge-card" aria-labelledby="gamify-title">
    <div className="gamify-identity">
      <Avatar name={profile.displayName || profile.username} avatarKey={profile.avatarKey}
        avatarPath={profile.avatarPath} avatarUpdatedAt={profile.avatarUpdatedAt} size="lg" />
      <div className="gamify-identity-copy">
        <h2 id="gamify-title">{profile.displayName || profile.username}</h2>
        <p><span className="gamify-handle">@{profile.username}</span> · Level {progress.level} {progress.title}</p>
      </div>
      <Link className="button secondary" to="/account">Edit profile</Link>
    </div>
    <div className="gamify-metrics">
      <Metric tone="xp" icon={<Zap size={17} />} value={summary.xp.toLocaleString('en-IN')} label="Verified XP" />
      <Metric tone="streak" icon={<Flame size={17} />} value={`${summary.streak.current} day${summary.streak.current === 1 ? '' : 's'}`} label="Current streak" />
      <Metric tone="rank" icon={<Trophy size={17} />} value={rank ? `#${rank}` : '—'} label="Weekly rank" />
      <Metric tone="goal" icon={<Target size={17} />} value={`${Math.min(summary.streak.distinct, summary.streak.target)}/${summary.streak.target}`} label="Daily goal" />
    </div>
    <div style={{ marginTop: 14 }}><LevelMeter xp={summary.xp} /></div>
    <div className="goal-row" style={{ marginTop: 14 }}>
      <GoalRing distinct={summary.streak.distinct} target={summary.streak.target} />
      <div className="goal-copy">
        <strong>{summary.streak.goalCompleted ? 'Daily goal complete' : 'Today’s learning goal'}</strong>
        <span>{summary.streak.distinct} of {summary.streak.target} questions attempted today · {summary.streak.goalCompleted ? `+${BONUS_XP.dailyGoal} XP earned` : 'one correct answer needed'}</span>
      </div>
    </div>
    <StreakCalendar days={summary.streak.last7} />
    {summary.achievements.recent.length > 0 && <div style={{ marginTop: 14 }}>
      <div className="panel-head"><h3 style={{ margin: 0, fontSize: 13 }}>Recent achievements</h3><Link className="row-link" to="/achievements">All achievements <ArrowRight size={12} /></Link></div>
      <div className="achievement-grid">
        {summary.achievements.recent.map(item => {
          const definition = ACHIEVEMENT_BY_ID.get(item.id)
          return <div className="achievement-card is-unlocked" key={item.id}>
            <span className="achievement-icon"><AchievementIcon icon={definition?.icon ?? 'trophy'} /></span>
            <span className="achievement-copy"><strong>{definition?.title ?? item.id}</strong><p>{definition?.description}</p></span>
          </div>
        })}
      </div>
    </div>}
  </section>
}

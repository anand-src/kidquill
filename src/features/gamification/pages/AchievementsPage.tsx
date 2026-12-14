import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Award, Flame, Target, Trophy, Zap } from 'lucide-react'
import { Illustration } from '../../../components/Illustration'
import { useAccount } from '../../../services/cloud/account'
import { useGamification, useGamificationData } from '../../../stores/gamification'
import { readAchievements, type AchievementState } from '../api'
import { AchievementIcon, LevelMeter, Metric, StreakCalendar } from '../components/Bits'
import '../gamification.css'

export default function AchievementsPage() {
  const user = useAccount(state => state.user)
  const { status } = useGamificationData()
  const summary = useGamification(state => state.summary)
  const [items, setItems] = useState<AchievementState[]>()
  const [error, setError] = useState('')

  useEffect(() => {
    if (!user) { setItems(undefined); return }
    let active = true
    setError('')
    void readAchievements().then(rows => { if (active) setItems(rows) },
      cause => { if (active) setError(cause instanceof Error ? cause.message : 'Achievements could not be loaded.') })
    return () => { active = false }
  }, [user])

  if (!user) return <section className="card empty">
    <Award size={26} aria-hidden="true" />
    <h1>Achievements</h1>
    <p>Sign in to unlock achievements as you practise. Guest progress stays on this device.</p>
    <Link className="button primary" to="/sign-in">Sign in <ArrowRight size={16} /></Link>
  </section>

  const unlocked = items?.filter(item => item.unlockedAt) ?? []
  return <div className="page-enter">
    <header className="page-heading with-art">
      <div>
        <span className="eyebrow accent-text"><Award size={13} aria-hidden="true" /> ACHIEVEMENTS</span>
        <h1>Milestones that reflect real practice</h1>
        <p>Achievements unlock automatically from server-verified activity. Opening this page never grants XP.</p>
      </div>
      <Illustration name="trophy" size={112} />
    </header>
    {summary && <>
      <div className="gamify-metrics">
        <Metric tone="xp" icon={<Zap size={17} />} value={summary.xp.toLocaleString('en-IN')} label="Verified XP" />
        <Metric tone="streak" icon={<Flame size={17} />} value={`${summary.streak.current} days`} label="Current streak" />
        <Metric tone="rank" icon={<Trophy size={17} />} value={`${unlocked.length}/${items?.length ?? 0}`} label="Unlocked" />
        <Metric tone="goal" icon={<Target size={17} />} value={`${Math.min(summary.streak.distinct, summary.streak.target)}/${summary.streak.target}`} label="Daily goal" />
      </div>
      <section className="panel challenge-card" style={{ marginTop: 12 }}>
        <LevelMeter xp={summary.xp} />
        <div style={{ marginTop: 12 }}><StreakCalendar days={summary.streak.last7} /></div>
      </section>
    </>}
    {error && <p role="alert" className="error-text">{error}</p>}
    {!items && status !== 'error' && <p role="status">Loading achievements…</p>}
    {items && <section style={{ marginTop: 18 }} aria-labelledby="all-achievements">
      <div className="panel-head"><h2 id="all-achievements">All achievements</h2><span className="mono-figure">{unlocked.length} of {items.length}</span></div>
      <div className="achievement-grid">
        {items.map(item => <article key={item.id} className={`achievement-card${item.unlockedAt ? ' is-unlocked' : ''}`}>
          <span className="achievement-icon"><AchievementIcon icon={item.icon} /></span>
          <div className="achievement-copy">
            <strong>{item.title}</strong>
            <p>{item.description}</p>
            <span className="muted" style={{ fontSize: 10.5 }}>
              {item.unlockedAt ? `Unlocked ${new Date(item.unlockedAt).toLocaleDateString('en-IN')}`
                : `${Math.min(item.progress, item.requirement).toLocaleString('en-IN')} / ${item.requirement.toLocaleString('en-IN')} progress`}
            </span>
            {!item.unlockedAt && <div className="achievement-progress" role="progressbar" aria-label={`${item.title} progress`}
              aria-valuenow={Math.min(item.progress, item.requirement)} aria-valuemin={0} aria-valuemax={item.requirement}>
              <span style={{ width: `${Math.min(100, item.progress / item.requirement * 100)}%` }} />
            </div>}
          </div>
        </article>)}
      </div>
    </section>}
    <div className="panel-actions" style={{ marginTop: 16 }}>
      <Link className="button secondary" to="/leaderboard">Open leaderboard</Link>
      <Link className="button quiet" to="/xp">XP history</Link>
    </div>
  </div>
}

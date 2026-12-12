import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Flame, Globe2, History, Trophy, UserRound, Zap } from 'lucide-react'
import { useGamification, useGamificationData } from '../../../stores/gamification'
import { LevelMeter, Metric } from './Bits'
import { ProfileForm, cooldownText } from './ProfileForm'
import '../gamification.css'

/** Learning identity section of the account page (one profile system). */
export function AccountGamification() {
  const { scope, status } = useGamificationData()
  const profile = useGamification(state => state.profile)
  const summary = useGamification(state => state.summary)
  const error = useGamification(state => state.error)
  const refresh = useGamification(state => state.refresh)
  const applyProfile = useGamification(state => state.applyProfile)
  const [editing, setEditing] = useState(false)
  if (!scope) return null
  if (status === 'loading' && !summary) return <p role="status">Loading your learner profile…</p>
  if (status === 'error' && !summary) return <section className="panel challenge-card">
    <h3><Trophy size={16} aria-hidden="true" /> Learner profile unavailable</h3>
    <p>{error}</p>
    <div className="panel-actions"><button className="button secondary" onClick={() => void refresh()}>Retry</button></div>
  </section>
  if (!profile) return <section className="panel challenge-card">
    <h3><UserRound size={16} aria-hidden="true" /> Finish your learner profile</h3>
    <p>A display name and unique username are required to continue.</p>
    <div className="panel-actions"><Link className="button primary" to="/profile-setup">Complete profile</Link></div>
  </section>
  return <section className="panel profile-panel" aria-labelledby="account-gamify">
    <div className="panel-head">
      <h2 id="account-gamify">Learning identity</h2>
      {profile.leaderboardEnabled ? <span className="status-badge ok"><Trophy size={13} aria-hidden="true" /> Leaderboard</span>
        : <span className="status-badge warn"><Trophy size={13} aria-hidden="true" /> Not ranked</span>}
    </div>
    <p className="muted" style={{ marginTop: 0 }}>
      <span className="gamify-handle">@{profile.username}</span> · {profile.publicProfileEnabled ? 'Public profile on' : 'Public profile off'}
    </p>
    {summary && <>
      <div className="gamify-metrics">
        <Metric tone="xp" icon={<Zap size={17} />} value={summary.xp.toLocaleString('en-IN')} label="Verified XP" />
        <Metric tone="streak" icon={<Flame size={17} />} value={`${summary.streak.current} / ${summary.streak.longest}`} label="Current / longest" />
        <Metric tone="rank" icon={<Trophy size={17} />} value={summary.ranks.allTime ? `#${summary.ranks.allTime}` : '—'} label="Overall rank" />
        <Metric tone="goal" icon={<Award size={17} />} value={summary.achievements.unlocked} label="Achievements" />
      </div>
      <div style={{ marginTop: 12 }}><LevelMeter xp={summary.xp} /></div>
      <p className="muted" style={{ margin: '10px 0 0', fontSize: 11.5 }}>
        Course ranks: C {summary.ranks.c ? `#${summary.ranks.c}` : 'not ranked'} · Python {summary.ranks.python ? `#${summary.ranks.python}` : 'not ranked'} · Weekly {summary.ranks.weekly ? `#${summary.ranks.weekly}` : 'not ranked'}
      </p>
      <p className="muted" style={{ margin: '4px 0 0', fontSize: 11.5 }}>{cooldownText(profile)}</p>
    </>}
    <div className="panel-actions" style={{ marginTop: 12 }}>
      <button className="button secondary" onClick={() => setEditing(value => !value)}>{editing ? 'Close editor' : 'Edit name or username'}</button>
      <Link className="button quiet" to="/leaderboard"><Trophy size={14} /> Leaderboard</Link>
      <Link className="button quiet" to="/achievements"><Award size={14} /> Achievements</Link>
      <Link className="button quiet" to="/xp"><History size={14} /> XP history</Link>
      {profile.publicProfileEnabled && <Link className="button quiet" to={`/u/${profile.username}`}><Globe2 size={14} /> Public profile</Link>}
    </div>
    {editing && <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 14 }}>
      <ProfileForm mode="editor" profile={profile} onCancel={() => setEditing(false)}
        onSaved={value => { applyProfile(value); setEditing(false); void refresh() }} />
    </div>}
  </section>
}

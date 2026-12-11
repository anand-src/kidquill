import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Award, Flame, Globe2, History, Trophy, UserRound, Zap } from 'lucide-react'
import { useGamification, useGamificationData } from '../../../stores/gamification'
import { LevelMeter, Metric } from './Bits'
import { ProfileForm, cooldownText } from './ProfileForm'
import '../gamification.css'

/** Gamification section of the existing account page (no duplicate account system). */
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
  if (!profile) return <section className="panel challenge-card" style={{ marginBottom: 16 }}>
    <h3><UserRound size={16} aria-hidden="true" /> Create your unique username</h3>
    <p>Your lessons and saved progress work without it. A username is needed only to appear on leaderboards or share a public profile.</p>
    <ProfileForm mode="onboarding" onSaved={value => { applyProfile(value); void refresh() }} />
  </section>
  return <section className="panel challenge-card" style={{ marginBottom: 16 }} aria-labelledby="account-gamify">
    <div className="gamify-identity">
      <div className="gamify-identity-copy">
        <h2 id="account-gamify">Your learning identity</h2>
        <p><span className="gamify-handle">@{profile.username}</span> · {profile.leaderboardEnabled ? 'Leaderboard participant' : 'Private'} · {profile.publicProfileEnabled ? 'Public profile on' : 'Public profile off'}</p>
      </div>
      <button className="button secondary" onClick={() => setEditing(value => !value)}>{editing ? 'Close editor' : 'Edit public profile'}</button>
    </div>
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
    {editing && <div style={{ marginTop: 14, borderTop: '1px solid var(--border)', paddingTop: 14 }}>
      <ProfileForm mode="editor" profile={profile} onCancel={() => setEditing(false)}
        onSaved={value => { applyProfile(value); setEditing(false); void refresh() }} />
    </div>}
    <div className="panel-actions" style={{ marginTop: 12 }}>
      <Link className="button quiet" to="/achievements"><Award size={14} /> Achievements</Link>
      <Link className="button quiet" to="/xp"><History size={14} /> XP history</Link>
      {profile.publicProfileEnabled && <Link className="button quiet" to={`/u/${profile.username}`}><Globe2 size={14} /> Public profile</Link>}
      <Link className="button quiet" to="/leaderboard"><Trophy size={14} /> Leaderboard</Link>
    </div>
  </section>
}

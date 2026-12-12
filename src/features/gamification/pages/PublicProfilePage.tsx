import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Award, Globe2, Trophy } from 'lucide-react'
import { readPublicProfile, type PublicProfile } from '../api'
import { AchievementIcon, Avatar } from '../components/Bits'
import { ACHIEVEMENT_BY_ID } from '../engine/achievements'
import { levelTitle } from '../engine/levels'
import '../gamification.css'

export default function PublicProfilePage() {
  const { username } = useParams()
  const [state, setState] = useState<{ loading: boolean; profile?: PublicProfile | null; error?: string }>({ loading: true })
  useEffect(() => {
    let active = true
    setState({ loading: true })
    if (!username) { setState({ loading: false, profile: null }); return }
    void readPublicProfile(username).then(profile => { if (active) setState({ loading: false, profile }) },
      cause => { if (active) setState({ loading: false, error: cause instanceof Error ? cause.message : 'This profile could not be loaded.' }) })
    return () => { active = false }
  }, [username])
  if (state.loading) return <p role="status">Opening public profile…</p>
  if (state.error) return <section className="card empty"><h1>Profile unavailable</h1><p>{state.error}</p><Link className="button secondary" to="/leaderboard">Back to leaderboard</Link></section>
  if (!state.profile) return <section className="card empty">
    <Globe2 size={26} aria-hidden="true" />
    <h1>Profile not available</h1>
    <p>This profile is private, moderated or does not exist. Only the learner can change that.</p>
    <Link className="button primary" to="/leaderboard">Browse the leaderboard</Link>
  </section>
  const profile = state.profile
  return <div className="page-enter" style={{ maxWidth: 860, margin: '0 auto' }}>
    <Link className="text-link" to="/leaderboard"><ArrowLeft size={14} aria-hidden="true" /> Leaderboard</Link>
    <header className="public-profile-head" style={{ marginTop: 12 }}>
      <Avatar name={profile.displayName || profile.username} avatarKey={profile.avatarKey}
        avatarPath={profile.avatarPath} avatarUpdatedAt={profile.avatarUpdatedAt} size="lg" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <h1>{profile.displayName || `@${profile.username}`}</h1>
        <p className="muted" style={{ margin: '2px 0' }}><span className="gamify-handle">@{profile.username}</span> · Level {profile.level} {levelTitle(profile.level)}</p>
        <p className="muted" style={{ margin: 0, fontSize: 11.5 }}>Learning since {new Date(profile.joinedAt).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</p>
      </div>
      <span className="gamify-level-badge"><Trophy size={13} aria-hidden="true" /> {profile.xp.toLocaleString('en-IN')} verified XP</span>
    </header>
    <div className="public-profile-stats">
      <div className="public-profile-stat"><strong>{profile.xp.toLocaleString('en-IN')}</strong><small>Verified lifetime XP</small></div>
      <div className="public-profile-stat"><strong>L{profile.level}</strong><small>{levelTitle(profile.level)}</small></div>
      {profile.streak && <>
        <div className="public-profile-stat"><strong>{profile.streak.current}</strong><small>Current streak</small></div>
        <div className="public-profile-stat"><strong>{profile.streak.longest}</strong><small>Longest streak</small></div>
      </>}
      {profile.stats && <>
        <div className="public-profile-stat"><strong>{profile.stats.cCorrect}</strong><small>C questions correct</small></div>
        <div className="public-profile-stat"><strong>{profile.stats.pythonCorrect}</strong><small>Python questions correct</small></div>
      </>}
    </div>
    <section style={{ marginTop: 18 }} aria-labelledby="public-achievements">
      <div className="panel-head"><h2 id="public-achievements"><Award size={15} aria-hidden="true" /> Public achievements</h2><span className="mono-figure">{profile.achievements.length}</span></div>
      {profile.achievements.length === 0 ? <p className="muted">No achievements unlocked yet.</p> : <div className="achievement-grid">
        {profile.achievements.map(id => {
          const definition = ACHIEVEMENT_BY_ID.get(id)
          return <div className="achievement-card is-unlocked" key={id}>
            <span className="achievement-icon"><AchievementIcon icon={definition?.icon ?? 'trophy'} /></span>
            <span className="achievement-copy"><strong>{definition?.title ?? id}</strong><p>{definition?.description}</p></span>
          </div>
        })}
      </div>}
    </section>
    <p className="muted" style={{ marginTop: 16, fontSize: 11.5 }}>
      Public profiles show your display name, username and approved statistics. Email addresses, account IDs and private quiz history are never published.
    </p>
  </div>
}

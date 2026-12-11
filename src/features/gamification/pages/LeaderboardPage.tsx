import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CalendarClock, ChevronDown, Globe2, Info, Trophy, UserRound, Users } from 'lucide-react'
import { Modal } from '../../../components/ui'
import { useAccount } from '../../../services/cloud/account'
import { useGamification, useGamificationData } from '../../../stores/gamification'
import {
  readLeaderboard, readMyRank, type Leaderboard, type LeaderboardLanguage, type LeaderboardPeriod, type MyRank,
} from '../api'
import { COMPETITION_TIME_ZONE_LABEL, addDays, countdown, istMidnight, monthLabel, weekLabel } from '../engine/time'
import { levelTitle } from '../engine/levels'
import { Avatar, RankMedal } from '../components/Bits'
import { ProfileForm } from '../components/ProfileForm'
import '../gamification.css'

const periods: { id: LeaderboardPeriod; label: string }[] = [
  { id: 'weekly', label: 'Weekly' }, { id: 'monthly', label: 'Monthly' }, { id: 'all', label: 'All time' },
]
const languages: { id: LeaderboardLanguage; label: string }[] = [
  { id: 'overall', label: 'Overall' }, { id: 'c', label: 'C' }, { id: 'python', label: 'Python' },
]
const pageSize = 25

export default function LeaderboardPage() {
  const user = useAccount(state => state.user)
  const { status } = useGamificationData()
  const profile = useGamification(state => state.profile)
  const applyProfile = useGamification(state => state.applyProfile)
  const refresh = useGamification(state => state.refresh)
  const [period, setPeriod] = useState<LeaderboardPeriod>('weekly')
  const [language, setLanguage] = useState<LeaderboardLanguage>('overall')
  const [board, setBoard] = useState<Leaderboard>()
  const [rank, setRank] = useState<MyRank>()
  const [offset, setOffset] = useState(0)
  const [loading, setLoading] = useState(true)
  const [more, setMore] = useState(false)
  const [error, setError] = useState('')
  const [joining, setJoining] = useState(false)
  const [reload, setReload] = useState(0)
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true); setError('')
    void Promise.all([
      readLeaderboard(period, language, pageSize, 0),
      user ? readMyRank(period, language).catch(() => undefined) : Promise.resolve(undefined),
    ]).then(([page, own]) => {
      if (!active) return
      setBoard(page); setRank(own); setOffset(0)
    }, cause => { if (active) setError(cause instanceof Error ? cause.message : 'The leaderboard could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [period, language, user, reload])

  async function loadMore() {
    if (!board?.hasMore || more) return
    setMore(true)
    try {
      const page = await readLeaderboard(period, language, pageSize, offset + pageSize)
      setBoard(current => current ? {
        ...current, entries: [...current.entries, ...page.entries], hasMore: page.hasMore, total: page.total,
      } : page)
      setOffset(value => value + pageSize)
    } catch { setError('More learners could not be loaded. Try again.') }
    finally { setMore(false) }
  }

  const podium = useMemo(() => (board?.entries ?? []).filter(entry => entry.rank <= 3).slice(0, 3), [board])
  const heading = board?.period === 'monthly' && board.start ? monthLabel(board.start)
    : board?.period === 'weekly' && board.start ? weekLabel(board.start) : 'Every verified answer'
  const endTarget = board?.end ? istMidnight(addDays(board.end, 1)) : null
  const remaining = endTarget ? countdown(endTarget, now) : null
  const me = rank?.username ? board?.entries.find(entry => entry.username === rank.username) : undefined

  return <div className="page-enter">
    <header className="page-heading">
      <span className="eyebrow accent-text"><Trophy size={13} aria-hidden="true" /> LEADERBOARD</span>
      <h1>Learn, earn and compete</h1>
      <p>Rankings use verified XP earned through server-checked practice. Weekly and monthly boards reset by time period; lifetime XP is never removed.</p>
    </header>
    <div className="leaderboard-toolbar">
      <div className="segmented" role="group" aria-label="Competition period">
        {periods.map(item => <button key={item.id} type="button" aria-pressed={period === item.id} onClick={() => setPeriod(item.id)}>{item.label}</button>)}
      </div>
      <div className="segmented" role="group" aria-label="Programming language">
        {languages.map(item => <button key={item.id} type="button" aria-pressed={language === item.id} onClick={() => setLanguage(item.id)}>{item.label}</button>)}
      </div>
    </div>
    <div className="leaderboard-toolbar">
      <span className="leaderboard-note"><CalendarClock size={13} aria-hidden="true" /> {heading}{remaining ? ` · ends in ${remaining.label}` : ' · no reset'}</span>
      <span className="leaderboard-note"><Globe2 size={13} aria-hidden="true" /> Competition time: {COMPETITION_TIME_ZONE_LABEL}. Weeks start Monday 00:00 IST.</span>
    </div>
    {error && <p role="alert" className="error-text">{error} <button className="button quiet" onClick={() => setReload(value => value + 1)}>Retry</button></p>}
    {loading && !board ? <p role="status">Loading rankings…</p> : board && <>
      {podium.length > 0 && <div className="podium" aria-label="Top learners">
        {podium.map(entry => <div key={`${entry.rank}-${entry.username}`} className={`podium-card rank-${entry.rank}`}>
          <RankMedal rank={entry.rank} />
          <Avatar name={entry.displayName || entry.username} avatarKey={entry.avatarKey} />
          <strong title={`@${entry.username}`}>@{entry.username}</strong>
          <span>{entry.xp.toLocaleString('en-IN')} XP · L{entry.level}</span>
        </div>)}
      </div>}
      {board.entries.length === 0 ? <section className="card empty">
        <Users size={26} aria-hidden="true" />
        <h2>No ranked learners yet</h2>
        <p>Be the first to earn verified XP this period. Rankings appear automatically as students practise.</p>
        {!user && <Link className="button primary" to="/sign-up">Create an account</Link>}
      </section> : <ol className="leaderboard-list">
        {board.entries.map(entry => <li key={`${entry.rank}-${entry.username}`} className={`leaderboard-row${entry.username === rank?.username ? ' is-me' : ''}`}>
          <RankMedal rank={entry.rank} />
          <Avatar name={entry.displayName || entry.username} avatarKey={entry.avatarKey} />
          <span className="leaderboard-row-copy">
            <strong>@{entry.username}{entry.username === rank?.username ? ' · you' : ''}</strong>
            <small>{entry.displayName || 'Learner'} · Level {entry.level} {levelTitle(entry.level)}</small>
          </span>
          <span className="leaderboard-row-xp">{entry.xp.toLocaleString('en-IN')} XP</span>
        </li>)}
      </ol>}
      {board.hasMore && <div className="panel-actions"><button className="button secondary" disabled={more} onClick={() => void loadMore()}>
        <ChevronDown size={15} /> {more ? 'Loading…' : `Load more (${board.total - board.entries.length} remaining)`}
      </button></div>}
    </>}

    {user ? <div className="personal-rank-card">
      <UserRound size={18} aria-hidden="true" />
      <span className="grow">
        <strong>{rank?.participating ? (rank.rank ? `Your rank: #${rank.rank}` : 'Your rank: unranked') : 'You are not on the leaderboard'}</strong>
        <span>{rank?.participating ? `${rank.xp.toLocaleString('en-IN')} XP this period${me ? '' : ' · outside this page'}` : profile ? 'Join with your existing username. Private learning progress is never affected.' : 'Create a username to join.'}</span>
      </span>
      {rank?.participating ? <Link className="button secondary" to="/account">Manage</Link>
        : <button className="button primary" onClick={() => setJoining(true)} disabled={status === 'loading'}>
          {profile ? 'Join leaderboard' : 'Create username'} <ArrowRight size={15} />
        </button>}
    </div> : <div className="personal-rank-card">
      <Info size={18} aria-hidden="true" />
      <span className="grow"><strong>You can view rankings as a guest</strong><span>Sign in to earn verified XP and appear here.</span></span>
      <Link className="button primary" to="/sign-in">Sign in</Link>
    </div>}
    {joining && <Modal title={profile ? 'Join the leaderboard' : 'Create your username'} close={() => setJoining(false)}>
      <ProfileForm mode={profile ? 'editor' : 'onboarding'} profile={profile}
        onCancel={() => setJoining(false)}
        onSaved={value => { applyProfile(value); setJoining(false); void refresh(); setReload(value => value + 1) }} />
    </Modal>}
  </div>
}

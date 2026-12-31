import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, History, Zap } from 'lucide-react'
import { Illustration } from '../../../components/Illustration'
import { useAccount } from '../../../services/cloud/account'
import { resolveCourse } from '../../../data/curriculum'
import { readXpHistory, type XpHistory } from '../api'
import { rewardLabel } from '../engine/rewards'
import { Avatar } from '../components/Bits'
import { useGamification } from '../../../stores/gamification'
import '../gamification.css'

function istTime(value: string) {
  return new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
}

function courseShort(id?: string | null) {
  if (!id || id === 'all') return ''
  return resolveCourse(id).name.replace(' Programming', '')
}

export default function XpHistoryPage() {
  const user = useAccount(state => state.user)
  const profile = useGamification(state => state.profile)
  const [history, setHistory] = useState<XpHistory>()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [language, setLanguage] = useState('all')
  // Options come from the entries that actually exist, so Java appears as soon
  // as a Java reward is loaded instead of being a hard-coded guess.
  const availableLanguages = useMemo(() => [...new Set((history?.entries ?? [])
    .flatMap(entry => entry.type === 'question' && entry.language ? [entry.language] : []))], [history])
  const visibleEntries = history?.entries.filter(entry => language === 'all' || entry.language === language) ?? []

  useEffect(() => {
    if (!user) return
    let active = true
    setLoading(true)
    void readXpHistory(20, 0).then(page => { if (active) setHistory(page) },
      cause => { if (active) setError(cause instanceof Error ? cause.message : 'XP history could not be loaded.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [user])

  if (!user) return <section className="card empty">
    <History size={26} aria-hidden="true" /><h1>XP history</h1>
    <p>Sign in to see the verified rewards on your account.</p>
    <Link className="button primary" to="/sign-in">Sign in <ArrowRight size={16} /></Link>
  </section>

  async function loadMore() {
    if (!history?.hasMore || loading) return
    setLoading(true)
    try {
      const page = await readXpHistory(20, history.entries.length)
      setHistory({ ...page, entries: [...history.entries, ...page.entries] })
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'More history could not be loaded.') }
    finally { setLoading(false) }
  }

  return <div className="page-enter">
    <header className="page-heading with-art">
      <div>
        <span className="eyebrow accent-text"><Zap size={13} aria-hidden="true" /> VERIFIED XP</span>
        <h1>Your XP history</h1>
        <p>Only server-verified rewards appear here. Times use {profile ? 'the competition time zone' : 'IST (Asia/Kolkata)'}.</p>
      </div>
      <Illustration name="trophy" size={104} />
    </header>
    {error && <p role="alert" className="error-text">{error}</p>}
    {!history && loading && <p role="status">Loading XP history…</p>}
    {history && (history.entries.length === 0 ? <section className="card empty">
      <Zap size={26} aria-hidden="true" /><h2>No verified XP yet</h2>
      <p>Answer questions in a registered course while signed in. Rewards are verified by the server and appear here.</p>
      <Link className="button primary" to="/learn">Start learning</Link>
    </section> : <>
      {availableLanguages.length > 1 && <div className="segmented xp-language-filter" role="group" aria-label="Filter XP history by programming language">
        <button type="button" aria-pressed={language === 'all'} onClick={() => setLanguage('all')}>All</button>
        {availableLanguages.map(id => <button key={id} type="button" aria-pressed={language === id} onClick={() => setLanguage(id)}>{courseShort(id)}</button>)}
      </div>}
      {language !== 'all' && <p className="muted xp-filter-note">Showing {courseShort(language)} rewards in the history loaded so far{history.hasMore ? '. Load more to include older entries.' : '.'}</p>}
      {!visibleEntries.length && <p className="muted" role="status">No {courseShort(language)} rewards are loaded on this page. Load more history or choose All.</p>}
      <ul className="data-list" aria-label="XP transactions">
        {visibleEntries.map(entry => <li key={entry.id}>
          <Avatar name={profile?.username ?? 'You'} avatarKey={profile?.avatarKey}
            avatarPath={profile?.avatarPath} avatarUpdatedAt={profile?.avatarUpdatedAt} />
          <span className="grow">
            <strong>{entry.type === 'question' ? `${courseShort(entry.language)} correct answer` : entry.detail || rewardLabel(entry.type, entry.points)}</strong>
            <span className="muted">{istTime(entry.at)}{entry.questionId ? ` · ${entry.questionId}` : ''}</span>
          </span>
          <span className={`status-badge ${entry.points >= 0 ? 'ok' : 'bad'}`}>{entry.points >= 0 ? '+' : ''}{entry.points} XP</span>
        </li>)}
      </ul>
      {history.hasMore && <div className="panel-actions"><button className="button secondary" disabled={loading} onClick={() => void loadMore()}>{loading ? 'Loading…' : 'Load more'}</button></div>}
    </>)}
    <div className="panel-actions" style={{ marginTop: 14 }}>
      <Link className="button secondary" to="/achievements">Achievements</Link>
      <Link className="button quiet" to="/account">Profile</Link>
    </div>
  </div>
}

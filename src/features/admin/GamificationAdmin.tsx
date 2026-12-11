import { useEffect, useState } from 'react'
import { Ban, Minus, Plus, RotateCcw, Search, ShieldCheck, ShieldOff, Trophy } from 'lucide-react'
import { Modal } from '../../components/ui'
import { studioClient } from '../../services/cloud/client'
import { ACHIEVEMENTS } from '../gamification/engine/achievements'
import { AchievementIcon } from '../gamification/components/Bits'
import { addDays, istDate, weekStart } from '../gamification/engine/time'

interface AdminEntry {
  userId: string; username: string; displayName: string | null; avatarKey: string
  periodXp: number; lifetimeXp: number; level: number; leaderboardEnabled: boolean
  publicProfileEnabled: boolean; moderationStatus: string; createdAt: string
}
interface AuditEntry {
  id: number; action: string; reason: string; at: string; actor: string | null
  target: string | null; previous: unknown; resulting: unknown
}
type Period = 'weekly' | 'monthly' | 'all'
type Language = 'overall' | 'c' | 'python'
type Dialog = { action: 'hide' | 'suspend' | 'restore' | 'adjust'; entry: AdminEntry }

async function call<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await (await studioClient()).rpc(name as never, args as never)
  if (error) throw new Error(error.message)
  return data as T
}

const errorText = (cause: unknown) => cause instanceof Error ? cause.message : 'The moderation request failed.'

/** Studio-only moderation. Every mutation is authorized and audited server-side. */
export default function GamificationAdmin() {
  const [period, setPeriod] = useState<Period>('weekly')
  const [language, setLanguage] = useState<Language>('overall')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [entries, setEntries] = useState<AdminEntry[]>([])
  const [total, setTotal] = useState(0)
  const [audit, setAudit] = useState<AuditEntry[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [dialog, setDialog] = useState<Dialog>()
  const [reason, setReason] = useState('')
  const [points, setPoints] = useState('')
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 350)
    return () => clearTimeout(timer)
  }, [search])

  useEffect(() => {
    let active = true
    setLoading(true); setError('')
    void Promise.all([
      call<{ entries: AdminEntry[]; total: number }>('kidquill_admin_leaderboard', {
        p_period: period, p_language: language, p_search: query, p_limit: 50, p_offset: 0,
      }),
      call<AuditEntry[]>('kidquill_admin_audit', { p_limit: 15 }),
    ]).then(([board, log]) => {
      if (!active) return
      setEntries(board.entries); setTotal(board.total); setAudit(log)
    }, cause => { if (active) setError(errorText(cause)) }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [period, language, query, reload])

  function open(action: Dialog['action'], entry: AdminEntry) {
    setDialog({ action, entry }); setReason(''); setPoints('')
    setError(''); setNotice('')
  }

  async function submit() {
    if (!dialog || busy) return
    setBusy(true); setError(''); setNotice('')
    try {
      if (dialog.action === 'adjust') {
        const value = Number(points)
        if (!Number.isInteger(value) || value === 0) throw new Error('Enter a non-zero whole number of XP.')
        const result = await call<{ previousXp: number; resultingXp: number }>('kidquill_admin_adjust_xp', {
          p_target: dialog.entry.userId, p_points: value, p_reason: reason,
        })
        setNotice(`Adjusted @${dialog.entry.username}: ${result.previousXp} → ${result.resultingXp} XP.`)
      } else {
        const result = await call<{ moderationStatus: string }>('kidquill_admin_moderate', {
          p_target: dialog.entry.userId, p_action: dialog.action, p_reason: reason,
        })
        setNotice(`@${dialog.entry.username} is now ${result.moderationStatus}.`)
      }
      setDialog(undefined)
      setReload(value => value + 1)
    } catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }

  async function finalizeWeek() {
    setBusy(true); setError(''); setNotice('')
    try {
      const week = addDays(weekStart(istDate()), -7)
      const result = await call<{ alreadyFinalized: boolean; ranking: { username: string }[] }>('kidquill_finalize_weekly', { p_week_start: week })
      setNotice(result.alreadyFinalized ? `Week ${week} was already finalized.` : `Week ${week} finalized. Champion: ${result.ranking[0]?.username ?? 'no participants'}.`)
      setReload(value => value + 1)
    } catch (cause) { setError(errorText(cause)) }
    finally { setBusy(false) }
  }

  return <div style={{ display: 'grid', gap: 14 }}>
    <section className="studio-panel card" aria-labelledby="admin-gamify-title">
      <div className="studio-panel-head">
        <div><h2 id="admin-gamify-title"><Trophy size={18} aria-hidden="true" /> Leaderboard participants</h2>
          <p className="muted">Search, review and moderate public learner identities. XP corrections are audited and never overwrite history.</p></div>
        <button className="button secondary" disabled={busy} onClick={() => void finalizeWeek()}><ShieldCheck size={14} /> Finalize last week</button>
      </div>
      <div className="leaderboard-toolbar">
        <div className="segmented" role="group" aria-label="Period">
          {(['weekly', 'monthly', 'all'] as Period[]).map(value => <button key={value} type="button" aria-pressed={period === value} onClick={() => setPeriod(value)}>{value === 'all' ? 'All time' : value[0].toUpperCase() + value.slice(1)}</button>)}
        </div>
        <div className="segmented" role="group" aria-label="Course">
          {(['overall', 'c', 'python'] as Language[]).map(value => <button key={value} type="button" aria-pressed={language === value} onClick={() => setLanguage(value)}>{value === 'overall' ? 'Overall' : value === 'c' ? 'C' : 'Python'}</button>)}
        </div>
        <label className="studio-search" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <Search size={14} aria-hidden="true" />
          <input type="search" value={search} maxLength={40} placeholder="Search username" aria-label="Search usernames" onChange={event => setSearch(event.target.value)} />
        </label>
      </div>
      {error && <p role="alert" className="error-text">{error}</p>}
      {notice && <p role="status" className="ok-text">{notice}</p>}
      {loading ? <p role="status">Loading participants…</p> : entries.length === 0 ? <p className="muted">No participants match this filter.</p> : <div className="table-scroll">
        <table className="admin-gamify-table">
          <thead><tr><th scope="col">Learner</th><th scope="col">Level</th><th scope="col">Period XP</th><th scope="col">Lifetime</th><th scope="col">Visibility</th><th scope="col">Actions</th></tr></thead>
          <tbody>{entries.map(entry => <tr key={entry.userId}>
            <th scope="row">@{entry.username}<br /><span className="muted" style={{ fontWeight: 400 }}>{entry.displayName ?? 'No display name'}</span></th>
            <td className="mono-figure">L{entry.level}</td>
            <td className="mono-figure">{entry.periodXp.toLocaleString('en-IN')}</td>
            <td className="mono-figure">{entry.lifetimeXp.toLocaleString('en-IN')}</td>
            <td><span className={`status-badge ${entry.moderationStatus === 'active' ? entry.leaderboardEnabled ? 'ok' : 'warn' : 'bad'}`}>
              {entry.moderationStatus === 'active' ? entry.leaderboardEnabled ? 'Ranked' : 'Private' : entry.moderationStatus}
            </span>{entry.publicProfileEnabled && <><br /><span className="muted" style={{ fontSize: 10.5 }}>Public profile</span></>}</td>
            <td><div className="admin-gamify-actions">
              <button className="button quiet" onClick={() => open('hide', entry)}><ShieldOff size={12} /> Hide</button>
              <button className="button quiet" onClick={() => open('suspend', entry)}><Ban size={12} /> Suspend</button>
              <button className="button quiet" onClick={() => open('restore', entry)}><RotateCcw size={12} /> Restore</button>
              <button className="button quiet" onClick={() => open('adjust', entry)}><Plus size={12} /> XP</button>
            </div></td>
          </tr>)}</tbody>
        </table>
        <p className="muted" style={{ fontSize: 11 }}>{entries.length} of {total} participants shown.</p>
      </div>}
    </section>
    <div className="admin-gamify-grid">
      <section className="studio-panel card" aria-labelledby="moderation-audit">
        <div className="studio-panel-head"><div><h2 id="moderation-audit">Moderation audit</h2><p className="muted">Every hide, suspend, restore and XP correction records actor, reason and before/after values.</p></div></div>
        {audit.length === 0 ? <p className="muted">No moderation actions yet.</p> : <ul className="admin-audit">
          {audit.map(item => <li key={item.id}>
            <strong>{item.action} · @{item.target ?? 'unknown'}</strong>
            <span className="muted">{item.reason} · {new Date(item.at).toLocaleString('en-IN')} · by @{item.actor ?? 'system'}</span>
          </li>)}
        </ul>}
      </section>
      <section className="studio-panel card" aria-labelledby="achievement-definitions">
        <div className="studio-panel-head"><div><h2 id="achievement-definitions">Achievement definitions</h2><p className="muted">Versioned rules seeded by the gamification migration.</p></div></div>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 6 }}>
          {ACHIEVEMENTS.map(item => <li key={item.id} style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12 }}>
            <span className="achievement-icon" style={{ width: 28, height: 28 }}><AchievementIcon icon={item.icon} size={14} /></span>
            <span><strong>{item.title}</strong><br /><span className="muted">{item.description}</span></span>
          </li>)}
        </ul>
      </section>
    </div>
    {dialog && <Modal title={`${dialog.action === 'adjust' ? 'Adjust XP for' : dialog.action === 'hide' ? 'Hide' : dialog.action === 'suspend' ? 'Suspend' : 'Restore'} @${dialog.entry.username}`}
      close={() => { if (!busy) setDialog(undefined) }}>
      {dialog.action === 'adjust' && <label className="account-form">XP adjustment
        <input value={points} inputMode="numeric" placeholder="e.g. 25 or -10" onChange={event => setPoints(event.target.value)} />
        <span className="muted" style={{ fontSize: 11 }}>Positive adds XP, negative subtracts. This creates an audited ledger event; existing rewards are never rewritten.</span>
      </label>}
      <label className="account-form">Reason
        <textarea value={reason} maxLength={500} rows={3} placeholder="Explain the decision (at least 12 characters)" onChange={event => setReason(event.target.value)} />
      </label>
      {dialog.action === 'suspend' && <p className="muted">Suspension removes the learner from public rankings until an administrator restores them.</p>}
      {error && <p role="alert" className="error-text">{error}</p>}
      <div className="dialog-actions">
        <button className="button secondary" disabled={busy} onClick={() => setDialog(undefined)}>Cancel</button>
        <button className="button primary" disabled={busy || reason.trim().length < 12 || (dialog.action === 'adjust' && !points.trim())}
          onClick={() => void submit()}>{busy ? 'Saving…' : dialog.action === 'adjust' ? <><Minus size={12} /> Apply adjustment</> : 'Confirm'}</button>
      </div>
    </Modal>}
  </div>
}

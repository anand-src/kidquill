import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { cloudConfig } from '../../services/cloud/config'
import { readLeaderboard, type LeaderboardEntry } from '../gamification/api'
import { Avatar } from '../gamification/components/Bits'
import '../gamification/gamification.css'

let weekly: { until: number; request: Promise<LeaderboardEntry[]> } | undefined
function loadWeekly() {
  if (cloudConfig.state !== 'configured' || !navigator.onLine) return Promise.reject()
  if (!weekly || weekly.until < Date.now()) {
    weekly = {
      until: Date.now() + 60_000,
      request: readLeaderboard('weekly', 'overall', 3).then(board => board.entries.slice(0, 3))
        .catch(error => { weekly = undefined; throw error }),
    }
  }
  return weekly.request
}

export default function WeeklyPreview() {
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>()
  useEffect(() => {
    let mounted = true
    const refresh = () => void loadWeekly().then(rows => { if (mounted) setEntries(rows) })
      .catch(() => { if (mounted) setEntries(null) })
    refresh()
    window.addEventListener('online', refresh)
    return () => { mounted = false; window.removeEventListener('online', refresh) }
  }, [])
  if (entries === undefined) return <p role="status">Loading rankings…</p>
  if (!entries) return <p className="muted">Weekly rankings are unavailable right now.</p>
  if (!entries.length) return <p className="muted">No ranked participants this week yet.</p>
  return <ul className="data-list weekly-preview-list">{entries.map(entry => <li key={entry.username}>
    <span className="mono-figure">#{entry.rank}</span>
    <Avatar name={entry.username} avatarKey={entry.avatarKey} />
    <Link className="grow text-link" to={`/u/${entry.username}`}>@{entry.username}</Link>
    <span className="mono-figure">{entry.xp} XP</span>
  </li>)}</ul>
}

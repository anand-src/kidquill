import { useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import {
  Braces, Calendar, Code, Flame, Footprints, Gem, Languages, Medal, Shield, Sparkles,
  Target, Terminal, TrendingUp, Trophy, Zap, type LucideIcon,
} from 'lucide-react'
import { avatarOption, initials } from '../engine/profile'
import { avatarUrl } from '../avatar'
import { levelProgress } from '../engine/levels'

export function Avatar({ name, email, avatarKey, avatarPath, avatarUpdatedAt, size, className = '' }: {
  name?: string | null; email?: string | null; avatarKey?: string | null
  avatarPath?: string | null; avatarUpdatedAt?: string | null; size?: 'lg'; className?: string
}) {
  const option = avatarOption(avatarKey)
  const [failed, setFailed] = useState(false)
  const photo = failed ? undefined : avatarUrl(avatarPath, avatarUpdatedAt)
  return <span className={`avatar avatar-tone-${option.tone} ${size === 'lg' ? 'avatar-lg' : ''} ${className}`.trim()}
    aria-hidden="true">{photo ? <img src={photo} alt="" onError={() => setFailed(true)} /> : initials(name, email)}</span>
}

const achievementIcons: Record<string, LucideIcon> = {
  footprints: Footprints, zap: Zap, 'trending-up': TrendingUp, code: Code, calendar: Calendar,
  flame: Flame, medal: Medal, shield: Shield, sparkles: Sparkles, gem: Gem, terminal: Terminal,
  braces: Braces, target: Target, trophy: Trophy, languages: Languages,
}

export function AchievementIcon({ icon, size = 18 }: { icon: string; size?: number }) {
  const Icon = achievementIcons[icon] ?? Trophy
  return <Icon size={size} aria-hidden="true" />
}

export function LevelMeter({ xp, compact = false }: { xp: number; compact?: boolean }) {
  const progress = levelProgress(xp)
  return <div className="level-meter">
    <div className="level-meter-head">
      <strong>Level {progress.level} · {progress.title}</strong>
      <span>{progress.xp.toLocaleString('en-IN')} XP{compact ? '' : ` · ${progress.xpRemaining.toLocaleString('en-IN')} to next`}</span>
    </div>
    <div className="level-track" role="progressbar" aria-label={`Level ${progress.level} progress`}
      aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}>
      <span className="level-fill" style={{ width: `${progress.percent}%` }} />
    </div>
    {!compact && <span className="muted" style={{ fontSize: 11 }}>{progress.xpIntoLevel.toLocaleString('en-IN')} of {progress.span.toLocaleString('en-IN')} XP in this level</span>}
  </div>
}

export function Metric({ tone, icon, value, label }: { tone: 'xp' | 'streak' | 'rank' | 'goal'; icon: ReactNode; value: ReactNode; label: string }) {
  return <div className={`gamify-metric is-${tone}`}>
    <span className="gamify-metric-icon" aria-hidden="true">{icon}</span>
    <span className="gamify-metric-copy"><strong>{value}</strong><small>{label}</small></span>
  </div>
}

export function GoalRing({ distinct, target }: { distinct: number; target: number }) {
  const percent = Math.min(100, Math.round(distinct / target * 100))
  return <span className="goal-ring" style={{ '--goal': percent } as CSSProperties} aria-hidden="true">
    <span>{Math.min(distinct, target)}/{target}</span>
  </span>
}

export function StreakCalendar({ days }: { days: { date: string; completed: boolean }[] }) {
  const today = days.at(-1)?.date
  return <div className="streak-calendar" role="list" aria-label="Seven-day streak calendar">
    {days.map(day => <span key={day.date} role="listitem" className={`streak-day${day.completed ? ' is-done' : ''}${day.date === today ? ' is-today' : ''}`}
      aria-label={`${day.date}: ${day.completed ? 'goal completed' : 'no completed goal'}`}>
      <strong>{new Date(`${day.date}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' })}</strong>
      {day.completed ? 'Done' : '—'}
    </span>)}
  </div>
}

export function RankMedal({ rank }: { rank: number }) {
  return <span className={`rank-medal rank-${rank <= 3 ? rank : 'plain'}`} aria-label={`Rank ${rank}`}>{rank}</span>
}

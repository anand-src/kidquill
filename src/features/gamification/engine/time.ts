/**
 * Competition time. Asia/Kolkata is UTC+5:30 with no daylight saving, so the
 * boundaries are exact arithmetic rather than a locale-dependent guess. The
 * server computes the authoritative date; this module mirrors it for display.
 */
export const COMPETITION_TIME_ZONE = 'Asia/Kolkata'
export const COMPETITION_TIME_ZONE_LABEL = 'IST (Asia/Kolkata)'
const IST_OFFSET_MS = 5.5 * 3_600_000
const DAY_MS = 86_400_000

export type Period = 'weekly' | 'monthly' | 'all'

export function istDate(now: number | Date = Date.now()): string {
  const ms = typeof now === 'number' ? now : now.getTime()
  return new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10)
}

/** UTC instant of 00:00 IST on a calendar date. */
export function istMidnight(date: string): number {
  const [year, month, day] = date.split('-').map(Number)
  return Date.UTC(year, month - 1, day) - IST_OFFSET_MS
}

function shift(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
}

export function addDays(date: string, days: number): string {
  return shift(date, days)
}

/** Monday is the first day of the weekly competition. */
export function weekStart(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay()
  return shift(date, -((weekday + 6) % 7))
}

export function monthStart(date: string): string {
  return `${date.slice(0, 7)}-01`
}

export function nextMonthStart(date: string): string {
  const [year, month] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 10)
}

export interface PeriodBounds {
  /** Inclusive first competition date, or null for all time. */
  start: string | null
  /** Exclusive end date, or null for all time. */
  end: string | null
  startAt: number | null
  endAt: number | null
  label: string
}

export function periodBounds(period: Period, now: number | Date = Date.now()): PeriodBounds {
  const today = istDate(now)
  if (period === 'all') return { start: null, end: null, startAt: null, endAt: null, label: 'All time' }
  if (period === 'monthly') {
    const start = monthStart(today)
    const end = nextMonthStart(today)
    return { start, end, startAt: istMidnight(start), endAt: istMidnight(end), label: monthLabel(start) }
  }
  const start = weekStart(today)
  const end = addDays(start, 7)
  return { start, end, startAt: istMidnight(start), endAt: istMidnight(end), label: weekLabel(start) }
}

export function weekLabel(start: string): string {
  return `${shortDate(start)} – ${shortDate(addDays(start, 6))}`
}

export function monthLabel(start: string): string {
  const [year, month] = start.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function shortDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

/** Whole days between two competition dates (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((istMidnight(b) - istMidnight(a)) / DAY_MS)
}

/**
 * Current streak counts back from today (or yesterday, before today's goal is
 * complete), longest streak is preserved across gaps.
 */
export function streakFromDates(qualifyingDates: readonly string[], today: string): { current: number; longest: number; activeToday: boolean } {
  const unique = [...new Set(qualifyingDates)].sort()
  let longest = 0
  let run = 0
  let previous: string | null = null
  for (const date of unique) {
    run = previous && daysBetween(previous, date) === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
    previous = date
  }
  const set = new Set(unique)
  const activeToday = set.has(today)
  let current = 0
  let cursor = activeToday ? today : addDays(today, -1)
  while (set.has(cursor)) { current += 1; cursor = addDays(cursor, -1) }
  return { current, longest, activeToday }
}

export function countdown(target: number, now = Date.now()): { days: number; hours: number; minutes: number; seconds: number; label: string } {
  const total = Math.max(0, Math.floor((target - now) / 1000))
  const days = Math.floor(total / 86_400)
  const hours = Math.floor(total % 86_400 / 3_600)
  const minutes = Math.floor(total % 3_600 / 60)
  const seconds = total % 60
  const label = days > 0 ? `${days}d ${hours}h ${minutes}m` : hours > 0 ? `${hours}h ${minutes}m ${seconds}s` : `${minutes}m ${seconds}s`
  return { days, hours, minutes, seconds, label }
}

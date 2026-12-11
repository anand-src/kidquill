export interface LeaderboardEntry {
  userId?: string
  username: string
  displayName?: string | null
  avatarKey?: string | null
  xp: number
  level?: number
}

export interface RankedEntry extends LeaderboardEntry {
  rank: number
}

/**
 * Standard competition ranking: equal XP shares a rank (1, 1, 3). Ties are
 * displayed in a stable order that never exposes internal account UUIDs.
 */
export function assignRanks(entries: readonly LeaderboardEntry[]): RankedEntry[] {
  const sorted = [...entries].sort((a, b) => b.xp - a.xp || a.username.localeCompare(b.username, 'en'))
  let previousXp: number | null = null
  let previousRank = 0
  return sorted.map((entry, index) => {
    const rank = previousXp !== null && entry.xp === previousXp ? previousRank : index + 1
    previousXp = entry.xp
    previousRank = rank
    return { ...entry, rank }
  })
}

export function rankOf(entries: readonly LeaderboardEntry[], userId: string): RankedEntry | undefined {
  return assignRanks(entries).find(entry => entry.userId === userId)
}

export function topThree(entries: readonly RankedEntry[]): RankedEntry[] {
  return entries.filter(entry => entry.rank <= 3)
}

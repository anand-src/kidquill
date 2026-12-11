/**
 * Level progression is shared configuration: the database mirrors these exact
 * thresholds in kidquill_private.kq_level(). Bump LEVELS_VERSION whenever a
 * threshold changes so stored explanations can name the rule that applied.
 */
export const LEVELS_VERSION = 1

export interface LevelDefinition {
  level: number
  xp: number
  title: string
}

export const LEVEL_TITLES = [
  'New Learner', 'Beginner', 'Explorer', 'Apprentice', 'Problem Solver',
  'Programmer', 'Code Builder', 'Skilled Coder', 'Advanced Coder', 'Code Master',
] as const

/** Level N requires the XP at index N-1. Level 10 is the last fixed level. */
export const LEVEL_THRESHOLDS: readonly LevelDefinition[] = [
  0, 100, 250, 500, 1_000, 1_500, 2_200, 3_000, 4_000, 5_000,
].map((xp, index) => ({ level: index + 1, xp, title: LEVEL_TITLES[index] }))

/** After level 10, each additional level requires another 1,000 XP. */
export const XP_PER_LEVEL_AFTER_MASTER = 1_000

export function xpRequiredForLevel(level: number): number {
  if (!Number.isFinite(level) || level < 1) throw new Error('Level must be a positive integer')
  const whole = Math.floor(level)
  if (whole <= LEVEL_THRESHOLDS.length) return LEVEL_THRESHOLDS[whole - 1].xp
  return LEVEL_THRESHOLDS[LEVEL_THRESHOLDS.length - 1].xp + (whole - LEVEL_THRESHOLDS.length) * XP_PER_LEVEL_AFTER_MASTER
}

export function levelTitle(level: number): string {
  if (level <= 0) return LEVEL_TITLES[0]
  if (level <= LEVEL_TITLES.length) return LEVEL_TITLES[level - 1]
  return `Level ${level} Coder`
}

export function levelForXp(xp: number): number {
  const safe = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0))
  let level = 1
  while (safe >= xpRequiredForLevel(level + 1)) level += 1
  return level
}

export interface LevelProgress {
  level: number
  title: string
  xp: number
  currentLevelXp: number
  nextLevelXp: number
  xpIntoLevel: number
  /** XP between the current level floor and the next level. */
  span: number
  xpRemaining: number
  /** 0-100, clamped. A student at the highest reached level sees 0 remaining. */
  percent: number
}

export function levelProgress(xp: number): LevelProgress {
  const safe = Math.max(0, Math.floor(Number.isFinite(xp) ? xp : 0))
  const level = levelForXp(safe)
  const currentLevelXp = xpRequiredForLevel(level)
  const nextLevelXp = xpRequiredForLevel(level + 1)
  const span = nextLevelXp - currentLevelXp
  const xpIntoLevel = safe - currentLevelXp
  return {
    level,
    title: levelTitle(level),
    xp: safe,
    currentLevelXp,
    nextLevelXp,
    xpIntoLevel,
    span,
    xpRemaining: Math.max(0, nextLevelXp - safe),
    percent: span > 0 ? Math.min(100, Math.max(0, Math.round(xpIntoLevel / span * 100))) : 0,
  }
}

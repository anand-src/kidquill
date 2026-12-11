import { describe, expect, it } from 'vitest'
import {
  LEVELS_VERSION, levelForXp, levelProgress, levelTitle, xpRequiredForLevel,
} from '../../src/features/gamification/engine/levels'
import {
  addDays, countdown, istDate, istMidnight, monthStart, periodBounds, streakFromDates, weekStart,
} from '../../src/features/gamification/engine/time'
import {
  isValidUsername, normalizeUsername, publicIdentity, RESERVED_USERNAMES, usernameCooldownRemaining, usernameProblem,
} from '../../src/features/gamification/engine/username'
import { assignRanks, rankOf } from '../../src/features/gamification/engine/leaderboard'
import { ACHIEVEMENTS, achievementProgress } from '../../src/features/gamification/engine/achievements'
import { avatarOption, initials, isValidAvatar } from '../../src/features/gamification/engine/profile'
import { xpForDifficulty } from '../../src/features/gamification/engine/rewards'

describe('levels', () => {
  it('uses the versioned threshold table and keeps progressing after level 10', () => {
    expect(LEVELS_VERSION).toBe(1)
    expect([0, 99, 100, 249, 250, 499, 500, 999, 1000, 4999, 5000, 5999, 6000, 7000].map(levelForXp))
      .toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 9, 10, 10, 11, 12])
    expect(xpRequiredForLevel(10)).toBe(5000)
    expect(xpRequiredForLevel(11)).toBe(6000)
    expect(levelTitle(3)).toBe('Explorer')
    expect(levelTitle(12)).toBe('Level 12 Coder')
    expect(levelProgress(150).percent).toBeGreaterThanOrEqual(0)
    expect(levelProgress(150)).toMatchObject({ level: 2, xpIntoLevel: 50, span: 150, xpRemaining: 100 })
    expect(levelProgress(-20)).toMatchObject({ level: 1, xp: 0 })
  })
})

describe('competition time', () => {
  it('uses the fixed IST offset for dates and midnight instants', () => {
    expect(istDate(Date.parse('2026-12-11T18:29:59Z'))).toBe('2026-12-11')
    expect(istDate(Date.parse('2026-12-11T18:30:00Z'))).toBe('2026-12-12')
    expect(new Date(istMidnight('2026-12-11')).toISOString()).toBe('2026-12-10T18:30:00.000Z')
  })

  it('starts weeks on Monday and months on the first day', () => {
    expect(weekStart('2026-12-13')).toBe('2026-12-07')
    expect(weekStart('2026-12-14')).toBe('2026-12-14')
    expect(monthStart('2026-12-11')).toBe('2026-12-01')
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01')
    expect(periodBounds('weekly', Date.parse('2026-12-11T10:00:00Z'))).toMatchObject({ start: '2026-12-07', end: '2026-12-14' })
    expect(periodBounds('monthly', Date.parse('2026-12-11T10:00:00Z'))).toMatchObject({ start: '2026-12-01', end: '2027-01-01' })
    expect(periodBounds('all', Date.now())).toMatchObject({ start: null, end: null })
    expect(countdown(1_000_000, 0).label).toBe('16m 40s')
  })

  it('keeps yesterday active before today’s goal and preserves the longest streak', () => {
    expect(streakFromDates(['2026-12-09', '2026-12-10'], '2026-12-11')).toMatchObject({ current: 2, longest: 2, activeToday: false })
    expect(streakFromDates(['2026-12-09', '2026-12-10', '2026-12-11'], '2026-12-11')).toMatchObject({ current: 3, activeToday: true })
    expect(streakFromDates(['2026-11-01', '2026-11-02', '2026-11-03', '2026-12-11'], '2026-12-11')).toMatchObject({ current: 1, longest: 3 })
    expect(streakFromDates([], '2026-12-11')).toMatchObject({ current: 0, longest: 0 })
  })
})

describe('usernames', () => {
  it('accepts only lowercase letters, numbers and inner underscores', () => {
    expect(isValidUsername('anand_codes')).toBe(true)
    expect(isValidUsername('a1_')).toBe(true)
    for (const name of ['ab', '_anand', 'anand-codes', 'anand codes', 'a@b.com', 'x'.repeat(21), '']) {
      expect(isValidUsername(name), name).toBe(false)
    }
    expect(normalizeUsername('  Anand_CodeS ')).toBe('anand_codes')
    expect(publicIdentity('Anand_Codes')).toBe('@anand_codes')
    expect(RESERVED_USERNAMES.every(name => usernameProblem(name) !== null)).toBe(true)
    expect(usernameProblem('admin')).toMatch(/reserved/i)
  })

  it('reports the remaining server cooldown', () => {
    const changed = new Date('2026-12-01T00:00:00Z').toISOString()
    expect(usernameCooldownRemaining(changed, Date.parse('2026-12-10T00:00:00Z'))).toBe(21 * 86_400_000)
    expect(usernameCooldownRemaining(changed, Date.parse('2027-01-02T00:00:00Z'))).toBe(0)
    expect(usernameCooldownRemaining(null)).toBe(0)
  })
})

describe('leaderboard ranks', () => {
  it('shares ranks on equal XP and orders ties by username, never by UUID', () => {
    const ranked = assignRanks([
      { userId: 'z', username: 'zed', xp: 30 },
      { userId: 'a', username: 'amy', xp: 30 },
      { userId: 'm', username: 'max', xp: 50 },
      { userId: 'b', username: 'bob', xp: 10 },
    ])
    expect(ranked.map(entry => [entry.username, entry.rank])).toEqual([['max', 1], ['amy', 2], ['zed', 2], ['bob', 4]])
    expect(rankOf(ranked, 'a')?.rank).toBe(2)
  })
})

describe('content metadata', () => {
  it('maps difficulty to the documented XP rewards', () => {
    expect([xpForDifficulty('beginner'), xpForDifficulty('intermediate'), xpForDifficulty('advanced')]).toEqual([10, 15, 20])
  })

  it('keeps achievement definitions unique and progress bounded', () => {
    expect(new Set(ACHIEVEMENTS.map(item => item.id)).size).toBe(ACHIEVEMENTS.length)
    expect(achievementProgress('correct_10', 25)).toBe(10)
    expect(achievementProgress('streak_7', 5)).toBe(5)
    expect(achievementProgress('unknown', 5)).toBe(0)
  })

  it('falls back to a safe built-in avatar and readable initials', () => {
    expect(isValidAvatar('spark')).toBe(true)
    expect(isValidAvatar('<script>')).toBe(false)
    expect(avatarOption('missing').key).toBe('quill')
    expect(initials('Anand Sharma')).toBe('AS')
    expect(initials(null, 'anand@example.com')).toBe('AN')
    expect(initials()).toBe('KQ')
  })
})

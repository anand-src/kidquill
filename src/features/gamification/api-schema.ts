import { z } from 'zod'

// RPC response schemas. Loaded on demand by api.ts so validation code is not
// part of the startup bundle; every response is still parsed before use.
const optionalRank = z.number().int().positive().nullable()
export const profileSchema = z.object({
  username: z.string(), displayName: z.string().nullable(), avatarKey: z.string(),
  avatarPath: z.string().nullable().optional(), avatarUpdatedAt: z.string().nullable().optional(),
  avatarFolder: z.string().optional(),
  visibilityAcknowledgedAt: z.string().nullable().optional(),
  leaderboardEnabled: z.boolean(), publicProfileEnabled: z.boolean(),
  hideDisplayName: z.boolean(), hideStats: z.boolean(), moderationStatus: z.string(),
  usernameChangedAt: z.string().nullable(), cooldownSeconds: z.number().int().nonnegative(),
})
export type GamificationProfile = z.infer<typeof profileSchema>

export const myProfileSchema = z.object({ status: z.string(), profile: profileSchema.nullable() })
export const saveProfileSchema = z.object({ status: z.string(), profile: profileSchema.optional(), retryAfterSeconds: z.number().optional() })
export type SaveProfileResult = z.infer<typeof saveProfileSchema>

export const summarySchema = z.object({
  xp: z.number(), level: z.number().int().positive(), levelVersion: z.number(), nextLevelXp: z.number().nullable(),
  timeZone: z.string(),
  streak: z.object({
    current: z.number().int(), longest: z.number().int(), today: z.string(), goalCompleted: z.boolean(),
    distinct: z.number().int(), correct: z.number().int(), target: z.number().int(),
    last7: z.array(z.object({ date: z.string(), completed: z.boolean() })),
  }),
  ranks: z.object({ weekly: optionalRank, monthly: optionalRank, allTime: optionalRank, c: optionalRank, python: optionalRank }),
  achievements: z.object({ unlocked: z.number().int(), recent: z.array(z.object({ id: z.string(), unlockedAt: z.string() })) }),
  week: z.object({ start: z.string(), end: z.string() }),
})
export type GamificationSummary = z.infer<typeof summarySchema>

export const leaderboardEntrySchema = z.object({
  rank: z.number().int().positive(), xp: z.number(), username: z.string(),
  displayName: z.string().nullable(), avatarKey: z.string(),
  avatarPath: z.string().nullable().optional(), avatarUpdatedAt: z.string().nullable().optional(),
  level: z.number().int().positive(),
})
export type LeaderboardEntry = z.infer<typeof leaderboardEntrySchema>
export const leaderboardSchema = z.object({
  period: z.string(), language: z.string(), timeZone: z.string(),
  start: z.string().nullable(), end: z.string().nullable(),
  entries: z.array(leaderboardEntrySchema), total: z.number(), hasMore: z.boolean(),
})
export type Leaderboard = z.infer<typeof leaderboardSchema>

export const myRankSchema = z.object({
  participating: z.boolean(), rank: optionalRank, xp: z.number(), username: z.string().nullable(),
})
export type MyRank = z.infer<typeof myRankSchema>

export const publicProfileSchema = z.object({
  username: z.string(), displayName: z.string().nullable(), avatarKey: z.string(),
  avatarPath: z.string().nullable().optional(), avatarUpdatedAt: z.string().nullable().optional(),
  level: z.number().int().positive(), xp: z.number(), joinedAt: z.string(),
  achievements: z.array(z.string()),
  streak: z.object({ current: z.number().int(), longest: z.number().int() }).nullable(),
  stats: z.object({ cCorrect: z.number().int(), pythonCorrect: z.number().int() }).nullable(),
})
export type PublicProfile = z.infer<typeof publicProfileSchema>

export const achievementSchema = z.object({
  id: z.string(), title: z.string(), description: z.string(), icon: z.string(), rule: z.string(),
  requirement: z.number().int().positive(), unlockedAt: z.string().nullable(), progress: z.number().int().nonnegative(),
})
export type AchievementState = z.infer<typeof achievementSchema>

export const historySchema = z.object({
  entries: z.array(z.object({
    id: z.number(), type: z.string(), points: z.number(), questionId: z.string().nullable(),
    language: z.string().nullable(), sessionId: z.string().nullable(), at: z.string(), status: z.string(),
    detail: z.string().nullable(),
  })),
  total: z.number(), hasMore: z.boolean(),
})
export type XpHistory = z.infer<typeof historySchema>

export const sessionRewardsSchema = z.object({
  sessionId: z.string(), total: z.number(), eligible: z.boolean(),
  lines: z.array(z.object({ type: z.string(), points: z.number(), questionId: z.string().nullable(), language: z.string().nullable() })),
})
export type SessionRewards = z.infer<typeof sessionRewardsSchema>

export const sessionGrantSchema = z.object({
  sessionId: z.string().uuid(), language: z.string(), topic: z.string(), kind: z.string(),
  questionIds: z.array(z.string()), questionVersions: z.array(z.number()), timeZone: z.string(),
})
export type SessionGrant = z.infer<typeof sessionGrantSchema>

export const usernameCheckSchema = z.string()
export const publicProfileResultSchema = publicProfileSchema.nullable()
export const achievementsResultSchema = z.array(achievementSchema)
export const finalizeWeeklySchema = z.record(z.string(), z.unknown())
export const adminEntrySchema = z.object({
  username: z.string(), displayName: z.string().nullable(), avatarKey: z.string(),
  periodXp: z.number(), lifetimeXp: z.number(), level: z.number(), leaderboardEnabled: z.boolean(),
  publicProfileEnabled: z.boolean(), moderationStatus: z.string(), createdAt: z.string(),
})
export type AdminLeaderboardEntry = z.infer<typeof adminEntrySchema>
export const adminLeaderboardSchema = z.object({
  period: z.string(), language: z.string(), entries: z.array(adminEntrySchema), total: z.number(),
})
export const adminModerateSchema = z.object({ moderationStatus: z.string(), leaderboardEnabled: z.boolean() })
export const adminAdjustXpSchema = z.object({ previousXp: z.number(), resultingXp: z.number(), points: z.number() })
export const adminAuditSchema = z.array(z.object({
  id: z.number(), action: z.string(), reason: z.string(), at: z.string(), actor: z.string().nullable(),
  target: z.string().nullable(), previous: z.unknown().nullable(), resulting: z.unknown().nullable(),
}))

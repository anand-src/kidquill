import { z } from 'zod'
import { cloudClient } from '../../services/cloud/client'
import type { Json } from '../../services/cloud/database.types'

/** Narrow typed access to the gamification RPCs. Nothing here writes XP directly. */
export type LeaderboardPeriod = 'weekly' | 'monthly' | 'all'
export type LeaderboardLanguage = 'overall' | 'c' | 'python'

const optionalRank = z.number().int().positive().nullable()
const profileSchema = z.object({
  username: z.string(), displayName: z.string().nullable(), avatarKey: z.string(),
  leaderboardEnabled: z.boolean(), publicProfileEnabled: z.boolean(),
  hideDisplayName: z.boolean(), hideStats: z.boolean(), moderationStatus: z.string(),
  usernameChangedAt: z.string().nullable(), cooldownSeconds: z.number().int().nonnegative(),
})
export type GamificationProfile = z.infer<typeof profileSchema>

const myProfileSchema = z.object({ status: z.string(), profile: profileSchema.nullable() })
const saveProfileSchema = z.object({ status: z.string(), profile: profileSchema.optional(), retryAfterSeconds: z.number().optional() })
export type SaveProfileResult = z.infer<typeof saveProfileSchema>

const summarySchema = z.object({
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

const leaderboardEntrySchema = z.object({
  rank: z.number().int().positive(), xp: z.number(), username: z.string(),
  displayName: z.string().nullable(), avatarKey: z.string(), level: z.number().int().positive(),
})
export type LeaderboardEntry = z.infer<typeof leaderboardEntrySchema>
const leaderboardSchema = z.object({
  period: z.string(), language: z.string(), timeZone: z.string(),
  start: z.string().nullable(), end: z.string().nullable(),
  entries: z.array(leaderboardEntrySchema), total: z.number(), hasMore: z.boolean(),
})
export type Leaderboard = z.infer<typeof leaderboardSchema>

const myRankSchema = z.object({
  participating: z.boolean(), rank: optionalRank, xp: z.number(), username: z.string().nullable(),
})
export type MyRank = z.infer<typeof myRankSchema>

const publicProfileSchema = z.object({
  username: z.string(), displayName: z.string().nullable(), avatarKey: z.string(),
  level: z.number().int().positive(), xp: z.number(), joinedAt: z.string(),
  achievements: z.array(z.string()),
  streak: z.object({ current: z.number().int(), longest: z.number().int() }).nullable(),
  stats: z.object({ cCorrect: z.number().int(), pythonCorrect: z.number().int() }).nullable(),
})
export type PublicProfile = z.infer<typeof publicProfileSchema>

const achievementSchema = z.object({
  id: z.string(), title: z.string(), description: z.string(), icon: z.string(), rule: z.string(),
  requirement: z.number().int().positive(), unlockedAt: z.string().nullable(), progress: z.number().int().nonnegative(),
})
export type AchievementState = z.infer<typeof achievementSchema>

const historySchema = z.object({
  entries: z.array(z.object({
    id: z.number(), type: z.string(), points: z.number(), questionId: z.string().nullable(),
    language: z.string().nullable(), sessionId: z.string().nullable(), at: z.string(), status: z.string(),
    detail: z.string().nullable(),
  })),
  total: z.number(), hasMore: z.boolean(),
})
export type XpHistory = z.infer<typeof historySchema>

const sessionRewardsSchema = z.object({
  sessionId: z.string(), total: z.number(), eligible: z.boolean(),
  lines: z.array(z.object({ type: z.string(), points: z.number(), questionId: z.string().nullable(), language: z.string().nullable() })),
})
export type SessionRewards = z.infer<typeof sessionRewardsSchema>

const sessionGrantSchema = z.object({
  sessionId: z.string().uuid(), language: z.string(), topic: z.string(), kind: z.string(),
  questionIds: z.array(z.string()), questionVersions: z.array(z.number()), timeZone: z.string(),
})
export type SessionGrant = z.infer<typeof sessionGrantSchema>

/** Server-issued identity for a rewarded learning session. */
export const startLearningSession = (input: {
  language: string; topic: string; kind: 'lesson' | 'review' | 'adaptive'; mode?: string | null
  questionIds: string[]; questionVersions?: number[]
}) => rpc('kidquill_start_learning_session', {
  p_language: input.language, p_topic: input.topic, p_kind: input.kind, p_mode: input.mode ?? null,
  p_question_ids: input.questionIds, p_question_versions: input.questionVersions ?? null,
}, sessionGrantSchema)

async function rpc<T>(name: string, args: Record<string, Json | undefined>, schema: z.ZodType<T>): Promise<T> {
  const { data, error } = await (await cloudClient()).rpc(name as never, args as never)
  if (error) throw new Error(error.message)
  return schema.parse(data)
}

export const checkUsername = (username: string) =>
  rpc('kidquill_check_username', { p_username: username }, z.string())

export interface ProfileInput {
  username: string
  displayName?: string | null
  avatarKey?: string
  leaderboard?: boolean
  publicProfile?: boolean
  hideDisplayName?: boolean
  hideStats?: boolean
}
export const saveProfile = (input: ProfileInput) => rpc('kidquill_save_profile', {
  p_username: input.username, p_display_name: input.displayName ?? null, p_avatar_key: input.avatarKey ?? 'quill',
  p_leaderboard: input.leaderboard ?? false, p_public_profile: input.publicProfile ?? false,
  p_hide_display_name: input.hideDisplayName ?? false, p_hide_stats: input.hideStats ?? false,
}, saveProfileSchema)

export const readMyProfile = () => rpc('kidquill_my_profile', {}, myProfileSchema)
export const readSummary = () => rpc('kidquill_gamification_summary', {}, summarySchema)
export const readLeaderboard = (period: LeaderboardPeriod, language: LeaderboardLanguage, limit = 25, offset = 0) =>
  rpc('kidquill_leaderboard', { p_period: period, p_language: language, p_limit: limit, p_offset: offset }, leaderboardSchema)
export const readMyRank = (period: LeaderboardPeriod, language: LeaderboardLanguage) =>
  rpc('kidquill_my_rank', { p_period: period, p_language: language }, myRankSchema)
export const readPublicProfile = (username: string) =>
  rpc('kidquill_public_profile', { p_username: username }, publicProfileSchema.nullable())
export const readXpHistory = (limit = 20, offset = 0) =>
  rpc('kidquill_xp_history', { p_limit: limit, p_offset: offset }, historySchema)
export const readAchievements = () => rpc('kidquill_achievements', {}, z.array(achievementSchema))
export const readSessionRewards = (session: string) =>
  rpc('kidquill_session_rewards', { p_session: session }, sessionRewardsSchema)
export const finalizeWeekly = (weekStart: string) =>
  rpc('kidquill_finalize_weekly', { p_week_start: weekStart }, z.record(z.string(), z.unknown()))

const adminEntrySchema = z.object({
  username: z.string(), displayName: z.string().nullable(), avatarKey: z.string(),
  periodXp: z.number(), lifetimeXp: z.number(), level: z.number(), leaderboardEnabled: z.boolean(),
  publicProfileEnabled: z.boolean(), moderationStatus: z.string(), createdAt: z.string(),
})
export type AdminLeaderboardEntry = z.infer<typeof adminEntrySchema>
export const readAdminLeaderboard = (period: LeaderboardPeriod, language: LeaderboardLanguage, search = '', limit = 25, offset = 0) =>
  rpc('kidquill_admin_leaderboard', { p_period: period, p_language: language, p_search: search, p_limit: limit, p_offset: offset },
    z.object({ period: z.string(), language: z.string(), entries: z.array(adminEntrySchema), total: z.number() }))
export const adminModerate = (target: string, action: 'hide' | 'suspend' | 'restore', reason: string) =>
  rpc('kidquill_admin_moderate', { p_target: target, p_action: action, p_reason: reason },
    z.object({ moderationStatus: z.string(), leaderboardEnabled: z.boolean() }))
export const adminAdjustXp = (target: string, points: number, reason: string) =>
  rpc('kidquill_admin_adjust_xp', { p_target: target, p_points: points, p_reason: reason },
    z.object({ previousXp: z.number(), resultingXp: z.number(), points: z.number() }))
export const readAdminAudit = (limit = 25) => rpc('kidquill_admin_audit', { p_limit: limit }, z.array(z.object({
  id: z.number(), action: z.string(), reason: z.string(), at: z.string(), actor: z.string().nullable(),
  target: z.string().nullable(), previous: z.unknown().nullable(), resulting: z.unknown().nullable(),
})))

import type { ZodType } from 'zod'
import { cloudClient } from '../../services/cloud/client'
import type { Json } from '../../services/cloud/database.types'

/** Narrow typed access to the gamification RPCs. Nothing here writes XP directly. */
export type LeaderboardPeriod = 'weekly' | 'monthly' | 'all'
export type LeaderboardLanguage = 'overall' | 'c' | 'python' | 'java'

export type {
  AdminLeaderboardEntry, AchievementState, GamificationProfile, GamificationSummary, Leaderboard,
  LeaderboardEntry, MyRank, PublicProfile, SaveProfileResult, SessionGrant, SessionRewards, XpHistory,
} from './api-schema'

/** Server-issued identity for a rewarded learning session. */
export const startLearningSession = (input: {
  language: string; topic: string; kind: 'lesson' | 'review' | 'adaptive'; mode?: string | null
  questionIds: string[]; questionVersions?: number[]
}) => rpc('kidquill_start_learning_session', {
  p_language: input.language, p_topic: input.topic, p_kind: input.kind, p_mode: input.mode ?? null,
  p_question_ids: input.questionIds, p_question_versions: input.questionVersions ?? null,
}, schemas => schemas.sessionGrantSchema)

async function rpc<T>(name: string, args: Record<string, Json | undefined>, pick: (schemas: typeof import('./api-schema')) => ZodType<T>): Promise<T> {
  const { data, error } = await (await cloudClient()).rpc(name as never, args as never)
  if (error) throw new Error(error.message)
  const schemas = await import('./api-schema')
  return pick(schemas).parse(data)
}

export const checkUsername = (username: string) =>
  rpc('kidquill_check_username', { p_username: username }, schemas => schemas.usernameCheckSchema)

export interface ProfileInput {
  username: string
  displayName?: string | null
  avatarKey?: string
  publicProfile?: boolean
}
export const saveProfile = (input: ProfileInput) => rpc('kidquill_save_profile', {
  p_username: input.username, p_display_name: input.displayName ?? null, p_avatar_key: input.avatarKey ?? 'quill',
  p_leaderboard: true, p_public_profile: input.publicProfile ?? false,
  p_hide_display_name: false, p_hide_stats: false,
}, schemas => schemas.saveProfileSchema)

export const setAvatar = (path: string | null) => rpc('kidquill_set_avatar', { p_path: path },
  schemas => schemas.saveProfileSchema)
export const acknowledgeVisibility = () => rpc('kidquill_acknowledge_visibility', {},
  schemas => schemas.saveProfileSchema)

export const readMyProfile = () => rpc('kidquill_my_profile', {}, schemas => schemas.myProfileSchema)
export const readSummary = () => rpc('kidquill_gamification_summary', {}, schemas => schemas.summarySchema)
export const readLeaderboard = (period: LeaderboardPeriod, language: LeaderboardLanguage, limit = 25, offset = 0) =>
  rpc('kidquill_leaderboard', { p_period: period, p_language: language, p_limit: limit, p_offset: offset }, schemas => schemas.leaderboardSchema)
export const readMyRank = (period: LeaderboardPeriod, language: LeaderboardLanguage) =>
  rpc('kidquill_my_rank', { p_period: period, p_language: language }, schemas => schemas.myRankSchema)
export const readPublicProfile = (username: string) =>
  rpc('kidquill_public_profile', { p_username: username }, schemas => schemas.publicProfileResultSchema)
export const readXpHistory = (limit = 20, offset = 0) =>
  rpc('kidquill_xp_history', { p_limit: limit, p_offset: offset }, schemas => schemas.historySchema)
export const readAchievements = () => rpc('kidquill_achievements', {}, schemas => schemas.achievementsResultSchema)
export const readSessionRewards = (session: string) =>
  rpc('kidquill_session_rewards', { p_session: session }, schemas => schemas.sessionRewardsSchema)
export const finalizeWeekly = (weekStart: string) =>
  rpc('kidquill_finalize_weekly', { p_week_start: weekStart }, schemas => schemas.finalizeWeeklySchema)

export const readAdminLeaderboard = (period: LeaderboardPeriod, language: LeaderboardLanguage, search = '', limit = 25, offset = 0) =>
  rpc('kidquill_admin_leaderboard', { p_period: period, p_language: language, p_search: search, p_limit: limit, p_offset: offset },
    schemas => schemas.adminLeaderboardSchema)
export const adminModerate = (target: string, action: 'hide' | 'suspend' | 'restore', reason: string) =>
  rpc('kidquill_admin_moderate', { p_target: target, p_action: action, p_reason: reason },
    schemas => schemas.adminModerateSchema)
export const adminAdjustXp = (target: string, points: number, reason: string) =>
  rpc('kidquill_admin_adjust_xp', { p_target: target, p_points: points, p_reason: reason },
    schemas => schemas.adminAdjustXpSchema)
export const readAdminAudit = (limit = 25) => rpc('kidquill_admin_audit', { p_limit: limit },
  schemas => schemas.adminAuditSchema)

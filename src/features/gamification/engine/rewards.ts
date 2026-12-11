/** Reward configuration shared by the interface and mirrored in SQL. */
export const REWARD_RULE_VERSION = 1

export const QUESTION_XP = { beginner: 10, intermediate: 15, advanced: 20 } as const
export type RewardDifficulty = keyof typeof QUESTION_XP

export const BONUS_XP = {
  dailyGoal: 20,
  streakSeven: 50,
  streakThirty: 200,
} as const

/** The daily goal asks for five distinct eligible questions, one of them correct. */
export const DAILY_GOAL = { distinctQuestions: 5, requiredCorrect: 1 } as const

export const DIFFICULTY_LABELS: Record<RewardDifficulty, string> = {
  beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced',
}

export function isRewardDifficulty(value: unknown): value is RewardDifficulty {
  return value === 'beginner' || value === 'intermediate' || value === 'advanced'
}

export function xpForDifficulty(difficulty: RewardDifficulty): number {
  return QUESTION_XP[difficulty]
}

export interface RewardLine {
  type: 'question' | 'daily_goal' | 'streak_7' | 'streak_30' | 'adjustment'
  points: number
  label: string
}

export function rewardLabel(eventType: string, points: number): string {
  switch (eventType) {
    case 'question': return 'Correct answer'
    case 'daily_goal': return 'Daily goal completed'
    case 'streak_7': return '7-day streak milestone'
    case 'streak_30': return '30-day streak milestone'
    case 'adjustment': return 'XP adjustment'
    default: return `Verified reward (${points} XP)`
  }
}

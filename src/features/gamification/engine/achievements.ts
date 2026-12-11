/** Achievement definitions mirrored by the database seed in the gamification migration. */
export const ACHIEVEMENTS_VERSION = 1

export type AchievementRule = 'first_quiz' | 'correct_count' | 'streak' | 'xp' | 'course_complete' | 'assessment' | 'weekly_champion' | 'dual_language'

export interface AchievementDefinition {
  id: string
  title: string
  description: string
  icon: string
  rule: AchievementRule
  requirement: number
  /** Optional progress unit shown next to the description. */
  unit?: string
}

export const ACHIEVEMENTS: readonly AchievementDefinition[] = [
  { id: 'first_quiz', title: 'First Step', description: 'Complete your first verified quiz.', icon: 'footprints', rule: 'first_quiz', requirement: 1 },
  { id: 'correct_10', title: 'Quick Learner', description: 'Answer 10 distinct questions correctly.', icon: 'zap', rule: 'correct_count', requirement: 10, unit: 'correct answers' },
  { id: 'correct_50', title: 'Rising Coder', description: 'Answer 50 distinct questions correctly.', icon: 'trending-up', rule: 'correct_count', requirement: 50, unit: 'correct answers' },
  { id: 'correct_100', title: 'Code Master', description: 'Answer 100 distinct questions correctly.', icon: 'code', rule: 'correct_count', requirement: 100, unit: 'correct answers' },
  { id: 'streak_3', title: 'Consistent', description: 'Complete a 3-day learning streak.', icon: 'calendar', rule: 'streak', requirement: 3, unit: 'days' },
  { id: 'streak_7', title: 'On Fire', description: 'Complete a 7-day learning streak.', icon: 'flame', rule: 'streak', requirement: 7, unit: 'days' },
  { id: 'streak_30', title: 'Dedicated', description: 'Complete a 30-day learning streak.', icon: 'medal', rule: 'streak', requirement: 30, unit: 'days' },
  { id: 'streak_100', title: 'Unstoppable', description: 'Complete a 100-day learning streak.', icon: 'shield', rule: 'streak', requirement: 100, unit: 'days' },
  { id: 'xp_1000', title: 'XP Collector', description: 'Earn 1,000 verified lifetime XP.', icon: 'sparkles', rule: 'xp', requirement: 1_000, unit: 'XP' },
  { id: 'xp_5000', title: 'XP Master', description: 'Earn 5,000 verified lifetime XP.', icon: 'gem', rule: 'xp', requirement: 5_000, unit: 'XP' },
  { id: 'c_complete', title: 'C Explorer', description: 'Answer every C starter question correctly at least once.', icon: 'terminal', rule: 'course_complete', requirement: 1, unit: 'C bank' },
  { id: 'python_complete', title: 'Python Explorer', description: 'Answer every Python starter question correctly at least once.', icon: 'braces', rule: 'course_complete', requirement: 1, unit: 'Python bank' },
  { id: 'perfect_assessment', title: 'High Scorer', description: 'Score 100% in an eligible final assessment.', icon: 'target', rule: 'assessment', requirement: 100, unit: '%' },
  { id: 'weekly_champion', title: 'Champion', description: 'Finish first in a finalized weekly overall ranking.', icon: 'trophy', rule: 'weekly_champion', requirement: 1 },
  { id: 'dual_learner', title: 'Multilingual Coder', description: 'Earn verified correct answers in both C and Python.', icon: 'languages', rule: 'dual_language', requirement: 2, unit: 'courses' },
]

export const ACHIEVEMENT_BY_ID = new Map(ACHIEVEMENTS.map(item => [item.id, item]))

export function achievementProgress(id: string, value: number): number {
  const definition = ACHIEVEMENT_BY_ID.get(id)
  if (!definition) return 0
  if (definition.rule === 'course_complete' || definition.rule === 'weekly_champion') return value > 0 ? 1 : 0
  return Math.max(0, Math.min(definition.requirement, Math.floor(value)))
}

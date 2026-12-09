export const practiceModes = ['diagnostic', 'weak', 'mistakes', 'lessons', 'mixed', 'challenge', 'revision'] as const
export type PracticeMode = (typeof practiceModes)[number]
export const practiceSizes = [5, 10, 15, 20] as const
export const practiceLabels: Record<PracticeMode, string> = {
  diagnostic: 'Beginner diagnostic', weak: 'Improve weak topics', mistakes: 'Review previous mistakes',
  lessons: 'Revise completed lessons', mixed: 'Mixed adaptive practice', challenge: 'Challenge practice', revision: 'Smart revision',
}

import type { PracticeMode } from '../modes'
import { recommendDifficulty } from './difficulty'
import type { LearningEvidence } from './evidence'
import type { Mastery } from './mastery'
import { analyzeMisconceptions } from './misconceptions'

export function buildLearningContext(evidence: LearningEvidence, topics: Mastery[], concepts: Mastery[], mode: PracticeMode) {
  return {
    version: 1 as const,
    language: 'c' as const,
    completedLessons: evidence.lessons.filter(item => item.completedAt !== null)
      .map(item => ({ lessonId: item.lessonId, objectiveIds: [...item.objectiveIds].sort() }))
      .sort((a, b) => a.lessonId.localeCompare(b.lessonId, 'en')),
    weakConceptIds: concepts.filter(item => item.score !== null && item.score < 0.7).map(item => item.id).sort(),
    mistakeCategories: analyzeMisconceptions(evidence).slice(0, 10).map(({ id, confidence, count }) => ({ id, confidence, count })),
    topicMastery: topics.map(({ id, score, sample, distinct }) => ({
      id, score, sample, distinct, recommendedDifficulty: recommendDifficulty(evidence, id).level,
    })),
    recentQuestionIds: [...evidence.latest.values()].sort((a, b) => b.at - a.at || a.questionId.localeCompare(b.questionId, 'en'))
      .slice(0, 20).map(item => item.questionId),
    requestedMode: mode,
  }
}

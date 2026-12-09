import type { Question } from '../../../data/schema'
import type { LearningEvidence } from './evidence'

export const difficultyLevels = ['beginner', 'intermediate', 'advanced'] as const

export function recommendDifficulty(evidence: LearningEvidence, topic: string): { level: Question['difficulty']; reason: string } {
  const recent = evidence.first.filter(item => item.question.topic === topic && (item.version === null || item.version === item.question.version)).slice(-12)
  const successes = recent.filter(item => item.correct && item.hintUsed === false)
  const intermediate = successes.filter(item => item.question.difficulty === 'intermediate').length
  const recentMisses = [...evidence.latest.values()].filter(item => item.question.topic === topic)
    .sort((a, b) => b.at - a.at || a.questionId.localeCompare(b.questionId, 'en')).slice(0, 4).filter(item => !item.correct).length
  if (recentMisses >= 2) return { level: intermediate >= 5 ? 'intermediate' : 'beginner', reason: 'Recent misses suggest practicing one level lower or revisiting the lesson.' }
  if (intermediate >= 5) return { level: 'advanced', reason: 'At least five distinct intermediate answers succeeded without hints.' }
  if (successes.length >= 5 && successes.length / recent.length >= 0.8) return { level: 'intermediate', reason: 'At least five distinct answers succeeded without hints, with 80% or more independent success.' }
  return { level: 'beginner', reason: 'Build up independent first answers before increasing difficulty.' }
}

import type { LearningEvidence } from './evidence'

export const masteryDefaults = {
  window: 20, minimum: 5, hinted: 0.7, unknown: 0.85, developing: 0.5, improving: 0.7, strong: 0.85,
}

export function calculateMastery(evidence: LearningEvidence, ids: string[], dimension: 'topic' | 'concept', rules = masteryDefaults) {
  return ids.map(id => {
    const known = evidence.first.filter(item => dimension === 'topic' ? item.question.topic === id : item.concepts.includes(id))
    const all = known.filter(item => item.version === null || item.version === item.question.version)
    const sample = all.slice(-rules.window)
    const unknown = sample.filter(item => item.hintUsed === null).length
    const score = sample.length < rules.minimum ? null : sample.reduce((sum, item) => sum + (item.correct
      ? item.hintUsed === null ? rules.unknown : item.hintUsed ? rules.hinted : 1
      : 0), 0) / sample.length
    const category = score === null ? 'Insufficient evidence' : score + 1e-12 >= rules.strong ? 'Strong understanding'
      : score + 1e-12 >= rules.improving ? 'Improving' : score + 1e-12 >= rules.developing ? 'Developing' : 'Needs practice'
    return { id, score, category, distinct: known.length, sample: sample.length, unknown }
  })
}
export type Mastery = ReturnType<typeof calculateMastery>[number]

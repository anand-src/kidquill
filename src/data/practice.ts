import type { Question } from './schema'

export function practiceSets(bank: Question[]) {
  const sets = [{ title: 'Core lesson', difficulty: 'beginner', ids: bank.filter(q => !q.practice).map(q => q.id) }]
  for (const difficulty of ['beginner', 'intermediate', 'advanced']) {
    const ids = bank.filter(q => q.practice && q.difficulty === difficulty).map(q => q.id)
    const size = Math.ceil(ids.length / Math.max(1, Math.ceil(ids.length / 7)))
    for (let index = 0; index < ids.length; index += size) {
      const title = ids.length > size ? `Practice ${index / size + 1}` : 'Practice'
      sets.push({ title, difficulty, ids: ids.slice(index, index + size) })
    }
  }
  return sets.filter(set => set.ids.length > 0)
}

export function sameQuestions(left: string[], right: string[]) {
  return left.length === right.length && left.every((id, index) => id === right[index])
}

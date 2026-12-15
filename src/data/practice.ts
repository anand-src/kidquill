import type { Question } from './schema'
import type { LessonEntry } from './lesson-index'
import { pythonFinalAssessment, pythonLessonSets, pythonRevisionSets } from './python-sets'
import { pythonRevisionTitles } from './python-course'

export interface PracticeSet { title: string; difficulty: string; ids: string[]; key?: string }

export function practiceSets(bank: Question[]) {
  const sets: PracticeSet[] = [{ title: 'Core lesson', difficulty: 'beginner', ids: bank.filter(q => !q.practice).map(q => q.id) }]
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

/**
 * Topic practice for a course. Python uses its authored lesson sets so a topic
 * opens short, deliberate sets instead of one bank-sized quiz; C keeps the
 * generated sets it has always shipped.
 */
export function coursePracticeSets(language: string, topic: string, bank: Question[], lessons: readonly LessonEntry[]): PracticeSet[] {
  if (language === 'java') {
    const rows = bank.filter(q => q.topic === topic)
    return Array.from({ length: Math.ceil(rows.length / 10) }, (_, index) => ({
      title: 'Quiz ' + (index + 1), difficulty: 'beginner', ids: rows.slice(index * 10, index * 10 + 10).map(q => q.id),
    }))
  }
  if (language === 'python') {
    return lessons.filter(lesson => lesson.topic === topic && pythonLessonSets[lesson.id]?.length)
      .map(lesson => ({ title: lesson.title, difficulty: 'lesson', ids: pythonLessonSets[lesson.id], key: `lesson:${lesson.id}` }))
  }
  return practiceSets(bank.filter(question => question.topic === topic))
}

/** Cross-topic revision sets, available on a course's roadmap page. */
export function courseRevisionSets(language: string): PracticeSet[] {
  if (language !== 'python') return []
  return Object.entries(pythonRevisionSets).map(([id, ids]) => ({ title: pythonRevisionTitles[id] ?? id, difficulty: 'revision', ids, key: id }))
}

export function courseFinalAssessment(language: string): PracticeSet | undefined {
  if (language !== 'python') return undefined
  return { title: 'Final assessment', difficulty: 'assessment', ids: pythonFinalAssessment, key: 'final-assessment' }
}

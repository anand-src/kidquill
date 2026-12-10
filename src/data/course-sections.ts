import type { LessonEntry } from './lesson-index'
import { pythonSections } from './python-course'

export interface ResolvedSection { title: string; note: string; lessons: LessonEntry[] }

const cSectionPlan = [
  { title: 'Getting started', note: 'Programs, output and your first variables', size: 3 },
  { title: 'Working with data', note: 'Types, conversions and expressions', size: 3 },
  { title: 'Control flow', note: 'Branching and repetition', size: 3 },
  { title: 'Working with memory', note: 'Arrays, strings, functions and addresses', size: 3 },
  { title: 'Going further', note: 'Aggregates, files and ownership', size: 2 },
]

/**
 * Groups a course's lessons into the sections shown on Learn and the
 * dashboard. Known courses use their authored plan; anything else falls back
 * to short generic groups so a new course still renders sensibly.
 */
export function sectionsFor(courseId: string, entries: readonly LessonEntry[]): ResolvedSection[] {
  if (courseId === 'c') {
    let offset = 0
    return cSectionPlan.map(section => {
      const lessons = entries.slice(offset, offset + section.size)
      offset += section.size
      return { title: section.title, note: section.note, lessons: [...lessons] }
    }).filter(section => section.lessons.length > 0)
  }
  if (courseId === 'python') {
    return pythonSections.map(section => ({
      title: section.title,
      note: section.note,
      lessons: section.lessonIds.flatMap(id => entries.filter(lesson => lesson.id === id)),
    })).filter(section => section.lessons.length > 0)
  }
  return entries.reduce<ResolvedSection[]>((groups, lesson, index) => {
    const position = Math.floor(index / 4)
    groups[position] ??= { title: `Section ${position + 1}`, note: '', lessons: [] }
    groups[position].lessons.push(lesson)
    return groups
  }, [])
}

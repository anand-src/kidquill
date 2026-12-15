import { javaCourse } from './java-course'
import type { Question } from './schema'
import { pythonCourse } from './python-course'

export interface Topic { id: string; title: string; description: string; level: number; questionCount: number }
export interface Language {
  id: string
  name: string
  mark: string
  description: string
  topics: Topic[]
  load: () => Promise<Question[]>
}

const legacyTopics = [
    ['fundamentals', 'Programming fundamentals', 'Get to know C, from source code to your first program.'],
    ['variables', 'Variables & data types', 'Store and work with integers, decimals, and characters.'],
    ['io', 'Input & output', 'Read input and display formatted output.'],
    ['operators', 'Operators', 'Combine values with arithmetic, comparison, and logic.'],
    ['conditions', 'Conditional statements', 'Make decisions with if, else, and switch.'],
    ['loops', 'Loops', 'Repeat work with for, while, and do-while.'],
    ['arrays', 'Arrays', 'Store groups of values and access them by index.'],
    ['strings', 'Strings', 'Work with text and null-terminated character arrays.'],
    ['functions', 'Functions', 'Organize reusable code with parameters and return values.'],
    ['pointers', 'Pointers', 'Understand addresses, dereferencing, and pointer lifetimes.'],
].map(([id, title, description], index) => ({ id, title, description, level: index + 1, questionCount: [20, 30, 30, 40, 40, 40, 30, 30, 30, 30][index] }))
export { legacyTopics }
export const isHostedPractice = (session: { kind: string; language: string; topic: string }) =>
  (session.kind === 'lesson' || session.kind === 'review') && session.language === 'c' && legacyTopics.some(topic => topic.id === session.topic)
export const isHostedBookmark = (id: string) => legacyTopics.some(topic => id.startsWith(`c-${topic.id}-`))

export const cCourse: Language = {
  id: 'c', name: 'C Programming', mark: 'C', description: 'Build a strong foundation in C, from your first line to structures, files and pointers.',
  topics: [...legacyTopics,
    { id: 'structures', title: 'Structures', description: 'Group, copy and access related data in records.', level: 11, questionCount: 10 },
    { id: 'files', title: 'File handling', description: 'Read, write and check the state of file streams.', level: 12, questionCount: 10 },
  ],
  load: async () => {
    const [legacy, supplemental] = await Promise.all([import('./questions/c'), import('./questions/supplemental')])
    return [...legacy.questions, ...supplemental.supplementalQuestions]
  },
}

/** Canonical course registry. C stays first so a missing preference keeps its old fallback. */
export const languages: Language[] = [cCourse, pythonCourse, javaCourse]

export async function loadBank() {
  return (await Promise.all(languages.map(language => language.load()))).flat()
}

/**
 * Central course resolution. Unknown or missing ids fall back to the first
 * registered course so existing C sessions keep working unchanged.
 */
export function resolveCourse(id?: string | null, courses: Language[] = languages): Language {
  return courses.find(course => course.id === id) ?? courses[0]
}

/** True only when the id names a registered course; used by explicit routes. */
export function hasCourse(id?: string | null, courses: Language[] = languages): boolean {
  return Boolean(id && courses.some(course => course.id === id))
}

/** Registers an additional course at runtime. Dev/test use only. */
export function registerCourse(course: Language) {
  if (!languages.some(item => item.id === course.id)) languages.push(course)
}

import { pythonLessonEntries } from './python-course'

/** Reading routes are independent of stable quiz topic IDs and ordered set contents. */
export const cLessons = [
  { id: 'program-structure', title: 'Introduction and syntax', topic: 'fundamentals', minutes: 4, tags: ['program-structure', 'build-process'] },
  { id: 'output-comments', title: 'Output and comments', topic: 'fundamentals', minutes: 4, tags: ['formatted-output', 'source-comments'] },
  { id: 'variables-types', title: 'Variables and data types', topic: 'variables', minutes: 5, tags: ['objects-and-types', 'initialization'] },
  { id: 'conversions-constants', title: 'Type conversion and constants', topic: 'variables', minutes: 5, tags: ['type-conversion', 'const-objects'] },
  { id: 'operators-booleans', title: 'Operators and booleans', topic: 'operators', minutes: 5, tags: ['expressions', 'boolean-logic'] },
  { id: 'input-output', title: 'Input and output', topic: 'io', minutes: 5, tags: ['formatted-input', 'input-validation'] },
  { id: 'conditionals', title: 'Conditional statements', topic: 'conditions', minutes: 5, tags: ['branching', 'switch-cases'] },
  { id: 'loops', title: 'Loops', topic: 'loops', minutes: 5, tags: ['iteration', 'loop-bounds'] },
  { id: 'arrays', title: 'Arrays', topic: 'arrays', minutes: 5, tags: ['array-indexing', 'array-bounds'] },
  { id: 'strings', title: 'Strings', topic: 'strings', minutes: 5, tags: ['string-termination', 'string-comparison'] },
  { id: 'functions', title: 'Functions', topic: 'functions', minutes: 5, tags: ['function-contracts', 'pass-by-value'] },
  { id: 'pointers', title: 'Memory addresses and pointers', topic: 'pointers', minutes: 6, tags: ['addresses-and-indirection', 'pointer-lifetime'] },
  { id: 'structures-files', title: 'Structures and file handling', topic: 'io', minutes: 6, tags: ['aggregate-types', 'file-streams'] },
  { id: 'dynamic-memory', title: 'Dynamic memory and ownership', topic: 'pointers', minutes: 6, tags: ['dynamic-allocation', 'ownership'] },
] as const

export type LessonId = (typeof cLessons)[number]['id']

export interface LessonEntry { id: string; title: string; topic: string; minutes: number; tags: readonly string[] }

/**
 * Lesson indexes are per language. The C index keeps its literal ids; other
 * courses register their own entries without touching C content.
 */
const lessonIndexes: Record<string, readonly LessonEntry[]> = { c: cLessons, python: pythonLessonEntries }

export function lessonsFor(language: string, indexes: Record<string, readonly LessonEntry[]> = lessonIndexes): readonly LessonEntry[] {
  return indexes[language] ?? []
}

export function registerLessonIndex(language: string, entries: readonly LessonEntry[]) {
  lessonIndexes[language] = entries
}

/** C links keep their exact existing shape when no language is supplied. */
export const lessonPath = (id: string, language = 'c') => `/learn/${language}/lesson/${id}`

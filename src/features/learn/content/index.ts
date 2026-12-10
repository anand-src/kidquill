import { lessons as cLessons, type Lesson } from './c'

export type LessonBank = Record<string, Lesson>

/**
 * Lesson bodies are loaded per course. C is already in this lazy route chunk;
 * Python is a dynamic import so its curriculum never enters the initial bundle.
 */
const loaders: Record<string, () => Promise<LessonBank>> = {
  c: async () => cLessons,
  python: async () => (await import('./python')).pythonLessons,
}

export function loadLessonContent(language: string): Promise<LessonBank> {
  const load = loaders[language]
  return load ? load() : Promise.reject(new Error(`No lesson content for ${language}`))
}

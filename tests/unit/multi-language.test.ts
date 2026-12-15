import { beforeAll, describe, expect, it } from 'vitest'
import { cLessons, lessonPath, lessonsFor } from '../../src/data/lesson-index'
import { languages, resolveCourse, hasCourse } from '../../src/data/curriculum'
import { isKnownCourse } from '../../src/stores/course'
import { pythonFixtureCourse, pythonFixtureLessons } from '../../src/data/languages.fixture'
import { bundledCatalog } from '../../src/features/studio/engine/catalog'
import { validateDocument, type Catalog, type Document } from '../../src/features/studio/engine/content'

describe('course resolution', () => {
  it('resolves registered courses, keeps C as the fallback and never ships the Python fixture', () => {
    const courses = [...languages, pythonFixtureCourse]
    expect(resolveCourse('python', courses).id).toBe('python')
    expect(resolveCourse('c', courses).id).toBe('c')
    expect(resolveCourse('java', courses).id).toBe('java')
    expect(resolveCourse(undefined, courses).id).toBe('c')
    expect(resolveCourse('ruby', courses).id).toBe('c')
    expect(languages.map(course => course.id)).toEqual(['c', 'python', 'java'])
  })
  it('distinguishes a known course from an invalid explicit id', () => {
    expect(hasCourse('c')).toBe(true)
    expect(hasCourse('python')).toBe(true)
    expect(hasCourse('java')).toBe(true)
    expect(hasCourse('ruby')).toBe(false)
    expect(hasCourse(undefined)).toBe(false)
    expect(isKnownCourse('c')).toBe(true)
    expect(isKnownCourse('ruby')).toBe(false)
  })
})

describe('language-aware lesson indexes', () => {
  it('keeps the C index intact and resolves another language independently', () => {
    const indexes = { c: cLessons, python: pythonFixtureLessons }
    expect(lessonsFor('c', indexes)).toHaveLength(14)
    expect(lessonsFor('python', indexes).map(lesson => lesson.id)).toEqual(['python-first-program', 'python-values'])
    expect(lessonsFor('java', indexes)).toEqual([])
    expect(lessonPath('program-structure')).toBe('/learn/c/lesson/program-structure')
    expect(lessonPath('python-first-program', 'python')).toBe('/learn/python/lesson/python-first-program')
  })
})

describe('cross-language content validation', () => {
  let catalog: Catalog
  beforeAll(async () => { catalog = await bundledCatalog() })
  it('rejects a Python question attached to a C topic', () => {
    const cLanguage = catalog.find(item => item.kind === 'language') as Extract<Document, { kind: 'language' }>
    const cQuestion = catalog.find(item => item.kind === 'question') as Extract<Document, { kind: 'question' }>
    const python = { ...cLanguage, id: 'python', title: 'Python Programming' }
    const bad = {
      ...cQuestion,
      id: 'py-cross-language',
      title: 'Cross language',
      data: { ...cQuestion.data, question: { ...cQuestion.data.question, id: 'py-cross-language', language: 'python' } },
    }
    const result = validateDocument(bad, [...catalog, python])
    expect(result.errors.join(' ')).toContain('Invalid question topic or language.')
  })
})

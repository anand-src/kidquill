import { beforeAll, describe, expect, it } from 'vitest'
import { bundledCatalog } from '../../src/features/studio/engine/catalog'
import { validateDocument, type Catalog } from '../../src/features/studio/engine/content'
import { generateStableId, isValidStableId, slugify } from '../../src/features/studio/engine/ids'
import { findQuestionDuplicates, questionFingerprint } from '../../src/features/studio/engine/duplicates'
import { buildQuestionDocument, nextOptionId, type QuestionDraftInput } from '../../src/features/studio/engine/question'
import { friendlyIssue } from '../../src/features/studio/engine/messages'
import type { Question } from '../../src/data/schema'

let catalog: Catalog
let topicId: string
let objective: string
beforeAll(async () => {
  catalog = await bundledCatalog()
  const topic = catalog.find(item => item.kind === 'topic' && item.id === 'fundamentals')
  topicId = topic?.id ?? ''
  objective = topic?.kind === 'topic' ? topic.data.objectives[0].id : ''
})

const base = (patch: Partial<QuestionDraftInput> = {}): QuestionDraftInput => ({
  language: 'c', topic: topicId, objective, type: 'single_choice', difficulty: 'beginner',
  text: 'Which keyword declares a constant value in this fixture?',
  options: [{ id: 'a', text: 'const' }, { id: 'b', text: 'mutable' }, { id: 'c', text: 'fixed' }],
  correctOptionIds: ['a'], explanation: 'The const qualifier tells the compiler the value must not change.',
  ...patch,
})

describe('stable identifiers', () => {
  it('creates readable identifiers and resolves collisions', () => {
    expect(slugify('What is a pointer?')).toBe('what-is-a-pointer')
    const id = generateStableId({ language: 'c', topic: 'fundamentals', text: 'What is a pointer?' })
    expect(id).toBe('c-fundamentals-what-is-a-pointer')
    expect(isValidStableId(id)).toBe(true)
    expect(generateStableId({ language: 'c', topic: 'fundamentals', text: 'What is a pointer?' }, [id]))
      .toBe('c-fundamentals-what-is-a-pointer-2')
  })
  it('avoids the reserved inline prefix and leading digits', () => {
    expect(generateStableId({ text: 'inline question' })).toBe('q-inline-question')
    expect(generateStableId({ text: '123 started with a digit' })).toMatch(/^q-/)
  })
  it('picks the next free option identifier', () => {
    expect(nextOptionId([{ id: 'a' }, { id: 'b' }])).toBe('c')
    expect(nextOptionId('abcdef'.split('').map(id => ({ id })))).toBe('option-1')
  })
})

describe('question construction for every supported type', () => {
  const cases: [Question['type'], Partial<QuestionDraftInput>][] = [
    ['single_choice', {}],
    ['multiple', { options: [{ id: 'a', text: 'int' }, { id: 'b', text: 'float' }, { id: 'c', text: 'double' }], correctOptionIds: ['a', 'b'] }],
    ['true_false', { options: [{ id: 'a', text: 'True' }, { id: 'b', text: 'False' }], correctOptionIds: ['b'] }],
    ['output', { code: 'printf("5");', options: [{ id: 'a', text: '5' }, { id: 'b', text: 'printf' }], correctOptionIds: ['a'] }],
    ['error', { code: 'int x = ;', options: [{ id: 'a', text: 'Missing value' }, { id: 'b', text: 'Fine' }], correctOptionIds: ['a'] }],
    ['fill', { code: 'int x = __;', options: [{ id: 'a', text: '5' }, { id: 'b', text: 'five' }], correctOptionIds: ['a'] }],
  ]
  it.each(cases)('builds and validates a %s question', (type, patch) => {
    const result = buildQuestionDocument(base({ type, ...patch, text: `Fixture ${type} question about data types?` }), catalog, [])
    expect(result.errors).toEqual([])
    expect(result.document.data.question.type).toBe(type)
    expect(validateDocument(result.document, catalog).errors).toEqual([])
  })
  it('preserves an existing ID while editing and never reuses a taken ID', () => {
    const edited = buildQuestionDocument(base({ id: 'c-existing-question' }), catalog, [])
    expect(edited.id).toBe('c-existing-question')
    expect(edited.document.data.question.id).toBe('c-existing-question')
    const first = buildQuestionDocument(base(), catalog, [])
    const second = buildQuestionDocument(base(), catalog, [first.id])
    expect(second.id).not.toBe(first.id)
    expect(second.id.startsWith(first.id)).toBe(true)
  })
  it('reports beginner-readable problems instead of saving invalid options', () => {
    const result = buildQuestionDocument(base({ correctOptionIds: ['z'], options: [{ id: 'a', text: 'same' }, { id: 'b', text: ' same ' }] }), catalog, [])
    expect(result.errors).toContain('Two answer options are the same.')
    expect(result.errors).toContain('The correct answer must reference an available option.')
  })
  it('keeps the associated lesson inside the question document', () => {
    const lesson = catalog.find(item => item.kind === 'lesson' && item.data.language === 'c')
    const result = buildQuestionDocument(base({ lessonId: lesson?.id }), catalog, [])
    expect(result.document.data.lessonId).toBe(lesson?.id)
    expect(validateDocument(result.document, catalog).errors).toEqual([])
  })
})

describe('duplicate detection', () => {
  const fakeCatalog = (questions: { id: string; question: string; code?: string | null }[]) => questions.map(item => ({
    kind: 'question', id: item.id, title: item.question, provenance: { source: 'manual' },
    data: { question: { id: item.id, language: 'c', question: item.question, code: item.code ?? null }, objective: 'x', references: [], misconceptions: {} },
  })) as unknown as Catalog
  it('normalizes prose whitespace and case but not code', () => {
    const catalog = fakeCatalog([{ id: 'one', question: 'What is a pointer?', code: 'int *p;' }])
    expect(questionFingerprint({ question: '  WHAT is a   pointer? ', code: 'int *p;' })).toBe(questionFingerprint({ question: 'What is a pointer?', code: 'int *p;' }))
    expect(findQuestionDuplicates({ question: 'what is a pointer?', code: 'int *p;' }, catalog)[0]).toMatchObject({ kind: 'confirmed', id: 'one' })
    expect(findQuestionDuplicates({ question: 'What is a pointer?', code: 'int  *p;' }, catalog).some(match => match.kind === 'confirmed')).toBe(false)
  })
  it('separates possible matches from confirmed duplicates', () => {
    const catalog = fakeCatalog([{ id: 'one', question: 'Which operator compares two integer values for equality in C?' }])
    const matches = findQuestionDuplicates({ question: 'Which operator compares two integer values for equality in C language?' }, catalog)
    expect(matches[0]).toMatchObject({ kind: 'possible', id: 'one' })
    expect(matches[0].score).toBeGreaterThanOrEqual(0.82)
  })
})

describe('human-readable validation', () => {
  it('translates technical paths and known schema messages', () => {
    expect(friendlyIssue('id: Invalid')).toMatchObject({ field: 'id', text: 'Stable ID: This value is not valid.' })
    expect(friendlyIssue('data.quizId: Invalid')).toMatchObject({ field: 'quizId' })
    expect(friendlyIssue('Duplicate of c-operators-equal.')).toMatchObject({ field: 'question', text: expect.stringContaining('duplicates c-operators-equal') })
    expect(friendlyIssue('Answer options repeat after normalization.')).toMatchObject({ field: 'options', text: expect.stringContaining('same') })
    expect(friendlyIssue('question: String must contain at least 1 character(s)')).toMatchObject({ field: 'question', text: expect.stringContaining('required') })
  })
})

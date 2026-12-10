import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { pythonQuestions } from '../../src/data/questions/python'
import { pythonLessons } from '../../src/features/learn/content/python'
import { pythonFinalAssessment, pythonLessonSets, pythonRevisionSets } from '../../src/data/python-sets'
import { questionSchema } from '../../src/data/schema'

it('has 100 valid, unique Python questions with the approved difficulty split', () => {
  expect(pythonQuestions).toHaveLength(100)
  expect(new Set(pythonQuestions.map(question => question.id)).size).toBe(100)
  const counts = pythonQuestions.reduce<Record<string, number>>((total, question) => {
    total[question.difficulty] = (total[question.difficulty] ?? 0) + 1
    return total
  }, {})
  expect(counts).toEqual({ beginner: 70, intermediate: 25, advanced: 5 })
  for (const question of pythonQuestions) {
    expect(questionSchema.safeParse(question).success, question.id).toBe(true)
    expect(question.language).toBe('python')
    expect(question.correctOptionIds.every(id => question.options.some(option => option.id === id)), question.id).toBe(true)
    expect(new Set(question.options.map(option => option.text)).size, question.id).toBe(question.options.length)
  }
})

const interpreter = (() => {  try { return execFileSync('python', ['--version'], { encoding: 'utf8' }).trim() } catch { return '' }
})()

it('executes every code question against CPython and matches the authored answer', () => {
  expect(interpreter, 'CPython must be available for content verification').toMatch(/^Python 3\.13\./)
  const stdin: Record<string, string> = { 'py-io-04': '19\n' }
  const directory = mkdtempSync(join(tmpdir(), 'kidquill-python-'))
  try {
    for (const question of pythonQuestions.filter(item => ['output', 'error'].includes(item.type) && item.code)) {
      const expected = question.options.find(option => question.correctOptionIds.includes(option.id))!.text
      let actual = ''
      let actualError = ''
      try {
        actual = execFileSync('python', ['-c', question.code!], { cwd: directory, input: stdin[question.id] ?? '', encoding: 'utf8', timeout: 5000 })
      } catch (cause) {
        const failure = cause as { stderr?: string }
        actualError = (failure.stderr ?? '').trim().split('\n').pop()?.split(':')[0]?.trim() ?? 'UnknownError'
      }
      if (question.type === 'output') expect(actual.replace(/\r\n/g, '\n').trimEnd(), question.id).toBe(expected.trimEnd())
      else expect(actualError, question.id).toBe(expected)
    }
  } finally { rmSync(directory, { recursive: true, force: true }) }
}, 120_000)

it('resolves every lesson, revision and assessment set to existing questions', () => {
  const ids = new Set(pythonQuestions.map(question => question.id))
  expect(Object.keys(pythonLessonSets)).toHaveLength(20)
  expect(Object.keys(pythonRevisionSets)).toHaveLength(6)
  expect(pythonFinalAssessment).toHaveLength(20)
  const sets = [...Object.entries(pythonLessonSets), ...Object.entries(pythonRevisionSets), ['final-assessment', pythonFinalAssessment] as const]
  for (const [name, set] of sets) {
    expect(set.length, name).toBeGreaterThan(0)
    expect(new Set(set).size, name).toBe(set.length)
    for (const id of set) expect(ids.has(id), `${name}: ${id}`).toBe(true)
  }
})

it('has 20 complete Python lessons whose topics and question references resolve', () => {
  const topics = new Set(['py-getting-started', 'py-variables-data', 'py-control-flow', 'py-collections', 'py-functions', 'py-practical'])
  const ids = new Set(pythonQuestions.map(question => question.id))
  expect(Object.keys(pythonLessons)).toHaveLength(20)
  for (const [id, lesson] of Object.entries(pythonLessons)) {
    expect(lesson.objectives.length, id).toBeGreaterThan(0)
    expect(lesson.mistakes.length, id).toBeGreaterThan(0)
    expect(lesson.questions.length, id).toBeGreaterThan(0)
    expect(lesson.references.length, id).toBeGreaterThan(0)
    for (const question of lesson.questions) expect(ids.has(question), `${id}: ${question}`).toBe(true)
  }
  const covered = new Set(Object.values(pythonLessons).flatMap(lesson => lesson.questions))
  for (const question of pythonQuestions) {
    expect(topics.has(question.topic), question.id).toBe(true)
    expect(covered.has(question.id), question.id).toBe(true)
  }
})

it('executes every lesson example against CPython and matches its output', () => {
  expect(interpreter, 'CPython must be available for content verification').toMatch(/^Python 3\.13\./)
  const stdin: Record<string, string> = { 'python-input-output': 'Riya\n75\n' }
  const directory = mkdtempSync(join(tmpdir(), 'kidquill-lessons-'))
  const normalize = (text: string) => text.replace(/\r\n/g, '\n').split('\n').map(line => line.trimEnd()).join('\n').trimEnd()
  try {
    for (const [id, lesson] of Object.entries(pythonLessons)) {
      const actual = execFileSync('python', ['-c', lesson.example], { cwd: directory, input: stdin[id] ?? '', encoding: 'utf8', timeout: 5000 })
      expect(normalize(actual), id).toBe(normalize(lesson.output))
    }
  } finally { rmSync(directory, { recursive: true, force: true }) }
}, 120_000)

import type { Question } from './schema'
import type { LessonEntry } from './lesson-index'

/**
 * Development and test fixtures for the multi-language foundation. They are
 * never registered in the shipped `languages` list, so an incomplete Python
 * course cannot appear in production.
 */
export const pythonFixtureTopics = [
  { id: 'python-basics', title: 'Python basics', description: 'Statements, output and indentation.', level: 1, questionCount: 2 },
  { id: 'python-data', title: 'Python data', description: 'Numbers, strings and truth values.', level: 2, questionCount: 2 },
]

const base = { language: 'python', level: 1, difficulty: 'beginner' as const, tags: [] as string[], version: 1 }
export const pythonFixtureQuestions: Question[] = [
  {
    ...base, id: 'py-print-function', topic: 'python-basics', type: 'single_choice',
    question: 'Which function displays text in Python?', code: null,
    options: [{ id: 'a', text: 'print()' }, { id: 'b', text: 'echo()' }, { id: 'c', text: 'puts()' }],
    correctOptionIds: ['a'], explanation: 'print() writes its arguments to standard output. echo() and puts() are not Python built-ins.',
  },
  {
    ...base, id: 'py-indentation-block', topic: 'python-basics', type: 'true_false',
    question: 'Python uses curly braces to define a block.', code: null,
    options: [{ id: 'a', text: 'True' }, { id: 'b', text: 'False' }],
    correctOptionIds: ['b'], explanation: 'Python defines blocks with indentation. Curly braces create dictionaries and sets instead.',
  },
  {
    ...base, id: 'py-multiply-output', topic: 'python-data', type: 'output',
    question: 'What does this program print?', code: 'x = 3\nprint(x * 2)',
    options: [{ id: 'a', text: '6' }, { id: 'b', text: '32' }, { id: 'c', text: '5' }],
    correctOptionIds: ['a'], explanation: 'x holds the integer 3, and 3 * 2 is 6. The print function then writes 6.',
  },
  {
    ...base, id: 'py-string-type', topic: 'python-data', type: 'single_choice',
    question: 'What is the type of the value 2.5?', code: null,
    options: [{ id: 'a', text: 'int' }, { id: 'b', text: 'float' }, { id: 'c', text: 'str' }],
    correctOptionIds: ['b'], explanation: 'A number with a decimal point is a float. int holds whole numbers and str holds text.',
  },
]

export const pythonFixtureLessons: LessonEntry[] = [
  { id: 'python-first-program', title: 'Your first Python program', topic: 'python-basics', minutes: 4, tags: ['python', 'print'] },
  { id: 'python-values', title: 'Values and types', topic: 'python-data', minutes: 5, tags: ['python', 'types'] },
]

export const pythonFixtureCourse = {
  id: 'python', name: 'Python Programming', mark: 'Py',
  description: 'Readable syntax and data structures for beginners.',
  topics: pythonFixtureTopics,
  load: async () => pythonFixtureQuestions,
}

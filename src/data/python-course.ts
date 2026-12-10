import type { Language, Topic } from './curriculum'
import type { LessonEntry } from './lesson-index'

/**
 * The shipped Python course. Only metadata lives here: lesson bodies and the
 * question bank are loaded on demand so the initial bundle stays small.
 */
export const pythonTopics: Topic[] = [
  { id: 'py-getting-started', title: 'Getting started', description: 'Run your first program, read output and learn how indentation shapes a Python file.', level: 1, questionCount: 14 },
  { id: 'py-variables-data', title: 'Variables and data', description: 'Store values, work with the built-in types and convert between them.', level: 2, questionCount: 20 },
  { id: 'py-control-flow', title: 'Control flow', description: 'Make decisions and repeat work with conditions and loops.', level: 3, questionCount: 20 },
  { id: 'py-collections', title: 'Strings and collections', description: 'Process text, lists, tuples, sets and dictionaries.', level: 4, questionCount: 20 },
  { id: 'py-functions', title: 'Reusable programs', description: 'Define functions, pass arguments, manage scope and import modules.', level: 5, questionCount: 16 },
  { id: 'py-practical', title: 'Practical Python', description: 'Handle errors, read and write files, and model data with classes.', level: 6, questionCount: 10 },
]

export const pythonLessonEntries: LessonEntry[] = [
  { id: 'python-introduction', title: 'Introduction to Python', topic: 'py-getting-started', minutes: 4, tags: ['python', 'print', 'interpreter'] },
  { id: 'python-syntax-indentation', title: 'Syntax and indentation', topic: 'py-getting-started', minutes: 4, tags: ['python', 'blocks', 'comments'] },
  { id: 'python-input-output', title: 'Input and output', topic: 'py-getting-started', minutes: 4, tags: ['python', 'input', 'print'] },
  { id: 'python-variables', title: 'Variables', topic: 'py-variables-data', minutes: 4, tags: ['python', 'assignment', 'naming'] },
  { id: 'python-data-types', title: 'Data types', topic: 'py-variables-data', minutes: 5, tags: ['python', 'int', 'float', 'str', 'bool'] },
  { id: 'python-type-conversion', title: 'Type conversion', topic: 'py-variables-data', minutes: 5, tags: ['python', 'int', 'str', 'float'] },
  { id: 'python-operators', title: 'Operators', topic: 'py-variables-data', minutes: 5, tags: ['python', 'arithmetic', 'comparison', 'logic'] },
  { id: 'python-conditionals', title: 'Conditionals', topic: 'py-control-flow', minutes: 5, tags: ['python', 'if', 'elif', 'else'] },
  { id: 'python-while-loops', title: 'While loops', topic: 'py-control-flow', minutes: 5, tags: ['python', 'while', 'iteration'] },
  { id: 'python-for-loops', title: 'For loops', topic: 'py-control-flow', minutes: 5, tags: ['python', 'for', 'range'] },
  { id: 'python-loop-control', title: 'Loop control', topic: 'py-control-flow', minutes: 5, tags: ['python', 'break', 'continue'] },
  { id: 'python-strings', title: 'Strings', topic: 'py-collections', minutes: 5, tags: ['python', 'strings', 'methods'] },
  { id: 'python-lists', title: 'Lists', topic: 'py-collections', minutes: 5, tags: ['python', 'lists', 'indexing'] },
  { id: 'python-tuples-sets', title: 'Tuples and sets', topic: 'py-collections', minutes: 5, tags: ['python', 'tuples', 'sets'] },
  { id: 'python-dictionaries', title: 'Dictionaries', topic: 'py-collections', minutes: 5, tags: ['python', 'dictionaries', 'keys'] },
  { id: 'python-functions', title: 'Functions', topic: 'py-functions', minutes: 5, tags: ['python', 'def', 'return'] },
  { id: 'python-scope-arguments', title: 'Scope and arguments', topic: 'py-functions', minutes: 5, tags: ['python', 'scope', 'arguments'] },
  { id: 'python-modules', title: 'Modules', topic: 'py-functions', minutes: 5, tags: ['python', 'import', 'standard library'] },
  { id: 'python-exceptions-files', title: 'Exceptions and files', topic: 'py-practical', minutes: 5, tags: ['python', 'exceptions', 'files'] },
  { id: 'python-oop-basics', title: 'Object-oriented basics', topic: 'py-practical', minutes: 5, tags: ['python', 'classes', 'objects'] },
]

export interface CourseSection { title: string; note: string; lessonIds: string[] }

export const pythonSections: CourseSection[] = [
  { title: 'Getting started', note: 'Programs, output, indentation and input', lessonIds: ['python-introduction', 'python-syntax-indentation', 'python-input-output'] },
  { title: 'Working with data', note: 'Variables, types, conversions and expressions', lessonIds: ['python-variables', 'python-data-types', 'python-type-conversion', 'python-operators'] },
  { title: 'Control flow', note: 'Branching and repetition', lessonIds: ['python-conditionals', 'python-while-loops', 'python-for-loops', 'python-loop-control'] },
  { title: 'Strings and collections', note: 'Text, lists, tuples, sets and dictionaries', lessonIds: ['python-strings', 'python-lists', 'python-tuples-sets', 'python-dictionaries'] },
  { title: 'Reusable programs', note: 'Functions, scope, arguments and modules', lessonIds: ['python-functions', 'python-scope-arguments', 'python-modules'] },
  { title: 'Practical Python', note: 'Exceptions, files and object-oriented basics', lessonIds: ['python-exceptions-files', 'python-oop-basics'] },
]

export const pythonRevisionTitles: Record<string, string> = {
  'revision-getting-started': 'Getting started revision',
  'revision-variables-data': 'Variables and data revision',
  'revision-control-flow': 'Control flow revision',
  'revision-collections': 'Collections revision',
  'revision-functions': 'Functions revision',
  'revision-practical': 'Practical Python revision',
}

export const pythonCourse: Language = {
  id: 'python',
  name: 'Python Programming',
  mark: 'Py',
  description: 'Learn Python from your first print() call to classes, files and modules.',
  topics: pythonTopics,
  // The bank is a dynamic import: Python content never enters the initial bundle.
  load: async () => (await import('./questions/python')).pythonQuestions,
}

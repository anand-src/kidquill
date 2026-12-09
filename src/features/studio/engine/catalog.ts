import { languages } from '../../../data/curriculum'
import { cLessons } from '../../../data/lesson-index'
import { practiceSets } from '../../../data/practice'
import { lessons } from '../../learn/content/c'
import { mappedOptions } from '../../adaptive/engine/misconceptions'
import { localDate, publicationTimezone } from './quiz'
import type { Catalog, Document } from './content'

export async function bundledCatalog(): Promise<Catalog> {
  const course = languages[0]
  const bank = await course.load()
  const catalog: Catalog = [
    { kind: 'language', id: course.id, title: course.name, provenance: { source: 'manual' }, data: { description: course.description } },
  ]
  for (const topic of course.topics) {
    const questions = bank.filter(item => item.topic === topic.id)
    const reading = cLessons.find(item => item.topic === topic.id || (item.id === 'structures-files' && ['structures','files'].includes(topic.id)))
    const objectives = reading ? lessons[reading.id].objectives : [{ id: 'practice', text: topic.description }]
    catalog.push({
      kind: 'topic', id: topic.id, title: topic.title, provenance: { source: 'manual' },
      data: { language: course.id, description: topic.description, order: topic.level, objectives, tags: [...new Set(questions.flatMap(item => item.tags))], prerequisites: [] },
    })
    for (const q of questions) catalog.push({
      kind: 'question', id: q.id, title: q.question, provenance: { source: 'manual' },
      data: { question: q, objective: objectives[0].id, references: [],
        misconceptions: Object.fromEntries(Object.entries(mappedOptions[q.id] ?? {}).filter((entry): entry is [string, NonNullable<typeof entry[1]>] => Boolean(entry[1]))),
        ...(q.type === 'output' ? { verification: { method: 'gcc-c17', evidence: 'Bundled bank: tests/unit/c-output.test.ts' } } : {}) },
    })
    for (const set of practiceSets(questions)) catalog.push({
      kind: 'set', id: `set-${set.ids[0]}`, title: `${topic.title}: ${set.difficulty} ${set.title}`,
      provenance: { source: 'manual' },
      data: { language: course.id, topic: topic.id, lessonId: reading?.id, questionIds: set.ids },
    })
  }
  for (const entry of cLessons) {
    const lesson = lessons[entry.id]
    const { questions, references, ...body } = lesson
    catalog.push({ kind: 'lesson', id: entry.id, title: entry.title, provenance: { source: 'manual' }, data: {
      ...body, language: course.id, topic: entry.topic, description: lesson.definition,
      references: references.map(([label, page]) => ({ label, url: `https://www.w3schools.com/c/${page}` })),
      relatedSets: catalog.filter(doc => doc.kind === 'set' &&
        (doc.data.lessonId === entry.id || doc.data.questionIds.some(question => questions.includes(question)))).map(doc => doc.id),
    } })
  }
  return catalog
}

export function newDocument(kind: Document['kind']): Record<string, unknown> {
  const initial = { id: '', title: '', kind, provenance: { source: 'manual' } }
  const context = { language: 'c', topic: 'fundamentals' }
  const values = {
    language: { description: '' },
    topic: { language: 'c', description: '', order: 13, objectives: [], tags: [], prerequisites: [] },
    lesson: { ...context, description: '', definition: '', objectives: [], explanation: '', syntax: '', example: '',
      input: '', output: '', mistakes: [], takeaway: '', references: [], relatedSets: [] },
    question: { question: { ...context, id: '', question: '', code: null, level: 1, version: 1, type: 'single_choice', difficulty: 'beginner',
      options: [{ id: 'a', text: '' }, { id: 'b', text: '' }], correctOptionIds: ['a'], explanation: '', hint: '', tags: [] },
      objective: '', references: [], misconceptions: {}, verification: null },
    set: { ...context, lessonId: '', questionIds: [] },
    settings: { notes: '', releaseLabel: '' },
    quiz: { ...context, description: '', difficulty: 'beginner', format: 'topic', timeLimitMinutes: null, questions: [] },
    daily: { quizId: '', date: localDate(publicationTimezone()), timezone: publicationTimezone() },
  }
  return { ...initial, data: values[kind] }
}

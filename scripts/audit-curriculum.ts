import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { legacyTopics } from '../src/data/curriculum'
import { cLessons } from '../src/data/lesson-index'
import { practiceSets } from '../src/data/practice'
import { questions } from '../src/data/questions/c'
import { lessons } from '../src/features/learn/content/c'
import { questionConcepts } from '../src/features/learn/engine'

const bank = new Map(questions.map(question => [question.id, question]))
const topics = legacyTopics.map(topic => ({
  id: topic.id,
  sets: practiceSets(questions.filter(question => question.topic === topic.id)),
}))
const sql = readFileSync('supabase/migrations/20261205000200_kidquill_question_keys.sql', 'utf8').split('insert into kidquill_private.lesson_sets')[1]
const published = Array.from(sql.matchAll(/\('c', '([^']+)', array\[([^\]]+)\]\)/g), ([, topic, ids]) => ({
  topic, ids: ids.split(',').map(id => id.trim().slice(1, -1)),
}))
const local = topics.flatMap(topic => topic.sets.map(set => ({ topic: topic.id, ids: set.ids })))
if (bank.size !== 320 || local.length !== 61 || JSON.stringify(local) !== JSON.stringify(published)) throw new Error('Published curriculum mismatch.')

const normalize = (text: string) => text.trim().toLowerCase().replaceAll(/\s+/g, ' ')
const prompts = new Map<string, string[]>()
for (const question of questions) {
  const signature = JSON.stringify([normalize(question.question), normalize(question.code ?? ''), question.options.map(option => normalize(option.text)).sort()])
  prompts.set(signature, [...prompts.get(signature) ?? [], question.id])
}
const audit = {
  questions: questions.length, sets: local.length,
  exactDuplicateItems: [...prompts.values()].filter(ids => ids.length > 1),
  topics,
  lessons: cLessons.map(lesson => ({
    ...lesson, objectives: lessons[lesson.id].objectives,
    references: lessons[lesson.id].references.map(([label, page]) => ({ label, url: `https://www.w3schools.com/c/${page}` })),
    relatedQuestions: lessons[lesson.id].questions.map(id => {
      const question = bank.get(id)
      const set = local.find(set => set.ids.includes(id))
      if (!question || !set) throw new Error(`Bad lesson mapping: ${id}`)
      return { id, topic: question.topic, setId: set.ids[0], difficulty: question.difficulty, concepts: questionConcepts(question) }
    }),
  })),
  questionTags: questions.map(question => ({ id: question.id, concepts: questionConcepts(question), difficulty: question.difficulty })),
}
mkdirSync('artifacts/phase3', { recursive: true })
writeFileSync('artifacts/phase3/curriculum-map.json', `${JSON.stringify(audit, null, 2)}\n`)
console.log({ questions: audit.questions, publishedSets: audit.sets, lessons: audit.lessons.length, exactDuplicateItems: audit.exactDuplicateItems })

import { writeFileSync } from 'node:fs'
import { questions } from '../src/data/questions/c'
import { languages } from '../src/data/curriculum'
import { practiceSets } from '../src/data/practice'

const literal = (text: string) => `'${text.replaceAll("'", "''")}'`
const array = (values: string[]) => `array[${values.map(literal).join(',')}]`
const rows = questions.map(q => `  (${literal(q.id)}, ${literal(q.language)}, ${literal(q.topic)}, ${q.type === 'multiple'}, ${array(q.options.map(option => option.id))}, ${array(q.correctOptionIds)})`)
const sets = languages[0].topics.flatMap(topic => practiceSets(questions.filter(q => q.topic === topic.id))
  .map(set => `  ('c', ${literal(topic.id)}, ${array(set.ids)})`))
writeFileSync('supabase/migrations/20261205000200_kidquill_question_keys.sql', [
  '-- Generated from the published C bank. Do not rewrite this migration after applying it.',
  '-- New or revised answer keys require an additive migration.',
  'insert into kidquill_private.question_keys (id, language, topic, multiple, option_ids, correct_ids) values',
  `${rows.join(',\n')};`,
  'insert into kidquill_private.lesson_sets (language, topic, question_ids) values',
  `${sets.join(',\n')};`,
  '',
].join('\n'))

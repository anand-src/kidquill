// Generates the additive Python content seed from the verified TypeScript
// curriculum. The TypeScript bank stays the single source of truth.
import { writeFileSync } from 'node:fs'
import { pythonQuestions } from '../src/data/questions/python'
import { pythonLessons } from '../src/features/learn/content/python'
import { pythonLessonSets } from '../src/data/python-sets'

const quote = (value: string) => `'${value.replaceAll("'", "''")}'`
const array = (values: string[]) => `array[${values.map(quote).join(', ')}]`
const byId = new Map(pythonQuestions.map(question => [question.id, question]))
function topicFor(ids: string[]) {
  const topics = new Set(ids.map(id => byId.get(id)?.topic))
  if (topics.size !== 1 || topics.has(undefined)) throw new Error(`Set does not resolve to one topic: ${ids.join(', ')}`)
  return [...topics][0]!
}
const keys = pythonQuestions.map(question =>
  `(${quote(question.id)}, 'python', ${quote(question.topic)}, ${question.type === 'multiple'}, ${array(question.options.map(option => option.id))}, ${array(question.correctOptionIds)})`)
const versions = pythonQuestions.map(question =>
  `(${quote(question.id)}, ${question.version}, 'python', ${quote(question.topic)}, ${question.type === 'multiple'}, ${array(question.options.map(option => option.id))}, ${array(question.correctOptionIds)})`)
const objectives = Object.entries(pythonLessons).map(([id, lesson]) =>
  `(${quote(id)}, ${array(lesson.objectives.map(objective => objective.id))})`)
const sets = Object.entries(pythonLessonSets).map(([, ids]) => {
  const topic = topicFor(ids)
  return `('python', ${quote(topic)}, ${array(ids)})`
})
const questionIds = array(pythonQuestions.map(question => question.id))
const lessonIds = array(Object.keys(pythonLessons))
const sql = `-- Additive Python content registration, generated from the verified
-- TypeScript curriculum by scripts/generate-python-seed.ts. Do not edit by hand.
-- Replay-safe: conflicting rows are detected by value, existing rows are never replaced.

begin;

do $$
begin
  if exists (
    select 1 from (values
      ${keys.join(',\n      ')}
    ) seed(id, language, topic, multiple, option_ids, correct_ids)
    join kidquill_private.question_keys existing using (id)
    where (existing.language, existing.topic, existing.multiple, existing.option_ids, existing.correct_ids)
      is distinct from (seed.language, seed.topic, seed.multiple, seed.option_ids, seed.correct_ids)
  ) then
    raise exception 'Existing question key conflicts with the Python seed';
  end if;
  if exists (
    select 1 from kidquill_private.question_versions existing
    where existing.id = any(${questionIds})
      and not exists (
        select 1 from (values
          ${versions.join(',\n          ')}
        ) seed(id, version, language, topic, multiple, option_ids, correct_ids)
        where seed.id = existing.id and seed.version = existing.version
          and (existing.language, existing.topic, existing.multiple, existing.option_ids, existing.correct_ids)
            is not distinct from (seed.language, seed.topic, seed.multiple, seed.option_ids, seed.correct_ids)
      )
  ) then
    raise exception 'Existing question version conflicts with the Python seed';
  end if;
  if exists (
    select 1 from (values
      ${objectives.join(',\n      ')}
    ) seed(lesson_id, ids)
    join kidquill_private.reading_objectives existing using (lesson_id)
    where existing.ids is distinct from seed.ids
  ) then
    raise exception 'Existing reading objectives conflict with the Python seed';
  end if;
  if exists (
    select 1 from kidquill_private.lesson_sets existing
    where existing.language = 'python'
      and not exists (
        select 1 from (values
          ${sets.join(',\n          ')}
        ) seed(language, topic, question_ids)
        where seed.language = existing.language and seed.topic = existing.topic and seed.question_ids = existing.question_ids
      )
  ) then
    raise exception 'Existing Python lesson set conflicts with the Python seed';
  end if;
end $$;

insert into kidquill_private.question_keys (id, language, topic, multiple, option_ids, correct_ids) values
  ${keys.join(',\n  ')}
on conflict (id) do nothing;

insert into kidquill_private.question_versions (id, version, language, topic, multiple, option_ids, correct_ids) values
  ${versions.join(',\n  ')}
on conflict (id, version) do nothing;

insert into kidquill_private.reading_objectives (lesson_id, ids) values
  ${objectives.join(',\n  ')}
on conflict (lesson_id) do nothing;

insert into kidquill_private.lesson_sets (language, topic, question_ids) values
  ${sets.join(',\n  ')}
on conflict do nothing;

do $$
declare missing integer;
begin
  select 100 - count(*) into missing from kidquill_private.question_keys where id = any(${questionIds});
  if missing <> 0 then raise exception 'Python question key seed incomplete: % missing', missing; end if;
  select ${pythonQuestions.length} - count(*) into missing from kidquill_private.question_versions where id = any(${questionIds}) and language = 'python';
  if missing <> 0 then raise exception 'Python question version seed incomplete: % missing', missing; end if;
  select ${Object.keys(pythonLessons).length} - count(*) into missing from kidquill_private.reading_objectives where lesson_id = any(${lessonIds});
  if missing <> 0 then raise exception 'Python reading objective seed incomplete: % missing', missing; end if;
  select ${sets.length} - count(*) into missing from kidquill_private.lesson_sets where language = 'python';
  if missing <> 0 then raise exception 'Python lesson set seed incomplete: % missing', missing; end if;
end $$;

commit;
`
writeFileSync('supabase/migrations/20261210000200_kidquill_python_content.sql', sql)
console.log(`Wrote ${pythonQuestions.length} keys, ${versions.length} versions, ${objectives.length} objective rows and ${sets.length} lesson sets.`)

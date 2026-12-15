import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'

// Production-shaped inventory: a 25-lesson Java course, 1,103 quizzes with
// repeated question IDs, a future-listed quiz and daily slots for today, the
// past and the future. The previous definition is kept so both outputs can be
// compared on the same rows.
const LEGACY = `
create or replace function public.kidquill_inventory_legacy()
returns jsonb language sql stable security definer set search_path to ''
as $legacy$
 with practice as (
   select id, language, topic from kidquill_private.question_keys
 ), quiz_questions as (
   select q ->> 'id' as id, q ->> 'language' as language, q ->> 'topic' as topic
   from public.kidquill_studio_versions v
   cross join lateral jsonb_array_elements(case when jsonb_typeof(v.payload #> '{data,questions}') = 'array'
     then v.payload #> '{data,questions}' else '[]'::jsonb end) q
   where v.kind = 'quiz' and v.state = 'published'
     and kidquill_private.live_topic(v.payload #>> '{data,language}', v.payload #>> '{data,topic}')
 ), published as (
   select id, language, topic from quiz_questions where id is not null
 ), new_published as (
   select * from published p
   where not exists(select 1 from practice where practice.id = p.id)
 ), live_published as (
   select * from new_published where kidquill_private.live_topic(language, topic)
 ), all_live as (
   select id, language, topic from practice
   union all
   select id, language, topic from live_published
 )
 select jsonb_build_object(
   'total', (select count(distinct id) from all_live),
   'byLanguage', (select coalesce(jsonb_object_agg(language, n), '{}'::jsonb)
     from (select language, count(distinct id) n from all_live group by 1) s),
   'byTopic', (select coalesce(jsonb_object_agg(language || ':' || topic, n), '{}'::jsonb)
     from (select language, topic, count(distinct id) n from all_live group by 1,2) s),
   'practice', jsonb_build_object(
     'total', (select count(distinct id) from practice),
     'byLanguage', (select coalesce(jsonb_object_agg(language, n), '{}'::jsonb)
       from (select language, count(distinct id) n from practice group by 1) s),
     'byTopic', (select coalesce(jsonb_object_agg(language || ':' || topic, n), '{}'::jsonb)
       from (select language, topic, count(distinct id) n from practice group by 1,2) s)),
   'published', jsonb_build_object(
     'total', (select count(distinct id) from live_published),
     'byLanguage', (select coalesce(jsonb_object_agg(language, n), '{}'::jsonb)
       from (select language, count(distinct id) n from live_published group by 1) s),
     'byTopic', (select coalesce(jsonb_object_agg(language || ':' || topic, n), '{}'::jsonb)
       from (select language, topic, count(distinct id) n from live_published group by 1,2) s)))
$legacy$`

const pad = (value: number) => String(value).padStart(2, '0')
let db: Awaited<ReturnType<typeof openIsolatedPostgres>>

interface Inventory {
  total: number
  byLanguage: Record<string, number>
  practice: { total: number }
  published: { total: number; byLanguage: Record<string, number> }
}

const read = async (name: string) => (await db.query<{ value: Inventory }>(`select public.${name}() as value`)).rows[0].value

beforeAll(async () => {
  db = await openIsolatedPostgres()
  const javaKeys = Array.from({ length: 100 }, (_, index) => ({
    id: `java-key-${pad(index + 1)}`, language: 'java', topic: `java-unit-${pad((index % 25) + 1)}`, multiple: false,
    option_ids: ['a', 'b'], correct_ids: ['a'],
  }))
  const cKeys = Array.from({ length: 30 }, (_, index) => ({
    id: `c-key-${pad(index + 1)}`, language: 'c', topic: 'operators', multiple: false, option_ids: ['a', 'b'], correct_ids: ['a'],
  }))
  const pythonKeys = Array.from({ length: 10 }, (_, index) => ({
    id: `py-key-${pad(index + 1)}`, language: 'python', topic: 'py-getting-started', multiple: false, option_ids: ['a', 'b'], correct_ids: ['a'],
  }))
  await db.query(`insert into kidquill_private.question_keys(id, language, topic, multiple, option_ids, correct_ids)
    select id, language, topic, multiple, option_ids, correct_ids from jsonb_to_recordset($1::jsonb)
    as x(id text, language text, topic text, multiple boolean, option_ids text[], correct_ids text[])`,
  [JSON.stringify([...javaKeys, ...cKeys, ...pythonKeys])])
  const question = (id: string, language: string, topic: string) => ({
    id, language, topic, level: 1, difficulty: 'beginner', type: 'single_choice', question: 'What prints?',
    code: 'System.out.println(1);', options: [{ id: 'a', text: '1' }, { id: 'b', text: '2' }],
    correctOptionIds: ['a'], explanation: 'It prints one.', tags: [], version: 1,
  })
  const versions: Record<string, unknown>[] = []
  const quiz = (id: string, language: string, topic: string, questions: unknown[], listedFrom?: string) => versions.push({
    kind: 'quiz', content_id: id, version: 1, state: 'published', sequence: 1, listed_from: listedFrom ?? null,
    payload: { id, title: `Quiz ${id}`, kind: 'quiz', provenance: { source: 'manual' },
      data: { language, topic, description: 'Fixture.', difficulty: 'beginner', format: 'topic', timeLimitMinutes: null, questions } },
  })
  for (let index = 1; index <= 25; index++) versions.push({
    kind: 'topic', content_id: `java-unit-${pad(index)}`, version: 1, state: 'published', sequence: 1,
    payload: { id: `java-unit-${pad(index)}`, title: `Java unit ${index}`, kind: 'topic', provenance: { source: 'manual' },
      data: { language: 'java', description: `Unit ${index}.`, order: index, objectives: [{ id: 'practice', text: 'Practise.' }], tags: [], prerequisites: [] } },
  })
  // 1,000 Java quizzes: ten questions each, drawn from the same 100 keyed IDs.
  for (let index = 1; index <= 25; index++) for (let number = 1; number <= 40; number++) {
    quiz(`java-start-${pad(index)}-${pad(number)}`, 'java', `java-unit-${pad(index)}`,
      Array.from({ length: 10 }, (_, offset) => question(`java-key-${pad(((index * 40 + number + offset) % 100) + 1)}`, 'java', `java-unit-${pad(index)}`)))
  }
  // Five C and two Python quizzes with new question IDs; one ID is shared twice.
  for (let index = 1; index <= 5; index++) quiz(`c-quiz-${index}`, 'c', 'operators', [question(`c-new-${index}`, 'c', 'operators'), question('c-key-01', 'c', 'operators')])
  quiz('py-quiz-1', 'python', 'py-getting-started', [question('py-new-1', 'python', 'py-getting-started'), question('py-new-2', 'python', 'py-getting-started')])
  quiz('py-quiz-2', 'python', 'py-getting-started', [question('py-new-2', 'python', 'py-getting-started'), question('py-new-3', 'python', 'py-getting-started')])
  // A quiz on an unknown topic never counts.
  quiz('unknown-quiz', 'java', 'not-a-topic', [question('java-orphan', 'java', 'not-a-topic')])
  for (let index = 0; index < 6; index++) versions.push({
    kind: 'daily', content_id: `daily-${index}`, version: 1, state: 'published', sequence: 1, daily_language: ['java', 'c', 'python'][index % 3],
    payload: { id: `daily-${index}`, title: `Daily ${index}`, kind: 'daily', provenance: { source: 'manual' },
      data: { quizId: 'java-start-01-01', date: new Date(Date.now() + (index - 2) * 86_400_000).toISOString().slice(0, 10), timezone: 'Asia/Kolkata' } },
  })
  await db.query(`insert into public.kidquill_studio_versions(kind, content_id, version, state, sequence, payload, listed_from, daily_language)
    select kind, content_id, version, state, sequence, payload, listed_from, daily_language
    from jsonb_to_recordset($1::jsonb) as x(kind text, content_id text, version int, state text, sequence int, payload jsonb, listed_from timestamptz, daily_language text)`,
  [JSON.stringify(versions)])
  await db.exec(LEGACY)
}, 180_000)

afterAll(async () => { await db?.close() })

describe('question inventory performance', () => {
  it('keeps the JSON shape, distinct counts and role access identical', async () => {
    const startedLegacy = performance.now()
    const legacy = await read('kidquill_inventory_legacy')
    const legacyMs = performance.now() - startedLegacy
    const started = performance.now()
    const optimized = await read('kidquill_question_inventory')
    const optimizedMs = performance.now() - started
    console.log(`inventory timing (isolated PGlite): legacy ${Math.round(legacyMs)} ms, optimized ${Math.round(optimizedMs)} ms`)
    expect(optimized).toEqual(legacy)
    expect(Object.keys(optimized).sort()).toEqual(['byLanguage', 'byTopic', 'practice', 'published', 'total'])
    // Practice bank is the full key table; published adds only distinct new IDs.
    const keyCount = (await db.query<{ n: number }>('select count(*)::int as n from kidquill_private.question_keys')).rows[0].n
    expect(optimized.practice.total).toBe(keyCount)
    expect(optimized.published.total).toBe(8)
    expect(optimized.total).toBe(keyCount + 8)
    expect(optimized.published.byLanguage).toEqual({ c: 5, python: 3 })
    for (const role of ['anon', 'authenticated']) {
      const value = await db.transaction(async tx => {
        await tx.exec(`set local role ${role}`)
        return (await tx.query<{ value: Inventory }>('select public.kidquill_question_inventory() as value')).rows[0].value
      })
      expect(value).toEqual(optimized)
    }
    expect(optimizedMs).toBeLessThan(legacyMs)
  }, 300_000)

  it('hides future-listed quizzes and updates when they become eligible', async () => {
    const base = await read('kidquill_question_inventory')
    await db.query(`insert into public.kidquill_studio_versions(kind, content_id, version, state, sequence, payload, listed_from)
      values ('quiz','future-quiz',1,'published',1,$1, statement_timestamp() + interval '1 day')`, [JSON.stringify({
      id: 'future-quiz', title: 'Future quiz', kind: 'quiz', provenance: { source: 'manual' },
      data: { language: 'c', topic: 'operators', description: 'Scheduled.', difficulty: 'beginner', format: 'topic', timeLimitMinutes: null,
        questions: [{ id: 'c-future-1', language: 'c', topic: 'operators', level: 1, difficulty: 'beginner', type: 'single_choice', question: 'Future?', code: null, options: [{ id: 'a', text: '1' }, { id: 'b', text: '2' }], correctOptionIds: ['a'], explanation: 'Later.', tags: [], version: 1 }] },
    })])
    const future = await read('kidquill_question_inventory')
    expect(future).toEqual(base)
    // The legacy definition has no listed_from check and wrongly counts it.
    expect((await read('kidquill_inventory_legacy')).published.total).toBe(base.published.total + 1)
    // Once released, the count updates without any hardcoded number.
    await db.query(`update public.kidquill_studio_versions set listed_from = statement_timestamp() - interval '1 minute' where content_id='future-quiz'`)
    const released = await read('kidquill_question_inventory')
    expect(released.published.total).toBe(base.published.total + 1)
    expect(released.total).toBe(base.total + 1)
  }, 300_000)
})

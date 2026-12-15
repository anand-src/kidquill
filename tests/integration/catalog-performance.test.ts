import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'

// Production-shaped catalogue: 25 Java lessons, 1,103 quizzes and 1,101 daily
// schedules. The legacy definition is kept here so both functions run against
// the same rows and their JSON can be compared exactly.
const LEGACY = `
create or replace function public.kidquill_catalog_legacy()
 returns jsonb language sql stable security definer set search_path to ''
as $legacy$
 select coalesce(jsonb_agg(jsonb_build_object(
  'kind',v.kind,'id',v.content_id,'version',v.version,'publishedAt',v.published_at,
  'document',jsonb_build_object('kind',v.kind,'id',v.content_id,'title',v.payload->'title',
   'provenance',jsonb_build_object('source','manual'),'data',case when v.kind='quiz' and v.content_id ~ '^java-start-[0-9]{2}-[0-9]{2}$' and v.version=1
    and v.payload#>>'{data,language}'='java' then kidquill_private.student_data('quiz',jsonb_set(v.payload->'data','{questions}','[]'::jsonb),v.version) || '{"questions":[]}'::jsonb
    else kidquill_private.student_data(v.kind,v.payload->'data',v.version) end)
 ) || case when v.kind='daily' then jsonb_build_object('availableForMs',floor(extract(epoch from (
     (((statement_timestamp() at time zone zone.name)::date + 1)::timestamp at time zone zone.name)
       - statement_timestamp())) * 1000)::bigint)
   else '{}'::jsonb end order by v.kind,v.content_id), '[]'::jsonb)
 from public.kidquill_studio_versions v
 left join pg_timezone_names zone on v.kind='daily' and zone.name=v.payload#>>'{data,timezone}'
 where (v.listed_from is null or v.listed_from <= statement_timestamp())
 and v.state='published' and v.kind in ('language','topic','lesson','question','set','quiz','daily')
 and (v.kind<>'language' or kidquill_private.supported_course(v.content_id))
 and (v.kind<>'topic' or kidquill_private.supported_course(v.payload#>>'{data,language}'))
 and (v.kind not in ('lesson','question','set','quiz') or kidquill_private.live_topic(
   coalesce(v.payload#>>'{data,question,language}',v.payload#>>'{data,language}'),
   coalesce(v.payload#>>'{data,question,topic}',v.payload#>>'{data,topic}')))
 and (v.kind<>'daily' or (
  v.payload#>>'{data,date}' = (statement_timestamp() at time zone zone.name)::date::text
  and exists(select 1 from public.kidquill_studio_versions q where q.kind='quiz' and q.state='published'
    and q.content_id=v.payload#>>'{data,quizId}'
    and kidquill_private.live_topic(q.payload#>>'{data,language}',q.payload#>>'{data,topic}'))))
$legacy$`

const pad = (value: number) => String(value).padStart(2, '0')
let db: Awaited<ReturnType<typeof openIsolatedPostgres>>
const today = new Date()
const istDate = (offset: number) => {
  const date = new Date(today.getTime() + offset * 86_400_000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

beforeAll(async () => {
  db = await openIsolatedPostgres()
  const question = (id: string, language: string, topic: string) => ({
    id, language, topic, level: 1, difficulty: 'beginner', type: 'single_choice',
    question: 'What does this print?', code: 'System.out.println(1);',
    options: [{ id: 'a', text: '1' }, { id: 'b', text: '2' }], correctOptionIds: ['a'],
    explanation: 'It prints one.', tags: [], version: 1,
  })
  const versions: Record<string, unknown>[] = []
  // Grading keys must exist before a published course row passes its trigger.
  const keys = Array.from({ length: 25 }, (_, index) => ({
    id: `java-key-${pad(index + 1)}`, language: 'java', topic: `java-unit-${pad(index + 1)}`, multiple: false,
    option_ids: ['a', 'b'], correct_ids: ['a'],
  }))
  await db.query(`insert into kidquill_private.question_keys(id, language, topic, multiple, option_ids, correct_ids)
    select id, language, topic, multiple, option_ids, correct_ids from jsonb_to_recordset($1::jsonb)
    as x(id text, language text, topic text, multiple boolean, option_ids text[], correct_ids text[])`, [JSON.stringify(keys)])
  const row = (kind: string, id: string, payload: unknown, extra: Record<string, unknown> = {}) => versions.push({
    kind, content_id: id, version: 1, state: 'published', sequence: 1, payload, ...extra,
  })
  row('language', 'java', { id: 'java', title: 'Java Programming', kind: 'language', provenance: { source: 'manual' }, data: { description: 'Java course.' } })
  for (let index = 1; index <= 25; index++) {
    row('topic', `java-unit-${pad(index)}`, {
      id: `java-unit-${pad(index)}`, title: `Java unit ${index}`, kind: 'topic', provenance: { source: 'manual' },
      data: { language: 'java', description: `Unit ${index}.`, order: index, objectives: [{ id: 'practice', text: `Practise unit ${index}.` }], tags: [], prerequisites: [] },
    })
    row('lesson', `java-lesson-${pad(index)}`, {
      id: `java-lesson-${pad(index)}`, title: `Java lesson ${index}`, kind: 'lesson', provenance: { source: 'manual' },
      data: {
        language: 'java', topic: `java-unit-${pad(index)}`, description: `Lesson ${index}.`, definition: `Lesson ${index} definition.`,
        objectives: [{ id: 'understand', text: 'Understand it.' }], explanation: `Lesson ${index} explanation.`, syntax: 'System.out.println(value);',
        example: 'class Demo {}', output: '0', mistakes: ['A mistake.'], takeaway: 'Practice.', references: [], relatedSets: [],
      },
    })
  }
  const quiz = (id: string, language: string, topic: string, lessonId?: string, listedFrom?: string) => row('quiz', id, {
    id, title: `Quiz ${id}`, kind: 'quiz', provenance: { source: 'manual' },
    data: { language, topic, ...(lessonId ? { lessonId } : {}), description: 'Fixture quiz.', difficulty: 'beginner', format: 'topic', timeLimitMinutes: null, questions: [question(`${id}-q`, language, topic)] },
  }, listedFrom ? { listed_from: listedFrom } : {})
  for (let index = 1; index <= 25; index++) for (let number = 1; number <= 40; number++) {
    quiz(`java-start-${pad(index)}-${pad(number)}`, 'java', `java-unit-${pad(index)}`, `java-lesson-${pad(index)}`)
  }
  for (let index = 1; index <= 101; index++) quiz(`java-quiz-${pad(index)}`, 'java', `java-unit-${pad((index % 25) + 1)}`)
  quiz('c-quiz-fixture', 'c', 'operators')
  quiz('python-quiz-fixture', 'python', 'py-getting-started')
  // A scheduled release in the future must stay hidden.
  quiz('java-quiz-future', 'java', 'java-unit-01', undefined, new Date(Date.now() + 86_400_000).toISOString())
  for (let index = 0; index < 1101; index++) {
    const day = Math.floor(index / 3)
    const course = ['java', 'c', 'python'][index % 3]
    const quizId = course === 'java' ? 'java-start-01-01' : `${course}-quiz-fixture`
    const date = istDate(day)
    row('daily', `daily-${pad(index)}`, {
      id: `daily-${pad(index)}`, title: `Daily ${index}`, kind: 'daily', provenance: { source: 'manual' },
      data: { quizId, date, timezone: 'Asia/Kolkata' },
    }, { daily_language: course })
  }
  for (let chunk = 0; chunk < versions.length; chunk += 400) {
    await db.query(`insert into public.kidquill_studio_versions(kind, content_id, version, state, sequence, payload, listed_from, daily_language)
      select kind, content_id, version, state, sequence, payload, listed_from, daily_language
      from jsonb_to_recordset($1::jsonb) as x(kind text, content_id text, version int, state text, sequence int, payload jsonb, listed_from timestamptz, daily_language text)`,
    [JSON.stringify(versions.slice(chunk, chunk + 400))])
  }
  await db.exec(LEGACY)
}, 180_000)

afterAll(async () => { await db?.close() })

describe('published catalogue performance', () => {
  it('returns identical JSON and evaluates eligibility once', async () => {
    // Both functions run in one statement so statement_timestamp(), and with
    // it availableForMs, is identical for the comparison.
    const pair = (await db.query<{ legacy: unknown; optimized: unknown }>(
      'select public.kidquill_catalog_legacy() as legacy, public.kidquill_published_catalog() as optimized')).rows[0]
    const documents = pair.optimized as { kind: string; id: string }[]
    expect(documents.filter(item => item.kind === 'quiz')).toHaveLength(1103)
    expect(documents.filter(item => item.kind === 'lesson')).toHaveLength(25)
    expect(documents.filter(item => item.kind === 'topic')).toHaveLength(25)
    // Only today's daily slots are exposed, never tomorrow's or later ones.
    const dailies = documents.filter(item => item.kind === 'daily') as { id: string; availableForMs?: number }[]
    expect(dailies).toHaveLength(3)
    expect(dailies.every(item => typeof item.availableForMs === 'number' && item.availableForMs > 0)).toBe(true)
    expect(documents.some(item => item.id === 'java-quiz-future')).toBe(false)
    // Exact JSON equivalence, reported per document when it differs.
    const legacy = pair.legacy as { kind: string; id: string }[]
    expect(legacy).toHaveLength(documents.length)
    const legacyById = new Map(legacy.map(item => [`${item.kind}/${item.id}`, JSON.stringify(item)]))
    const differences = documents.filter(item => legacyById.get(`${item.kind}/${item.id}`) !== JSON.stringify(item)).map(item => `${item.kind}/${item.id}`)
    expect(differences.slice(0, 10)).toEqual([])

    const startedLegacy = performance.now()
    await db.query('select public.kidquill_catalog_legacy()')
    const legacyMs = performance.now() - startedLegacy
    const startedOptimized = performance.now()
    await db.query('select public.kidquill_published_catalog()')
    const optimizedMs = performance.now() - startedOptimized
    console.log(`catalogue timing (isolated PGlite): legacy ${Math.round(legacyMs)} ms, optimized ${Math.round(optimizedMs)} ms`)
    expect(optimizedMs).toBeLessThan(legacyMs)
  }, 300_000)
})

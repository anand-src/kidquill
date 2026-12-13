import { readdir } from 'node:fs/promises'
import { openIsolatedPostgres } from './isolated-postgres'

const folder = 'supabase/migrations'
const migrations = (await readdir(folder)).filter(file => file.endsWith('.sql')).sort()
if (!migrations.length) throw new Error('No migrations were found.')

const db = await openIsolatedPostgres()
try {
  const counts = await db.query<{
    question_keys: number
    question_versions: number
    lesson_sets: number
    readings: number
    published_runs: number
  }>(`select
    (select count(*)::int from kidquill_private.question_keys) as question_keys,
    (select count(*)::int from kidquill_private.question_versions) as question_versions,
    (select count(*)::int from kidquill_private.lesson_sets) as lesson_sets,
    (select count(*)::int from kidquill_private.reading_objectives) as readings,
    (select count(*)::int from kidquill_private.published_quiz_runs) as published_runs`)

  const functions = await db.query<{ name: string }>(`select p.proname as name
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public','kidquill_private')
      and p.proname in ('kidquill_published_catalog','kidquill_start_published','kidquill_grade_published',
        'kidquill_studio_import','kidquill_studio_change','valid_quiz','valid_daily','valid_question',
        'kidquill_question_inventory','kidquill_set_avatar')
    order by 1`)

  const catalogue = await db.transaction(async tx => {
    await tx.exec('set local role anon')
    const result = await tx.query<{ result: unknown }>('select public.kidquill_published_catalog() as result')
    return result.rows[0]?.result
  })

  console.log(JSON.stringify({
    migrations,
    migrationCount: migrations.length,
    schema: counts.rows[0],
    functions: functions.rows.map(row => row.name),
    anonymousPublishedCatalogue: catalogue,
  }, null, 2))
} finally {
  await db.close()
}

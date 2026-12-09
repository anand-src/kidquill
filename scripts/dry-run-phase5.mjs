import { PGlite } from '@electric-sql/pglite'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const output = 'artifacts/phase5/hosted-migration-dry-run.json'
const backupDir = 'artifacts/phase5/hosted-backup-20261208'
const migrations = [
  'supabase/migrations/20261205000100_kidquill_learning.sql',
  'supabase/migrations/20261205000200_kidquill_question_keys.sql',
]
const next = [
  'supabase/migrations/20261208000100_learning_evidence.sql',
  'supabase/migrations/20261208000200_kidquill_studio.sql',
]
const expected = {
  keysHash: '8334da0ac5adfffbd42839b0edec1109',
  setsHash: 'b9564a9108ebedffdca551d7964034bd',
  keys: 320,
  sets: 61,
  distinctSetQuestions: 320,
  brokenSetSlots: 0,
  orphanKeys: 0,
  learningRows: 0,
  adminRows: 0,
  authUsers: 0,
}
const digest = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const db = new PGlite()
const failures = []
const check = (condition, message) => { if (!condition) failures.push(message) }
const query = sql => db.query(sql).then(result => result.rows)
const inventory = () => query(`
  select 'table' as kind, table_schema as schema, table_name as name
  from information_schema.tables where table_schema in ('public','kidquill_private')
  union all
  select 'function', n.nspname, p.proname
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('public','kidquill_private')
  union all
  select 'policy', schemaname, tablename||'.'||policyname
  from pg_policies where schemaname in ('public','kidquill_private')
  union all
  select 'trigger', event_object_schema, event_object_table||'.'||trigger_name
  from information_schema.triggers where trigger_schema in ('public','kidquill_private')
  union all
  select 'view', table_schema, table_name
  from information_schema.views where table_schema in ('public','kidquill_private')
  order by 1,2,3`)
const state = () => query(`
  select
   (select md5(string_agg(id||'|'||language||'|'||topic||'|'||multiple::text||'|'||array_to_string(option_ids,',')||'|'||array_to_string(correct_ids,','), E'\\n' order by id)) from kidquill_private.question_keys) as keys_hash,
   (select md5(string_agg(language||'|'||topic||'|'||array_to_string(question_ids,','), E'\\n' order by language,topic)) from kidquill_private.lesson_sets) as sets_hash,
   (select count(*)::int from kidquill_private.question_keys) as keys,
   (select count(*)::int from kidquill_private.lesson_sets) as sets,
   (select count(distinct q)::int from kidquill_private.lesson_sets s, unnest(s.question_ids) q) as distinct_set_questions,
   (select count(*)::int from kidquill_private.lesson_sets s where exists (select 1 from unnest(s.question_ids) q where not exists (select 1 from kidquill_private.question_keys k where k.id=q))) as broken_set_slots,
   (select count(*)::int from kidquill_private.question_keys k where not exists (select 1 from kidquill_private.lesson_sets s where k.id=any(s.question_ids))) as orphan_keys,
   (select count(*)::int from public.kidquill_learning) as learning_rows,
   (select count(*)::int from kidquill_private.admin_roles) as admin_rows,
   (select count(*)::int from auth.users) as auth_users`)

let report
try {
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
  `)
  for (const file of migrations) await db.exec(readFileSync(file, 'utf8'))
  const before = (await state())[0]
  const beforeInventory = await inventory()
  for (const [key, value] of Object.entries(expected)) {
    check(before[{
      keysHash:'keys_hash', setsHash:'sets_hash', keys:'keys', sets:'sets',
      distinctSetQuestions:'distinct_set_questions', brokenSetSlots:'broken_set_slots',
      orphanKeys:'orphan_keys', learningRows:'learning_rows', adminRows:'admin_rows', authUsers:'auth_users',
    }[key]] === value, `Phase 2 replay mismatch: ${key}`)
  }
  const applied = []
  for (const file of next) {
    const started = Date.now()
    await db.exec(readFileSync(file, 'utf8'))
    applied.push({ file, milliseconds: Date.now() - started, sha256: digest(file) })
  }
  const after = (await state())[0]
  const afterInventory = await inventory()
  const verify = query(`
    select current_setting('transaction_read_only') as read_only,
     (select count(*) from kidquill_private.question_keys)::int as pinned_legacy_and_supplemental_keys,
     (select count(*) from kidquill_private.question_versions where version=1)::int as version_one_keys,
     (select count(*) from kidquill_private.lesson_sets)::int as ordered_sets,
     (select count(*) from kidquill_private.reading_objectives)::int as readings,
     (select count(*) from kidquill_private.admin_roles)::int as assigned_admins`)
  const privileges = query(`
    select c.relname, c.relrowsecurity,
     has_table_privilege('anon', c.oid, 'select') as anon_read,
     has_table_privilege('authenticated', c.oid, 'select') as authenticated_select,
     has_table_privilege('authenticated', c.oid, 'insert') as authenticated_direct_insert
    from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname in ('public','kidquill_private') and c.relname in
     ('question_keys','question_versions','lesson_sets','admin_roles','kidquill_learning','kidquill_evidence',
      'kidquill_studio_versions','kidquill_studio_audit','kidquill_question_reports') order by c.relname`)
  const functions = query(`
    select p.proname, p.prosecdef, p.proconfig, has_function_privilege('anon',p.oid,'execute') as anon_execute
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname like 'kidquill_%' order by p.proname`)
  const [verified] = await verify
  const privilegeRows = await privileges
  const functionRows = await functions
  const supplemental = await query(`
    select topic, count(*)::int as keys from kidquill_private.question_versions group by topic
    having topic in ('structures','files') order by topic`)
  const supplementalSets = await query(`
    select topic, count(*)::int as sets from kidquill_private.lesson_sets
    where topic in ('structures','files') group by topic order by topic`)

  check(Number(verified.pinned_legacy_and_supplemental_keys) === 340, 'Expected 340 pinned keys')
  check(Number(verified.version_one_keys) === 340, 'Expected 340 version-one keys')
  check(Number(verified.ordered_sets) === 65, 'Expected 65 ordered sets')
  check(Number(verified.readings) === 14, 'Expected 14 reading objective records')
  check(Number(verified.assigned_admins) === 0, 'Dry run must not create an administrator')
  check(after.keys === 340 && after.sets === 65 && after.distinct_set_questions === 340, 'Post-migration content counts are wrong')
  check(after.broken_set_slots === 0 && after.orphan_keys === 0, 'Post-migration set references are broken')
  check(privilegeRows.every(row => row.relrowsecurity), 'Every application table must have RLS enabled')
  check(privilegeRows.every(row => row.anon_read === false), 'Anon must not read application tables')
  check(privilegeRows.every(row => row.authenticated_direct_insert === false), 'Authenticated must not insert directly')
  check(functionRows.every(row => row.anon_execute === false), 'Anon must not execute application functions')
  check(supplemental.length === 2 && supplemental.every(row => row.keys === 10), 'Supplemental key counts are wrong')
  check(supplementalSets.length === 2 && supplementalSets.every(row => row.sets === 2), 'Supplemental set counts are wrong')
  check(!afterInventory.some(row => row.kind === 'trigger' || row.kind === 'view'), 'Unexpected triggers or views')

  mkdirSync(backupDir, { recursive: true })
  for (const file of migrations) copyFileSync(file, join(backupDir, file.split('/').at(-1)))
  const manifest = {
    project: 'xjnjusihusezvrkskvle',
    projectUrl: 'https://xjnjusihusezvrkskvle.supabase.co',
    capturedAt: new Date().toISOString(),
    method: 'Logical backup: verified-identical Phase 2 schema and seed migrations plus a zero-row user-data assertion.',
    migrations: migrations.map(file => ({ file, sha256: digest(file) })),
    preState: before,
    userData: { authUsers: before.auth_users, learningRows: before.learning_rows, admins: before.admin_rows, storageObjects: 0 },
    restore: 'Create a clean PostgreSQL database with the Supabase auth role/schema shim, then apply the two Phase 2 migrations in order. Re-run scripts/dry-run-phase5.mjs to verify hashes before applying Phase 5.',
  }
  writeFileSync(join(backupDir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`)
  report = {
    project: 'xjnjusihusezvrkskvle',
    dryRun: failures.length ? 'failed' : 'passed',
    methodology: 'Fresh isolated PostgreSQL, Phase 2 migrations replayed, hosted row hashes compared, then both Phase 5 migrations applied in order.',
    fileHashes: [...migrations, ...next].map(file => ({ file, sha256: digest(file) })),
    before,
    beforeInventory,
    applied,
    after,
    afterInventory,
    verified,
    privileges: privilegeRows,
    functions: functionRows,
    supplemental,
    supplementalSets,
    failures,
    backupDir,
  }
} catch (error) {
  failures.push(error instanceof Error ? error.message : String(error))
  report = { project: 'xjnjusihusezvrkskvle', dryRun: 'failed', failures }
} finally {
  await db.close()
}
mkdirSync('artifacts/phase5', { recursive: true })
writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify({ dryRun: report.dryRun, failures: report.failures, before: report.before, after: report.after, verified: report.verified, backupDir: report.backupDir }, null, 2))
if (report.dryRun !== 'passed') process.exitCode = 1

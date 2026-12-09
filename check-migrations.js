/* eslint-disable @typescript-eslint/no-require-imports */
const { PGlite } = require('@electric-sql/pglite');
const fs = require('fs');

async function check() {
  const postgres = new PGlite();
  try {
    await postgres.exec(`
      create role anon nologin;
      create role authenticated nologin;
      create role service_role nologin bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;
    `);
    // Apply the 4 migrations in order
    const migrations = [
      'supabase/migrations/20261205000100_kidquill_learning.sql',
      'supabase/migrations/20261205000200_kidquill_question_keys.sql',
      'supabase/migrations/20261208000100_learning_evidence.sql',
      'supabase/migrations/20261209000100_kidquill_publishing.sql'
    ];
    for (const m of migrations) {
      try {
        const sql = fs.readFileSync(m, 'utf8');
        await postgres.exec(sql);
        console.log('Applied:', m);
      } catch (e) {
        console.log('Skipped (may already exist):', m, e.message.slice(0, 100));
      }
    }
    
    // Check migration ledger
    const mr = await postgres.exec("select version, name from supabase_migrations.schema_migrations order by version");
    console.log('Migration ledger:', JSON.stringify(mr.rows));
    
    // Check row counts
    const counts = await postgres.exec("select (select count(*) from kidquill_private.question_keys) as qk, (select count(*) from kidquill_private.question_versions) as qv, (select count(*) from kidquill_private.lesson_sets) as ls, (select count(*) from kidquill_private.reading_objectives) as ro, (select count(*) from kidquill_private.admin_roles) as ar");
    console.log('Row counts:', JSON.stringify(counts.rows[0]));
    
    // Check Phase 7 objects
    const phase7 = await postgres.exec("select to_regclass('kidquill_private.published_quiz_runs') as published_runs, to_regprocedure('public.kidquill_published_catalog') as catalogue, to_regprocedure('public.kidquill_start_published') as start, to_regprocedure('public.kidquill_grade_published') as grade");
    console.log('Phase 7 objects:', JSON.stringify(phase7.rows[0]));
    
  } catch (error) {
    console.error('Fatal error:', error);
  } finally {
    await postgres.close();
  }
}

check();
-- OWNER ONLY — Phase 7 migration-ledger reconciliation.
--
-- Situation: every object created by 20261209000100_kidquill_publishing.sql is
-- present on the hosted project, but supabase_migrations.schema_migrations does
-- not contain the version row. `supabase db push` therefore wants to re-run the
-- file, whose `create table`, `create unique index` and `create function`
-- statements are not idempotent, so the push would abort part-way.
--
-- This script records the version only. It changes no schema object and no
-- learner row. Run it only after confirming, with the queries below, that the
-- hosted schema really is the reviewed Phase 7 schema.
--
-- Preferred path (needs a linked project and an access token):
--   supabase link --project-ref xjnjusihusezvrkskvle
--   supabase migration repair --status applied 20261209000100
--   supabase migration list
--
-- Fallback path, if the CLI cannot be linked: run this file in the SQL editor.
-- It is idempotent and fails closed when the schema is incomplete.

begin;

-- 1. Preconditions. Any missing object aborts the transaction with a clear error.
do $$
declare missing text[] := '{}';
begin
  if to_regclass('public.kidquill_studio_versions') is null then missing := missing || 'public.kidquill_studio_versions'; end if;
  if to_regclass('public.kidquill_question_reports') is null then missing := missing || 'public.kidquill_question_reports'; end if;
  if to_regclass('kidquill_private.published_quiz_runs') is null then missing := missing || 'kidquill_private.published_quiz_runs'; end if;
  if to_regprocedure('public.kidquill_published_catalog()') is null then missing := missing || 'public.kidquill_published_catalog()'; end if;
  if to_regprocedure('public.kidquill_start_published(uuid,text,integer)') is null then missing := missing || 'public.kidquill_start_published(uuid,text,integer)'; end if;
  if to_regprocedure('public.kidquill_grade_published(uuid,text,text[])') is null then missing := missing || 'public.kidquill_grade_published(uuid,text,text[])'; end if;
  if to_regprocedure('public.kidquill_studio_change(uuid,text,text,text,integer,integer,jsonb,text)') is null then missing := missing || 'public.kidquill_studio_change(...)'; end if;
  if to_regprocedure('public.kidquill_studio_import(uuid,jsonb,text)') is null then missing := missing || 'public.kidquill_studio_import(uuid,jsonb,text)'; end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'kidquill_studio_versions_kind_check'
      and conrelid = 'public.kidquill_studio_versions'::regclass
      and pg_get_constraintdef(oid) like '%daily%'
  ) then missing := missing || 'kidquill_studio_versions_kind_check(daily)'; end if;
  if not exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'studio_one_daily_slot') then
    missing := missing || 'studio_one_daily_slot';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'kidquill_private.published_quiz_runs'::regclass) then
    missing := missing || 'published_quiz_runs RLS';
  end if;

  if cardinality(missing) > 0 then
    raise exception 'Phase 7 schema is incomplete; do not record the migration. Missing: %', array_to_string(missing, ', ');
  end if;
end $$;

-- 2. Record the applied version exactly once.
insert into supabase_migrations.schema_migrations (version, name, statements)
values ('20261209000100', 'kidquill_publishing', array[]::text[])
on conflict (version) do nothing;

-- 3. Verification: every migration row, then the preserved content counts.
select version, name, cardinality(statements) as recorded_statements
from supabase_migrations.schema_migrations
order by version;

select
  (select count(*) from kidquill_private.question_keys) as question_keys,
  (select count(*) from kidquill_private.question_versions) as question_versions,
  (select count(*) from kidquill_private.lesson_sets) as lesson_sets,
  (select count(*) from kidquill_private.reading_objectives) as readings,
  (select count(*) from public.kidquill_learning) as learning_rows,
  (select count(*) from public.kidquill_evidence) as evidence_rows,
  (select count(*) from public.kidquill_studio_versions) as studio_versions,
  (select count(*) from kidquill_private.published_quiz_runs) as published_runs,
  (select count(*) from kidquill_private.admin_roles) as administrators;

commit;

-- Phase 7 post-migration verification. Read-only.
-- Run after supabase db push --linked and before any publishing acceptance.
begin read only;
set local statement_timeout = '15s';

select exists(
  select 1 from supabase_migrations.schema_migrations
  where version = '20261209000100' and name = 'kidquill_publishing'
) as phase7_migration_recorded;

select (select count(*) from kidquill_private.question_keys) = 340 as question_keys_preserved,
       (select count(*) from kidquill_private.question_versions) = 340 as question_versions_preserved,
       (select count(*) from kidquill_private.lesson_sets) = 65 as lesson_sets_preserved,
       (select count(*) from kidquill_private.reading_objectives) = 14 as readings_preserved,
       (select count(*) from public.kidquill_learning) as learning_rows_now,
       (select count(*) from public.kidquill_evidence) as evidence_rows_now,
       (select count(*) from public.kidquill_studio_versions) as studio_versions_now;

select relrowsecurity as run_table_rls,
       has_table_privilege('anon', 'kidquill_private.published_quiz_runs', 'SELECT') as anon_can_read_runs,
       has_table_privilege('authenticated', 'kidquill_private.published_quiz_runs', 'SELECT') as authenticated_can_read_runs,
       has_table_privilege('service_role', 'kidquill_private.published_quiz_runs', 'SELECT') as service_role_can_read_runs
from pg_class where oid = 'kidquill_private.published_quiz_runs'::regclass;

select has_function_privilege('anon', 'public.kidquill_published_catalog()', 'EXECUTE') as anon_can_read_catalogue,
       has_function_privilege('anon', 'public.kidquill_start_published(uuid,text,integer)', 'EXECUTE') as anon_can_start,
       has_function_privilege('anon', 'public.kidquill_grade_published(uuid,text,text[])', 'EXECUTE') as anon_can_grade,
       has_function_privilege('anon', 'public.kidquill_studio_import(uuid,jsonb,text)', 'EXECUTE') as anon_can_import,
       has_function_privilege('authenticated', 'public.kidquill_start_published(uuid,text,integer)', 'EXECUTE') as signed_in_can_start,
       has_function_privilege('authenticated', 'public.kidquill_grade_published(uuid,text,text[])', 'EXECUTE') as signed_in_can_grade,
       has_function_privilege('authenticated', 'public.kidquill_studio_import(uuid,jsonb,text)', 'EXECUTE') as signed_in_can_import;

select p.proname, p.prosecdef as security_definer, p.proconfig as function_settings
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('kidquill_published_catalog', 'kidquill_start_published', 'kidquill_grade_published',
    'kidquill_studio_import', 'kidquill_studio_change')
order by p.proname;

select pg_get_constraintdef(oid) as studio_kind_constraint
from pg_constraint where conname = 'kidquill_studio_versions_kind_check';

select indexname from pg_indexes
where schemaname = 'public' and tablename = 'kidquill_studio_versions' and indexname = 'studio_one_daily_slot';

select jsonb_array_length(public.kidquill_published_catalog()) as published_documents_now,
       not exists(
         select 1 from jsonb_array_elements(public.kidquill_published_catalog()) entry
         where entry->'document' ? 'review_note'
            or entry->'document' ? 'reviewer_id'
            or entry->'document' ? 'author_id'
       ) as catalogue_excludes_private_fields;

select count(*) as admin_roles,
       count(*) filter (where u.email_confirmed_at is null) as unconfirmed_admin_roles
from kidquill_private.admin_roles a
left join auth.users u on u.id = a.user_id;

select exists(select 1 from pg_timezone_names where name = 'Asia/Kolkata') as kolkata_timezone_available;

commit;

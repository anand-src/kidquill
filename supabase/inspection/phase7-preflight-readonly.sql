-- Phase 7 preflight. Read-only. Run only after confirming the project reference
-- xjnjusihusezvrkskvle in the Supabase dashboard.
-- Returns metadata, counts and authorization state, never learner row contents.
begin read only;
set local statement_timeout = '15s';

select current_database() as database_name,
       current_setting('server_version') as postgres_version,
       pg_size_pretty(pg_database_size(current_database())) as database_size,
       now() as inspected_at;

select version, name
from supabase_migrations.schema_migrations
order by version;

select count(*) as auth_users,
       count(*) filter (where email_confirmed_at is not null) as confirmed_users,
       count(*) filter (where email_confirmed_at is null) as unconfirmed_users,
       count(*) filter (where banned_until is not null and banned_until > now()) as banned_users,
       max(last_sign_in_at) as last_sign_in_at
from auth.users;

select provider, count(*) as identities
from auth.identities
group by provider
order by provider;

select item, value
from (
  select 'public.kidquill_learning' as item, count(*)::text as value from public.kidquill_learning
  union all select 'public.kidquill_evidence', count(*)::text from public.kidquill_evidence
  union all select 'public.kidquill_studio_versions', count(*)::text from public.kidquill_studio_versions
  union all select 'public.kidquill_studio_audit', count(*)::text from public.kidquill_studio_audit
  union all select 'public.kidquill_question_reports', count(*)::text from public.kidquill_question_reports
  union all select 'kidquill_private.question_keys', count(*)::text from kidquill_private.question_keys
  union all select 'kidquill_private.question_versions', count(*)::text from kidquill_private.question_versions
  union all select 'kidquill_private.lesson_sets', count(*)::text from kidquill_private.lesson_sets
  union all select 'kidquill_private.reading_objectives', count(*)::text from kidquill_private.reading_objectives
  union all select 'kidquill_private.admin_roles', count(*)::text from kidquill_private.admin_roles
) counts
order by item;

select to_regclass('kidquill_private.published_quiz_runs') is not null as phase7_run_table_exists,
       to_regprocedure('public.kidquill_published_catalog()') is not null as phase7_catalogue_exists,
       to_regprocedure('public.kidquill_start_published(uuid,text,integer)') is not null as phase7_start_exists,
       to_regprocedure('public.kidquill_grade_published(uuid,text,text[])') is not null as phase7_grade_exists,
       to_regprocedure('public.kidquill_studio_import(uuid,jsonb,text)') is not null as phase7_import_exists;

select schemaname, tablename, policyname, roles::text, cmd
from pg_policies
where schemaname in ('public', 'kidquill_private')
order by schemaname, tablename, policyname;

select n.nspname as schema_name, c.relname as relation, r.rolname as role,
       has_table_privilege(r.oid, c.oid, 'SELECT') as can_select,
       has_table_privilege(r.oid, c.oid, 'INSERT') as can_insert,
       has_table_privilege(r.oid, c.oid, 'UPDATE') as can_update,
       has_table_privilege(r.oid, c.oid, 'DELETE') as can_delete
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
cross join pg_roles r
where n.nspname in ('public', 'kidquill_private')
  and c.relkind in ('r', 'p', 'v', 'm', 'f')
  and r.rolname in ('anon', 'authenticated', 'service_role')
order by 1, 2, 3;

select extname, extversion from pg_extension order by extname;

select exists(select 1 from pg_timezone_names where name = 'Asia/Kolkata') as kolkata_timezone_available;

commit;

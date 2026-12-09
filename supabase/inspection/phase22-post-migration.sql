-- Read-only acceptance checks. Run after both migrations on the approved target.
begin read only;
set local statement_timeout = '10s';

select version, name
from supabase_migrations.schema_migrations
where version in ('20261205000100', '20261205000200')
order by version;

select (select count(*) from kidquill_private.question_keys) as question_keys,
       (select count(*) from kidquill_private.lesson_sets) as lesson_sets,
       (select count(*) from kidquill_private.admin_roles) as assigned_admins;

select n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where c.relkind = 'r'
  and (n.nspname = 'kidquill_private' or (n.nspname = 'public' and c.relname = 'kidquill_learning'))
order by 1, 2;

select schemaname, tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where (schemaname = 'public' and tablename = 'kidquill_learning')
   or schemaname = 'kidquill_private';

select indexname, indexdef from pg_indexes
where schemaname = 'public' and tablename = 'kidquill_learning'
order by indexname;

select r.rolname,
       has_schema_privilege(r.oid, 'kidquill_private', 'USAGE') as private_usage,
       has_table_privilege(r.oid, 'public.kidquill_learning', 'SELECT') as learning_select,
       has_any_column_privilege(r.oid, 'public.kidquill_learning', 'INSERT') as learning_insert,
       has_any_column_privilege(r.oid, 'public.kidquill_learning', 'UPDATE') as learning_update,
       has_table_privilege(r.oid, 'public.kidquill_learning', 'DELETE') as learning_delete,
       has_table_privilege(r.oid, 'public.kidquill_learning', 'TRUNCATE') as learning_truncate,
       has_function_privilege(r.oid, 'public.kidquill_is_admin()', 'EXECUTE') as admin_rpc,
       has_function_privilege(r.oid, 'public.kidquill_write_learning(uuid,text,text,jsonb,bigint,boolean)', 'EXECUTE') as write_rpc
from pg_roles r
where r.rolname in ('anon', 'authenticated', 'service_role')
order by r.rolname;

select n.nspname, p.proname, p.prosecdef, p.proconfig
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'kidquill_private'
   or (n.nspname = 'public' and p.proname in ('kidquill_is_admin', 'kidquill_write_learning'))
order by 1, 2;

commit;

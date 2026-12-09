-- Run only after verifying the selected project reference in the management UI.
-- Returns catalog metadata and table row estimates, never application row contents.
begin read only;
set local statement_timeout = '10s';

select current_database() as database_name, current_setting('server_version') as postgres_version,
       current_setting('pgrst.db_schemas', true) as session_visible_api_schemas,
       to_regclass('supabase_migrations.schema_migrations') is not null as has_migration_history;

select nspname as schema_name, pg_get_userbyid(nspowner) as schema_owner
from pg_namespace
where nspname not in ('pg_catalog', 'information_schema') and nspname !~ '^pg_(toast|temp)'
order by 1;

select ns.nspname as schema_name, c.relname as relation, c.relkind,
       c.relrowsecurity as rls, c.relforcerowsecurity as force_rls,
       pg_get_userbyid(c.relowner) as relation_owner, s.n_live_tup as estimated_live_rows
from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
left join pg_stat_user_tables s on s.relid = c.oid
where ns.nspname not in ('pg_catalog', 'information_schema') and ns.nspname !~ '^pg_(toast|temp)'
  and c.relkind in ('r','p','v','m','f')
order by 1,2;

select table_schema, table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema in ('public', 'kidquill_private')
order by table_schema, table_name, ordinal_position;

select ns.nspname as schema_name, c.relname as relation, k.conname, pg_get_constraintdef(k.oid) as definition
from pg_constraint k join pg_class c on c.oid = k.conrelid
join pg_namespace ns on ns.oid = c.relnamespace
where ns.nspname in ('public', 'kidquill_private')
order by 1,2,3;

select schemaname, tablename, indexname, indexdef from pg_indexes
where schemaname in ('public','kidquill_private') order by 1,2,3;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies order by 1,2,3;

select ns.nspname as schema_name, r.rolname as role,
       has_schema_privilege(r.oid, ns.oid, 'USAGE') as schema_usage,
       has_schema_privilege(r.oid, ns.oid, 'CREATE') as schema_create
from pg_namespace ns cross join pg_roles r
where r.rolname in ('anon','authenticated','service_role')
  and ns.nspname not in ('pg_catalog','information_schema') and ns.nspname !~ '^pg_(toast|temp)'
order by 1,2;

select ns.nspname as schema_name, c.relname as relation, r.rolname as role,
       has_table_privilege(r.oid, c.oid, 'SELECT') as can_select,
       has_table_privilege(r.oid, c.oid, 'INSERT') as can_insert,
       has_table_privilege(r.oid, c.oid, 'UPDATE') as can_update,
       has_table_privilege(r.oid, c.oid, 'DELETE') as can_delete,
       has_any_column_privilege(r.oid, c.oid, 'SELECT') as any_column_select,
       has_any_column_privilege(r.oid, c.oid, 'INSERT') as any_column_insert,
       has_any_column_privilege(r.oid, c.oid, 'UPDATE') as any_column_update
from pg_class c join pg_namespace ns on ns.oid = c.relnamespace cross join pg_roles r
where ns.nspname in ('public','kidquill_private')
  and c.relkind in ('r','p','v','m','f') and r.rolname in ('anon','authenticated','service_role')
order by 1,2,3;

select coalesce(ns.nspname, '(all schemas)') as schema_name, pg_get_userbyid(d.defaclrole) as owner,
       d.defaclobjtype as object_type, d.defaclacl::text as default_acl
from pg_default_acl d left join pg_namespace ns on ns.oid = d.defaclnamespace
where d.defaclnamespace = 0 or ns.nspname in ('public','kidquill_private')
order by 1,2,3;

select ns.nspname as schema_name, p.proname, pg_get_function_identity_arguments(p.oid) as arguments,
       pg_get_function_result(p.oid) as result, p.prosecdef as security_definer,
       pg_get_userbyid(p.proowner) as function_owner,
       md5(pg_get_functiondef(p.oid)) as definition_fingerprint,
       r.rolname as role, has_function_privilege(r.oid, p.oid, 'EXECUTE') as can_execute
from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace cross join pg_roles r
where ns.nspname in ('public','kidquill_private')
  and p.prokind in ('f','p','w') and r.rolname in ('anon','authenticated','service_role')
order by 1,2,3,8;

-- If the history relation exists and the operator is authorized, run separately:
-- select version, name from supabase_migrations.schema_migrations order by version;
-- Confirm actual exposed schemas in Data API settings; a missing session GUC is not proof of exposure.
commit;

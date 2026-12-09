-- Read-only after authorized migration and before enabling the client feature flag.
select current_setting('transaction_read_only') as read_only,
 (select count(*) from kidquill_private.question_keys) as pinned_legacy_and_supplemental_keys,
 (select count(*) from kidquill_private.question_versions where version=1) as version_one_keys,
 (select count(*) from kidquill_private.lesson_sets) as ordered_sets,
 (select count(*) from kidquill_private.reading_objectives) as readings,
 (select count(*) from kidquill_private.admin_roles) as assigned_admins;

select c.relname, c.relrowsecurity,
 has_table_privilege('anon', c.oid, 'select') as anon_read,
 has_table_privilege('authenticated', c.oid, 'select') as authenticated_select,
 has_table_privilege('authenticated', c.oid, 'insert') as authenticated_direct_insert
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname in ('public','kidquill_private') and c.relname in
 ('question_keys','question_versions','lesson_sets','admin_roles','kidquill_learning','kidquill_evidence',
  'kidquill_studio_versions','kidquill_studio_audit','kidquill_question_reports') order by c.relname;

select p.proname,p.prosecdef,p.proconfig,has_function_privilege('anon',p.oid,'execute') as anon_execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname like 'kidquill_%' order by p.proname;

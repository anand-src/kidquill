-- INCIDENT ROLLBACK ONLY. Preserve all rows: this does not drop tables, versions,
-- runs or audit records. Roll back the frontend first, then run this with owner
-- approval. It disables the Phase 7 student endpoints and import endpoint.
begin;

revoke execute on function public.kidquill_published_catalog() from anon, authenticated;
revoke execute on function public.kidquill_start_published(uuid, text, integer) from authenticated;
revoke execute on function public.kidquill_grade_published(uuid, text, text[]) from authenticated;
revoke execute on function public.kidquill_studio_import(uuid, jsonb, text) from authenticated;

-- The pre-Phase 7 Studio write RPC remains executable for a frontend rollback.
-- Existing published versions, private runs and audit rows are intentionally kept.
commit;

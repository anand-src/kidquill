-- OWNER ONLY, separately approved forward rollback. Retains all stored records.
begin;
revoke execute on function public.kidquill_write_evidence(uuid,text,text,jsonb),
 public.kidquill_studio_change(uuid,text,text,text,integer,integer,jsonb,text),
 public.kidquill_report_question(uuid,text,integer,text,text),
 public.kidquill_resolve_report(uuid,uuid) from authenticated;
revoke select on public.kidquill_evidence,public.kidquill_studio_versions,public.kidquill_studio_audit from authenticated;
revoke select(id,question_id,question_version,category,detail,created_at,resolved_at)
 on public.kidquill_question_reports from authenticated;
commit;

-- Optional, separately approved rollback. Preserve all account rows and migration history.
-- Drain pending sync/export if possible and disable the delete-account function separately.
begin;
set local lock_timeout = '5s';
revoke select on public.kidquill_learning from authenticated;
revoke execute on function public.kidquill_is_admin() from authenticated;
revoke execute on function public.kidquill_write_learning(uuid, text, text, jsonb, bigint, boolean) from authenticated;
commit;

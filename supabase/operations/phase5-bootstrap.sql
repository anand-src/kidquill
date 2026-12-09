-- OWNER ONLY. Replace the single marked UUID with the separately approved confirmed Auth user's ID.
-- With the marker intact, this transaction fails before assigning a role.
begin;
do $$
declare approved_user uuid := 'APPROVED_CONFIRMED_AUTH_USER_UUID';
begin
 if not exists(select 1 from auth.users where id=approved_user and email_confirmed_at is not null) then
  raise exception 'Approved confirmed identity not found';
 end if;
 insert into kidquill_private.admin_roles(user_id) values(approved_user) on conflict do nothing;
end $$;
commit;

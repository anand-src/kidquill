-- OWNER ONLY. Replace the marked UUID with the exact, owner-approved Supabase
-- Auth user UUID whose email is already confirmed. With the marker intact this
-- transaction fails before assigning any role.
begin;

do $$
declare approved_user uuid := 'APPROVED_CONFIRMED_AUTH_USER_UUID';
begin
  if not exists (
    select 1 from auth.users
    where id = approved_user and email_confirmed_at is not null
  ) then
    raise exception 'Approved confirmed identity not found';
  end if;

  insert into kidquill_private.admin_roles(user_id)
  values (approved_user)
  on conflict (user_id) do nothing;
end $$;

select a.user_id, u.email_confirmed_at is not null as confirmed
from kidquill_private.admin_roles a
join auth.users u on u.id = a.user_id
order by a.user_id;

commit;

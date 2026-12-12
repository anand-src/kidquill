-- Profile identity v2: storage-backed avatars and an opt-in public-identity
-- update. Existing visibility choices are preserved until the owner explicitly
-- acknowledges the new public-profile model.
begin;

alter table public.kidquill_profiles
  add column avatar_path text,
  add column avatar_updated_at timestamptz,
  -- Null means the account predates the public-identity disclosure. Its
  -- existing hide flags and leaderboard choice stay authoritative.
  add column visibility_acknowledged_at timestamptz,
  -- Random public folder, never the auth user id: avatar URLs are visible on
  -- leaderboards and must not disclose an authentication identifier.
  add column avatar_folder text not null default replace(gen_random_uuid()::text, '-', ''),
  add constraint profiles_avatar_folder_key unique (avatar_folder),
  add constraint profiles_avatar_path_check check (avatar_path is null
    or avatar_path ~ '^[a-z0-9]{16,64}/[a-z0-9-]{1,40}\.(webp|jpeg|jpg|png)$');
alter table public.kidquill_profiles alter column leaderboard_enabled set default true;

-- No existing row is updated here. A learner keeps hide_display_name,
-- hide_stats and leaderboard_enabled until they acknowledge the disclosure.

-- One JSON shape for every caller so the client never sees reviewer or auth data.
create function kidquill_private.kq_profile_json(p_uid uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'username', p.username, 'displayName', p.display_name, 'avatarKey', p.avatar_key,
    'avatarPath', p.avatar_path, 'avatarUpdatedAt', p.avatar_updated_at, 'avatarFolder', p.avatar_folder,
    'leaderboardEnabled', p.leaderboard_enabled, 'publicProfileEnabled', p.public_profile_enabled,
    'hideDisplayName', p.hide_display_name, 'hideStats', p.hide_stats,
    'visibilityAcknowledgedAt', p.visibility_acknowledged_at,
    'moderationStatus', p.moderation_status, 'usernameChangedAt', p.username_changed_at,
    'cooldownSeconds', greatest(0, extract(epoch from
      (p.username_changed_at + interval '30 days' - statement_timestamp())))::bigint)
  from public.kidquill_profiles p where p.user_id = p_uid
$$;

-- Same signature as the deployed RPC so older clients keep working. The
-- leaderboard and visibility arguments are accepted for compatibility: a new
-- profile receives the disclosed public defaults once, while an existing
-- profile keeps its stored choice until kidquill_acknowledge_visibility().
create or replace function public.kidquill_save_profile(p_username text, p_display_name text default null,
  p_avatar_key text default 'quill', p_leaderboard boolean default false,
  p_public_profile boolean default false, p_hide_display_name boolean default false,
  p_hide_stats boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  name text := lower(btrim(coalesce(p_username, '')));
  state text;
  clean_name text := nullif(btrim(coalesce(p_display_name, '')), '');
  avatar text := coalesce(p_avatar_key, 'quill');
  existing public.kidquill_profiles%rowtype;
  wait_seconds bigint;
begin
  if uid is null then raise exception 'Sign in to edit your profile' using errcode = '42501'; end if;
  state := kidquill_private.kq_username_state(name);
  if state <> 'ok' then return jsonb_build_object('status', state); end if;
  if avatar not in ('quill','compass','spark','leaf','rocket','terminal','moon','sun') then
    raise exception 'Unknown avatar' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('username:' || name, 0));
  select * into existing from public.kidquill_profiles where user_id = uid for update;
  -- Existing accounts may keep their saved name; new profiles always get one.
  clean_name := coalesce(clean_name, existing.display_name, name);
  if clean_name is not null and char_length(clean_name) > 40 then
    raise exception 'Display names are limited to 40 characters' using errcode = '22023'; end if;
  if exists(select 1 from public.kidquill_profiles where username = name and user_id <> uid) then
    return jsonb_build_object('status', 'taken');
  end if;
  if existing.user_id is not null and existing.username is distinct from name then
    wait_seconds := greatest(0, extract(epoch from (existing.username_changed_at + interval '30 days' - clock_timestamp())))::bigint;
    if wait_seconds > 0 then
      return jsonb_build_object('status', 'cooldown', 'retryAfterSeconds', wait_seconds);
    end if;
  end if;
  if existing.user_id is null then
    insert into public.kidquill_profiles(user_id, username, display_name, avatar_key, leaderboard_enabled,
      public_profile_enabled, hide_display_name, hide_stats, username_changed_at, visibility_acknowledged_at)
    values (uid, name, clean_name, avatar, true, p_public_profile, false, false, clock_timestamp(), clock_timestamp());
  else
    update public.kidquill_profiles set
      username = name, display_name = clean_name, avatar_key = avatar,
      public_profile_enabled = p_public_profile,
      username_changed_at = case when username is distinct from name then clock_timestamp() else username_changed_at end
    where user_id = uid;
  end if;
  return jsonb_build_object('status', 'saved', 'profile', kidquill_private.kq_profile_json(uid));
exception when unique_violation then
  return jsonb_build_object('status', 'taken');
end $$;

create or replace function public.kidquill_my_profile() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); profile public.kidquill_profiles%rowtype;
begin
  if uid is null then raise exception 'Sign in to read your profile' using errcode = '42501'; end if;
  select * into profile from public.kidquill_profiles where user_id = uid;
  if not found then return jsonb_build_object('status', 'missing', 'profile', null); end if;
  return jsonb_build_object('status', 'ok', 'profile', kidquill_private.kq_profile_json(uid));
end $$;

-- Explicit opt-in to the updated public identity. Until this runs, existing
-- hide flags and the leaderboard choice remain in force.
create function public.kidquill_acknowledge_visibility() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); profile public.kidquill_profiles%rowtype;
begin
  if uid is null then raise exception 'Sign in to update your visibility' using errcode = '42501'; end if;
  update public.kidquill_profiles set
    visibility_acknowledged_at = clock_timestamp(),
    leaderboard_enabled = (moderation_status = 'active'),
    hide_display_name = false, hide_stats = false
  where user_id = uid returning * into profile;
  if profile.user_id is null then raise exception 'Create your profile first' using errcode = '22023'; end if;
  return jsonb_build_object('status', 'saved', 'profile', kidquill_private.kq_profile_json(uid));
end $$;

-- The avatar object path is written only after an owner-scoped Storage upload.
create function public.kidquill_set_avatar(p_path text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  clean text := nullif(btrim(coalesce(p_path, '')), '');
  profile public.kidquill_profiles%rowtype;
begin
  if uid is null then raise exception 'Sign in to update your photo' using errcode = '42501'; end if;
  if clean is not null and (clean !~ '^[a-z0-9]{16,64}/[a-z0-9-]{1,40}\.(webp|jpeg|jpg|png)$'
    or split_part(clean, '/', 1) <> (select avatar_folder from public.kidquill_profiles where user_id = uid)) then
    raise exception 'Invalid avatar path' using errcode = '22023';
  end if;
  update public.kidquill_profiles set avatar_path = clean,
    avatar_updated_at = case when clean is null then null else clock_timestamp() end
  where user_id = uid returning * into profile;
  if profile.user_id is null then raise exception 'Create your profile first' using errcode = '22023'; end if;
  return jsonb_build_object('status', 'saved', 'profile', kidquill_private.kq_profile_json(uid));
end $$;

-- Public avatars are readable by design; only the owner may write their folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/webp','image/jpeg','image/png'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "avatars are public" on storage.objects;
drop policy if exists "avatars insert own" on storage.objects;
drop policy if exists "avatars update own" on storage.objects;
drop policy if exists "avatars delete own" on storage.objects;
create policy "avatars are public" on storage.objects for select to anon, authenticated
  using (bucket_id = 'avatars');
create policy "avatars insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and exists(select 1 from public.kidquill_profiles p
    where p.user_id = (select auth.uid()) and p.avatar_folder = (storage.foldername(name))[1]));
create policy "avatars update own" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and exists(select 1 from public.kidquill_profiles p
    where p.user_id = (select auth.uid()) and p.avatar_folder = (storage.foldername(name))[1]))
  with check (bucket_id = 'avatars' and exists(select 1 from public.kidquill_profiles p
    where p.user_id = (select auth.uid()) and p.avatar_folder = (storage.foldername(name))[1]));
create policy "avatars delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and exists(select 1 from public.kidquill_profiles p
    where p.user_id = (select auth.uid()) and p.avatar_folder = (storage.foldername(name))[1]));

-- Leaderboard identity is public; email and private learning records are not.
create or replace function public.kidquill_leaderboard(p_period text default 'weekly', p_language text default 'overall',
  p_limit integer default 25, p_offset integer default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  start_date date; end_date date; start_at timestamptz; end_at timestamptz;
  entries jsonb; total bigint;
begin
  if coalesce(p_period, 'weekly') not in ('weekly','monthly','all') then
    raise exception 'Unknown leaderboard period' using errcode = '22023'; end if;
  if coalesce(p_language, 'overall') not in ('overall','c','python') then
    raise exception 'Unknown leaderboard course' using errcode = '22023'; end if;
  if p_limit is null or p_limit not between 1 and 50 or p_offset is null or p_offset not between 0 and 100000 then
    raise exception 'Invalid leaderboard page' using errcode = '22023'; end if;
  p_period := coalesce(p_period, 'weekly'); p_language := coalesce(p_language, 'overall');
  perform kidquill_private.kq_finalize_due_weeks();
  if p_period = 'weekly' then
    start_date := kidquill_private.kq_week_start(kidquill_private.kq_ist_date());
    end_date := start_date + 7;
  elsif p_period = 'monthly' then
    start_date := kidquill_private.kq_month_start(kidquill_private.kq_ist_date());
    end_date := (start_date + interval '1 month')::date;
  end if;
  if start_date is not null then
    start_at := start_date::timestamp at time zone 'Asia/Kolkata';
    end_at := end_date::timestamp at time zone 'Asia/Kolkata';
  end if;
  with totals as (
    select e.user_id, sum(e.points)::bigint as xp
    from public.kidquill_xp_events e
    join public.kidquill_profiles p on p.user_id = e.user_id
      and p.leaderboard_enabled and p.moderation_status = 'active'
    where (start_at is null or e.awarded_at >= start_at) and (end_at is null or e.awarded_at < end_at)
      and (p_language = 'overall' or (e.event_type = 'question' and e.language = p_language))
    group by e.user_id having sum(e.points) > 0
  ), ranked as (
    select user_id, xp, rank() over (order by xp desc) as position from totals
  ), page as (
    select r.user_id, r.xp, r.position, p.username, p.display_name, p.hide_display_name,
      p.visibility_acknowledged_at, p.avatar_key, p.avatar_path, p.avatar_updated_at
    from ranked r join public.kidquill_profiles p using (user_id)
    order by r.xp desc, p.username asc
    limit p_limit offset p_offset
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'rank', page.position, 'xp', page.xp, 'username', page.username,
      'displayName', case when page.visibility_acknowledged_at is null and page.hide_display_name
        then null else nullif(btrim(page.display_name), '') end,
      'avatarKey', page.avatar_key, 'avatarPath', page.avatar_path, 'avatarUpdatedAt', page.avatar_updated_at,
      'level', kidquill_private.kq_level((select coalesce(sum(e.points), 0)
        from public.kidquill_xp_events e where e.user_id = page.user_id)))
      order by page.xp desc, page.username), '[]'::jsonb),
    (select count(*) from totals)
  into entries, total from page;
  return jsonb_build_object(
    'period', p_period, 'language', p_language, 'timeZone', 'Asia/Kolkata',
    'start', start_date, 'end', case when end_date is null then null else end_date - 1 end,
    'entries', entries, 'total', total,
    'hasMore', p_offset + jsonb_array_length(entries) < total);
end $$;

create or replace function public.kidquill_public_profile(p_username text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  name text := lower(btrim(coalesce(p_username, '')));
  profile public.kidquill_profiles%rowtype;
  total bigint; today date := kidquill_private.kq_ist_date();
begin
  if name !~ '^[a-z0-9][a-z0-9_]{2,19}$' then return null; end if;
  select * into profile from public.kidquill_profiles
    where username = name and public_profile_enabled and moderation_status = 'active';
  if not found then return null; end if;
  select coalesce(sum(points), 0) into total from public.kidquill_xp_events where user_id = profile.user_id;
  return jsonb_build_object(
    'username', profile.username,
    'displayName', case when profile.visibility_acknowledged_at is null and profile.hide_display_name
      then null else nullif(btrim(profile.display_name), '') end,
    'avatarKey', profile.avatar_key, 'avatarPath', profile.avatar_path,
    'avatarUpdatedAt', profile.avatar_updated_at,
    'level', kidquill_private.kq_level(total),
    'xp', total,
    'joinedAt', profile.created_at,
    'achievements', coalesce((select jsonb_agg(achievement_id order by unlocked_at desc)
      from public.kidquill_user_achievements where user_id = profile.user_id), '[]'::jsonb),
    'streak', case when profile.visibility_acknowledged_at is null and profile.hide_stats then null else jsonb_build_object(
      'current', kidquill_private.kq_current_streak(profile.user_id, today),
      'longest', kidquill_private.kq_longest_streak(profile.user_id)) end,
    'stats', case when profile.visibility_acknowledged_at is null and profile.hide_stats then null else jsonb_build_object(
      'cCorrect', (select count(*) from public.kidquill_xp_events where user_id = profile.user_id and language = 'c'),
      'pythonCorrect', (select count(*) from public.kidquill_xp_events where user_id = profile.user_id and language = 'python')) end);
end $$;

revoke all on function kidquill_private.kq_profile_json(uuid), public.kidquill_set_avatar(text),
  public.kidquill_acknowledge_visibility() from public, anon, authenticated, service_role;
grant execute on function public.kidquill_set_avatar(text), public.kidquill_acknowledge_visibility() to authenticated;

commit;

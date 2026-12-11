-- Kidquill v1.4.0 public gamification API. Narrow, validated RPCs only:
-- there is no unrestricted XP insertion endpoint and no arbitrary user lookup.
begin;

-- ---------------------------------------------------------------------------
-- Username availability (authenticated, rate limited, never exposes accounts)
-- ---------------------------------------------------------------------------
create function public.kidquill_check_username(p_username text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  name text := lower(btrim(coalesce(p_username, '')));
  state text;
  rate kidquill_private.username_check_rate%rowtype;
  minute timestamptz := date_trunc('minute', clock_timestamp());
begin
  if uid is null then raise exception 'Sign in to check usernames' using errcode = '42501'; end if;
  insert into kidquill_private.username_check_rate(user_id, window_start, checks)
    values (uid, minute, 1)
  on conflict (user_id) do update set
    checks = case when kidquill_private.username_check_rate.window_start = excluded.window_start
      then kidquill_private.username_check_rate.checks + 1 else 1 end,
    window_start = excluded.window_start
  returning * into rate;
  if rate.checks > 30 then
    raise exception 'Too many username checks. Wait a minute and try again.' using errcode = '22023';
  end if;
  state := kidquill_private.kq_username_state(name);
  if state <> 'ok' then return state; end if;
  return case when exists(select 1 from public.kidquill_profiles where username = name) then 'taken' else 'available' end;
end $$;

-- ---------------------------------------------------------------------------
-- Own profile
-- ---------------------------------------------------------------------------
create function public.kidquill_save_profile(p_username text, p_display_name text default null,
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
  if clean_name is not null and char_length(clean_name) > 40 then
    raise exception 'Display names are limited to 40 characters' using errcode = '22023'; end if;
  if avatar not in ('quill','compass','spark','leaf','rocket','terminal','moon','sun') then
    raise exception 'Unknown avatar' using errcode = '22023'; end if;
  -- Serializes simultaneous registrations of the same name; the unique index
  -- is still the final guarantee.
  perform pg_advisory_xact_lock(hashtextextended('username:' || name, 0));
  select * into existing from public.kidquill_profiles where user_id = uid for update;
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
      public_profile_enabled, hide_display_name, hide_stats, username_changed_at)
    values (uid, name, clean_name, avatar, p_leaderboard, p_public_profile, p_hide_display_name, p_hide_stats,
      clock_timestamp());
  else
    update public.kidquill_profiles set
      username = name, display_name = clean_name, avatar_key = avatar,
      leaderboard_enabled = case when moderation_status = 'active' then p_leaderboard else false end,
      public_profile_enabled = p_public_profile,
      hide_display_name = p_hide_display_name, hide_stats = p_hide_stats,
      username_changed_at = case when username is distinct from name then clock_timestamp() else username_changed_at end
    where user_id = uid;
  end if;
  return jsonb_build_object('status', 'saved', 'profile', (
    select jsonb_build_object('username', p.username, 'displayName', p.display_name, 'avatarKey', p.avatar_key,
      'leaderboardEnabled', p.leaderboard_enabled, 'publicProfileEnabled', p.public_profile_enabled,
      'hideDisplayName', p.hide_display_name, 'hideStats', p.hide_stats, 'moderationStatus', p.moderation_status,
      'usernameChangedAt', p.username_changed_at,
      'cooldownSeconds', greatest(0, extract(epoch from (p.username_changed_at + interval '30 days' - clock_timestamp())))::bigint)
    from public.kidquill_profiles p where p.user_id = uid));
exception when unique_violation then
  return jsonb_build_object('status', 'taken');
end $$;

create function public.kidquill_my_profile() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); profile public.kidquill_profiles%rowtype;
begin
  if uid is null then raise exception 'Sign in to read your profile' using errcode = '42501'; end if;
  select * into profile from public.kidquill_profiles where user_id = uid;
  if not found then return jsonb_build_object('status', 'missing', 'profile', null); end if;
  return jsonb_build_object('status', 'ok', 'profile', jsonb_build_object(
    'username', profile.username, 'displayName', profile.display_name, 'avatarKey', profile.avatar_key,
    'leaderboardEnabled', profile.leaderboard_enabled, 'publicProfileEnabled', profile.public_profile_enabled,
    'hideDisplayName', profile.hide_display_name, 'hideStats', profile.hide_stats,
    'moderationStatus', profile.moderation_status, 'usernameChangedAt', profile.username_changed_at,
    'cooldownSeconds', greatest(0, extract(epoch from (profile.username_changed_at + interval '30 days' - clock_timestamp())))::bigint));
end $$;

-- ---------------------------------------------------------------------------
-- Own gamification summary
-- ---------------------------------------------------------------------------
create function public.kidquill_gamification_summary() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  today date;
  profile public.kidquill_profiles%rowtype;
  total bigint := 0;
  lvl integer;
  distinct_today integer := 0;
  correct_today integer := 0;
  goal_done boolean := false;
  current integer := 0;
  longest integer := 0;
  weekly bigint; monthly bigint; lifetime bigint; c_rank bigint; py_rank bigint;
  week date; month date;
  unlocked integer;
  recent jsonb;
begin
  if uid is null then raise exception 'Sign in to read your progress' using errcode = '42501'; end if;
  perform kidquill_private.kq_finalize_due_weeks();
  today := kidquill_private.kq_ist_date();
  week := kidquill_private.kq_week_start(today);
  month := kidquill_private.kq_month_start(today);
  select * into profile from public.kidquill_profiles where user_id = uid;
  select coalesce(sum(points), 0) into total from public.kidquill_xp_events where user_id = uid;
  lvl := kidquill_private.kq_level(total);
  select count(*), count(*) filter (where correct) into distinct_today, correct_today
    from kidquill_private.daily_activity_questions where user_id = uid and activity_date = today;
  select goal_completed_at is not null into goal_done from public.kidquill_daily_activity
    where user_id = uid and activity_date = today;
  goal_done := coalesce(goal_done, false);
  current := kidquill_private.kq_current_streak(uid, today);
  longest := kidquill_private.kq_longest_streak(uid);
  select count(*) into unlocked from public.kidquill_user_achievements where user_id = uid;
  select coalesce(jsonb_agg(jsonb_build_object('id', achievement_id, 'unlockedAt', unlocked_at)
    order by unlocked_at desc), '[]'::jsonb) into recent
    from (select achievement_id, unlocked_at from public.kidquill_user_achievements
      where user_id = uid order by unlocked_at desc limit 3) r;
  if profile.user_id is not null and profile.leaderboard_enabled and profile.moderation_status = 'active' then
    weekly := kidquill_private.kq_rank(uid, week::timestamp at time zone 'Asia/Kolkata',
      (week + 7)::timestamp at time zone 'Asia/Kolkata', 'overall');
    monthly := kidquill_private.kq_rank(uid, month::timestamp at time zone 'Asia/Kolkata',
      (month + interval '1 month')::timestamp at time zone 'Asia/Kolkata', 'overall');
    lifetime := kidquill_private.kq_rank(uid, null, null, 'overall');
    c_rank := kidquill_private.kq_rank(uid, null, null, 'c');
    py_rank := kidquill_private.kq_rank(uid, null, null, 'python');
  end if;
  return jsonb_build_object(
    'xp', total, 'level', lvl, 'levelVersion', 1,
    'nextLevelXp', case when total < 5000
      then (select min(x) from unnest(array[100,250,500,1000,1500,2200,3000,4000,5000]) x where x > total)
      else 5000 + ((total - 5000) / 1000 + 1) * 1000 end,
    'timeZone', 'Asia/Kolkata',
    'streak', jsonb_build_object('current', current, 'longest', longest, 'today', today,
      'goalCompleted', goal_done, 'distinct', distinct_today, 'correct', correct_today, 'target', 5,
      'last7', (select jsonb_agg(jsonb_build_object('date', d::date, 'completed', exists(
          select 1 from public.kidquill_daily_activity a where a.user_id = uid
            and a.activity_date = d::date and a.goal_completed_at is not null)) order by d)
        from generate_series(today - 6, today, interval '1 day') d)),
    'ranks', jsonb_build_object('weekly', weekly, 'monthly', monthly, 'allTime', lifetime,
      'c', c_rank, 'python', py_rank),
    'achievements', jsonb_build_object('unlocked', unlocked, 'recent', recent),
    'week', jsonb_build_object('start', week, 'end', week + 6));
end $$;

-- ---------------------------------------------------------------------------
-- Server-issued learning session identity
-- ---------------------------------------------------------------------------
create function public.kidquill_start_learning_session(p_language text, p_topic text, p_kind text, p_mode text,
  p_question_ids text[], p_question_versions integer[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  ids text[] := p_question_ids;
  versions integer[];
  derived text;
  granted uuid := gen_random_uuid();
  recent integer;
begin
  if uid is null then raise exception 'Sign in to start a rewarded session' using errcode = '42501'; end if;
  if p_kind is null or p_kind not in ('lesson','review','adaptive')
     or ids is null or cardinality(ids) not between 1 and 320
     or cardinality(ids) <> cardinality(array(select distinct value from unnest(ids) value)) then
    raise exception 'Invalid learning session' using errcode = '22023';
  end if;
  select count(*) into recent from kidquill_private.learning_session_grants
    where user_id = uid and issued_at > clock_timestamp() - interval '1 hour';
  if recent >= 200 then raise exception 'Too many sessions. Try again later.' using errcode = '22023'; end if;
  if (select count(distinct id) from kidquill_private.question_versions where id = any(ids)) <> cardinality(ids) then
    raise exception 'Unknown question in session' using errcode = '22023';
  end if;
  select language into derived from kidquill_private.question_versions where id = ids[1] limit 1;
  if derived is null or p_language is distinct from derived
     or exists(select 1 from kidquill_private.question_versions where id = any(ids) and language is distinct from derived) then
    raise exception 'Mixed or invalid question languages' using errcode = '22023';
  end if;
  if p_kind in ('lesson','review') then
    if p_mode is not null or coalesce(p_topic, '') = '' then
      raise exception 'Invalid lesson session' using errcode = '22023'; end if;
    if p_kind = 'lesson' then
      if not exists(select 1 from kidquill_private.lesson_sets
        where language = derived and topic = p_topic and question_ids = ids) then
        raise exception 'Unknown lesson set' using errcode = '22023'; end if;
    elsif (select count(*) from kidquill_private.question_keys
      where id = any(ids) and language = derived and topic = p_topic) <> cardinality(ids) then
      raise exception 'Review questions must belong to the course topic' using errcode = '22023';
    end if;
    versions := array_fill(1, array[cardinality(ids)]);
  else
    if p_topic is distinct from 'adaptive'
       or p_mode not in ('diagnostic','weak','mistakes','lessons','mixed','challenge','revision') then
      raise exception 'Invalid adaptive session' using errcode = '22023'; end if;
    versions := coalesce(p_question_versions, array_fill(1, array[cardinality(ids)]));
    if cardinality(versions) <> cardinality(ids) or exists(
      select 1 from unnest(ids, versions) as item(id, version)
      where not exists(select 1 from kidquill_private.question_versions v
        where v.id = item.id and v.version = item.version and v.language = derived)) then
      raise exception 'Unknown question version' using errcode = '22023';
    end if;
  end if;
  insert into kidquill_private.learning_session_grants(session_id, user_id, language, topic, kind, mode, question_ids, question_versions)
    values (granted, uid, derived, p_topic, p_kind, p_mode, ids, versions);
  return jsonb_build_object('sessionId', granted, 'language', derived, 'topic', p_topic, 'kind', p_kind,
    'questionIds', ids, 'questionVersions', versions, 'timeZone', 'Asia/Kolkata');
end $$;

-- ---------------------------------------------------------------------------
-- Leaderboard
-- ---------------------------------------------------------------------------
create function public.kidquill_leaderboard(p_period text default 'weekly', p_language text default 'overall',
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
    select r.user_id, r.xp, r.position, p.username, p.display_name, p.hide_display_name, p.avatar_key
    from ranked r join public.kidquill_profiles p using (user_id)
    order by r.xp desc, p.username asc
    limit p_limit offset p_offset
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'rank', page.position, 'xp', page.xp, 'username', page.username,
      'displayName', case when page.hide_display_name then null else nullif(btrim(page.display_name), '') end,
      'avatarKey', page.avatar_key,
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

create function public.kidquill_my_rank(p_period text default 'weekly', p_language text default 'overall')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  profile public.kidquill_profiles%rowtype;
  start_date date; end_date date; start_at timestamptz; end_at timestamptz;
  position bigint; xp bigint := 0;
begin
  if uid is null then raise exception 'Sign in to read your rank' using errcode = '42501'; end if;
  if coalesce(p_period, 'weekly') not in ('weekly','monthly','all')
     or coalesce(p_language, 'overall') not in ('overall','c','python') then
    raise exception 'Invalid rank request' using errcode = '22023'; end if;
  p_period := coalesce(p_period, 'weekly'); p_language := coalesce(p_language, 'overall');
  select * into profile from public.kidquill_profiles where user_id = uid;
  if profile.user_id is null or not profile.leaderboard_enabled or profile.moderation_status <> 'active' then
    return jsonb_build_object('participating', false, 'rank', null, 'xp', 0,
      'username', profile.username);
  end if;
  if p_period = 'weekly' then
    start_date := kidquill_private.kq_week_start(kidquill_private.kq_ist_date()); end_date := start_date + 7;
  elsif p_period = 'monthly' then
    start_date := kidquill_private.kq_month_start(kidquill_private.kq_ist_date());
    end_date := (start_date + interval '1 month')::date;
  end if;
  if start_date is not null then
    start_at := start_date::timestamp at time zone 'Asia/Kolkata';
    end_at := end_date::timestamp at time zone 'Asia/Kolkata';
  end if;
  position := kidquill_private.kq_rank(uid, start_at, end_at, p_language);
  select coalesce(sum(points), 0) into xp from public.kidquill_xp_events e
    where e.user_id = uid and (start_at is null or awarded_at >= start_at) and (end_at is null or awarded_at < end_at)
      and (p_language = 'overall' or (e.event_type = 'question' and e.language = p_language));
  return jsonb_build_object('participating', true, 'rank', position, 'xp', xp, 'username', profile.username);
end $$;

-- ---------------------------------------------------------------------------
-- Public profile (whitelisted fields only)
-- ---------------------------------------------------------------------------
create function public.kidquill_public_profile(p_username text) returns jsonb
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
    'displayName', case when profile.hide_display_name then null else nullif(btrim(profile.display_name), '') end,
    'avatarKey', profile.avatar_key,
    'level', kidquill_private.kq_level(total),
    'xp', total,
    'joinedAt', profile.created_at,
    'achievements', coalesce((select jsonb_agg(achievement_id order by unlocked_at desc)
      from public.kidquill_user_achievements where user_id = profile.user_id), '[]'::jsonb),
    'streak', case when profile.hide_stats then null else jsonb_build_object(
      'current', kidquill_private.kq_current_streak(profile.user_id, today),
      'longest', kidquill_private.kq_longest_streak(profile.user_id)) end,
    'stats', case when profile.hide_stats then null else jsonb_build_object(
      'cCorrect', (select count(*) from public.kidquill_xp_events where user_id = profile.user_id and language = 'c'),
      'pythonCorrect', (select count(*) from public.kidquill_xp_events where user_id = profile.user_id and language = 'python')) end);
end $$;

-- ---------------------------------------------------------------------------
-- XP history and achievements (own data only)
-- ---------------------------------------------------------------------------
create function public.kidquill_xp_history(p_limit integer default 20, p_offset integer default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); total bigint; entries jsonb;
begin
  if uid is null then raise exception 'Sign in to read XP history' using errcode = '42501'; end if;
  if p_limit is null or p_limit not between 1 and 50 or p_offset is null or p_offset not between 0 and 100000 then
    raise exception 'Invalid XP history page' using errcode = '22023'; end if;
  select count(*) into total from public.kidquill_xp_events where user_id = uid;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'type', event_type, 'points', points,
      'questionId', question_id, 'language', language, 'sessionId', session_id, 'at', awarded_at,
      'status', 'verified', 'detail', case when event_type = 'adjustment' then metadata->>'reason' end)
      order by awarded_at desc, id desc), '[]'::jsonb) into entries
    from (select * from public.kidquill_xp_events where user_id = uid
      order by awarded_at desc, id desc limit p_limit offset p_offset) page;
  return jsonb_build_object('entries', entries, 'total', total, 'hasMore', p_offset + jsonb_array_length(entries) < total);
end $$;

create function public.kidquill_achievements() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  total bigint; correct integer; languages_used integer; longest integer;
begin
  if uid is null then raise exception 'Sign in to read achievements' using errcode = '42501'; end if;
  select coalesce(sum(points), 0), count(*) filter (where event_type = 'question') into total, correct
    from public.kidquill_xp_events where user_id = uid;
  select count(distinct language) into languages_used from public.kidquill_xp_events
    where user_id = uid and event_type = 'question' and language is not null;
  longest := kidquill_private.kq_longest_streak(uid);
  return coalesce((select jsonb_agg(jsonb_build_object(
      'id', a.id, 'title', a.title, 'description', a.description, 'icon', a.icon_key,
      'rule', a.rule_type, 'requirement', a.requirement, 'unlockedAt', ua.unlocked_at,
      'progress', case a.rule_type
        when 'first_quiz' then least(correct, 1)
        when 'correct_count' then least(correct, a.requirement)
        when 'streak' then least(longest, a.requirement)
        when 'xp' then least(total::integer, a.requirement)
        when 'dual_language' then least(languages_used, a.requirement)
        when 'assessment' then case when ua.achievement_id is null then 0 else 100 end
        when 'weekly_champion' then case when ua.achievement_id is null then 0 else 1 end
        when 'course_complete' then (
          select count(*) from public.kidquill_xp_events e
          join kidquill_private.course_inventories i on i.id = replace(a.id, '_complete', '')
          where e.user_id = uid and e.event_type = 'question' and e.question_id = any(i.question_ids))
        else 0 end) order by ua.unlocked_at desc nulls last, a.id)
    from public.kidquill_achievements a
    left join public.kidquill_user_achievements ua on ua.achievement_id = a.id and ua.user_id = uid
    where a.enabled), '[]'::jsonb);
end $$;

create function public.kidquill_session_rewards(p_session text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); lines jsonb; total bigint; eligible boolean := false;
begin
  if uid is null then raise exception 'Sign in to read rewards' using errcode = '42501'; end if;
  if coalesce(p_session, '') !~ '^[a-zA-Z0-9_-]{1,240}$' then
    raise exception 'Invalid session' using errcode = '22023'; end if;
  if p_session ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    eligible := exists(select 1 from kidquill_private.learning_session_grants
        where session_id = p_session::uuid and user_id = uid)
      or exists(select 1 from kidquill_private.published_quiz_runs
        where run_id = p_session::uuid and learner_id = uid);
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('type', event_type, 'points', points,
      'questionId', question_id, 'language', language) order by awarded_at, id), '[]'::jsonb),
    coalesce(sum(points), 0) into lines, total
    from public.kidquill_xp_events where user_id = uid and session_id = p_session;
  return jsonb_build_object('sessionId', p_session, 'total', total, 'lines', lines, 'eligible', eligible);
end $$;

-- ---------------------------------------------------------------------------
-- Weekly finalization (idempotent, deterministic, only for ended Mondays).
-- The private worker runs lazily from leaderboard/summary reads, so no paid
-- scheduler or external job is required.
-- ---------------------------------------------------------------------------
create function kidquill_private.kq_finalize_week(p_week_start date) returns jsonb
language plpgsql set search_path = '' as $$
declare
  existing kidquill_private.weekly_periods%rowtype;
  champions uuid[]; ranking jsonb; start_at timestamptz; end_at timestamptz;
begin
  if p_week_start is null or extract(isodow from p_week_start) <> 1 then
    raise exception 'A Monday is required' using errcode = '22023'; end if;
  if p_week_start >= kidquill_private.kq_week_start(kidquill_private.kq_ist_date()) then
    raise exception 'This competition week has not ended' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('weekly:' || p_week_start::text, 0));
  select * into existing from kidquill_private.weekly_periods where week_start = p_week_start;
  if found then
    return jsonb_build_object('weekStart', p_week_start, 'finalizedAt', existing.finalized_at,
      'alreadyFinalized', true, 'ranking', '[]'::jsonb);
  end if;
  start_at := p_week_start::timestamp at time zone 'Asia/Kolkata';
  end_at := (p_week_start + 7)::timestamp at time zone 'Asia/Kolkata';
  with totals as (
    select e.user_id, sum(e.points)::bigint as xp from public.kidquill_xp_events e
    join public.kidquill_profiles p on p.user_id = e.user_id
      and p.leaderboard_enabled and p.moderation_status = 'active'
    where e.awarded_at >= start_at and e.awarded_at < end_at
    group by e.user_id having sum(e.points) > 0
  ), ranked as (
    select user_id, xp, rank() over (order by xp desc) as position from totals
  )
  select coalesce(array_agg(r.user_id) filter (where r.position = 1), '{}'),
    coalesce(jsonb_agg(jsonb_build_object('username', p.username, 'xp', r.xp, 'rank', r.position)
      order by r.xp desc, p.username), '[]'::jsonb)
  into champions, ranking
  from ranked r join public.kidquill_profiles p using (user_id);
  insert into kidquill_private.weekly_periods(week_start) values (p_week_start);
  insert into public.kidquill_user_achievements(user_id, achievement_id)
    select unnest(champions), 'weekly_champion' on conflict do nothing;
  return jsonb_build_object('weekStart', p_week_start, 'finalizedAt', clock_timestamp(),
    'alreadyFinalized', false, 'ranking', ranking);
end $$;
revoke all on function kidquill_private.kq_finalize_week(date) from public, anon, authenticated, service_role;

create function kidquill_private.kq_finalize_due_weeks() returns void
language plpgsql set search_path = '' as $$
declare current_week date := kidquill_private.kq_week_start(kidquill_private.kq_ist_date()); due date;
begin
  -- Bounded lookback keeps each read cheap. Older weeks can still be finalized
  -- explicitly by an administrator.
  for due in select (current_week - 56 + step * 7)::date from generate_series(0, 7) step loop
    if not exists(select 1 from kidquill_private.weekly_periods where week_start = due) then
      begin
        perform kidquill_private.kq_finalize_week(due);
      exception when others then
        -- Never break a learner's read because background finalization failed.
        raise warning 'Weekly finalization for % was deferred: %', due, sqlerrm;
      end;
    end if;
  end loop;
end $$;
revoke all on function kidquill_private.kq_finalize_due_weeks() from public, anon, authenticated, service_role;

create function public.kidquill_finalize_weekly(p_week_start date) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not public.kidquill_is_admin() then
    raise exception 'Studio permission required' using errcode = '42501'; end if;
  return kidquill_private.kq_finalize_week(p_week_start);
end $$;

-- ---------------------------------------------------------------------------
-- Administrator moderation (existing kidquill_is_admin authorization)
-- ---------------------------------------------------------------------------
create function public.kidquill_admin_leaderboard(p_period text default 'weekly', p_language text default 'overall',
  p_search text default '', p_limit integer default 25, p_offset integer default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  start_date date; end_date date; start_at timestamptz; end_at timestamptz; entries jsonb; total bigint;
  search text := lower(btrim(coalesce(p_search, '')));
begin
  if not public.kidquill_is_admin() then raise exception 'Studio permission required' using errcode = '42501'; end if;
  if coalesce(p_period, 'weekly') not in ('weekly','monthly','all') or coalesce(p_language, 'overall') not in ('overall','c','python')
     or p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset not between 0 and 100000
     or char_length(search) > 40 then
    raise exception 'Invalid moderation query' using errcode = '22023'; end if;
  p_period := coalesce(p_period, 'weekly'); p_language := coalesce(p_language, 'overall');
  if p_period = 'weekly' then
    start_date := kidquill_private.kq_week_start(kidquill_private.kq_ist_date()); end_date := start_date + 7;
  elsif p_period = 'monthly' then
    start_date := kidquill_private.kq_month_start(kidquill_private.kq_ist_date());
    end_date := (start_date + interval '1 month')::date;
  end if;
  if start_date is not null then
    start_at := start_date::timestamp at time zone 'Asia/Kolkata';
    end_at := end_date::timestamp at time zone 'Asia/Kolkata';
  end if;
  with period as (
    select e.user_id, sum(e.points)::bigint as xp from public.kidquill_xp_events e
    where (start_at is null or e.awarded_at >= start_at) and (end_at is null or e.awarded_at < end_at)
      and (p_language = 'overall' or (e.event_type = 'question' and e.language = p_language))
    group by e.user_id
  ), people as (
    select p.*, coalesce(period.xp, 0) as period_xp from public.kidquill_profiles p
    left join period on period.user_id = p.user_id
    where search = '' or p.username like '%' || search || '%'
  )
  select coalesce(jsonb_agg(jsonb_build_object('userId', user_id, 'username', username, 'displayName', display_name,
      'avatarKey', avatar_key, 'periodXp', period_xp,
      'lifetimeXp', (select coalesce(sum(e.points), 0) from public.kidquill_xp_events e where e.user_id = people.user_id),
      'level', kidquill_private.kq_level((select coalesce(sum(e.points), 0) from public.kidquill_xp_events e where e.user_id = people.user_id)),
      'leaderboardEnabled', leaderboard_enabled, 'publicProfileEnabled', public_profile_enabled,
      'moderationStatus', moderation_status, 'createdAt', created_at)
      order by period_xp desc, username) , '[]'::jsonb),
    (select count(*) from people)
  into entries, total
  from (select * from people order by period_xp desc, username limit p_limit offset p_offset) people;
  return jsonb_build_object('period', p_period, 'language', p_language, 'entries', entries, 'total', total);
end $$;

create function public.kidquill_admin_moderate(p_target uuid, p_action text, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  target public.kidquill_profiles%rowtype;
  previous jsonb; resulting jsonb;
begin
  if uid is null or not public.kidquill_is_admin() then raise exception 'Studio permission required' using errcode = '42501'; end if;
  if p_action not in ('hide','suspend','restore') then raise exception 'Unknown moderation action' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 12 then raise exception 'A moderation reason is required' using errcode = '22023'; end if;
  select * into target from public.kidquill_profiles where user_id = p_target for update;
  if not found then raise exception 'Profile not found' using errcode = '22023'; end if;
  previous := jsonb_build_object('moderationStatus', target.moderation_status, 'leaderboardEnabled', target.leaderboard_enabled);
  update public.kidquill_profiles set moderation_status = case p_action
      when 'hide' then 'hidden' when 'suspend' then 'suspended' else 'active' end,
    leaderboard_enabled = case when p_action = 'restore' then leaderboard_enabled else false end
    where user_id = p_target;
  resulting := jsonb_build_object('moderationStatus', (select moderation_status from public.kidquill_profiles where user_id = p_target),
    'leaderboardEnabled', (select leaderboard_enabled from public.kidquill_profiles where user_id = p_target));
  insert into kidquill_private.gamification_audit(actor_id, target_user_id, action, reason, previous_value, resulting_value)
    values (uid, p_target, 'moderate:' || p_action, btrim(p_reason), previous, resulting);
  return resulting;
end $$;

create function public.kidquill_admin_adjust_xp(p_target uuid, p_points integer, p_reason text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid(); previous bigint; resulting bigint; key text;
begin
  if uid is null or not public.kidquill_is_admin() then raise exception 'Studio permission required' using errcode = '42501'; end if;
  if p_points is null or p_points = 0 or p_points not between -10000 and 10000 then
    raise exception 'Adjustment must be a non-zero value within 10,000 XP' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_reason, ''))) < 12 then raise exception 'An adjustment reason is required' using errcode = '22023'; end if;
  if not exists(select 1 from public.kidquill_profiles where user_id = p_target) then
    raise exception 'Profile not found' using errcode = '22023'; end if;
  select coalesce(sum(points), 0) into previous from public.kidquill_xp_events where user_id = p_target;
  key := 'adjustment:' || gen_random_uuid();
  insert into public.kidquill_xp_events(user_id, event_type, source_id, points, idempotency_key, competition_date, metadata)
    values (p_target, 'adjustment', 'admin:' || uid, p_points, key, kidquill_private.kq_ist_date(),
      jsonb_build_object('reason', btrim(p_reason), 'actor', uid));
  resulting := previous + p_points;
  insert into kidquill_private.gamification_audit(actor_id, target_user_id, action, reason, previous_value, resulting_value)
    values (uid, p_target, 'adjust_xp', btrim(p_reason), jsonb_build_object('xp', previous),
      jsonb_build_object('xp', resulting, 'points', p_points, 'eventKey', key));
  perform kidquill_private.kq_evaluate_achievements(p_target);
  return jsonb_build_object('previousXp', previous, 'resultingXp', resulting, 'points', p_points);
end $$;

create function public.kidquill_admin_audit(p_limit integer default 25) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare entries jsonb;
begin
  if not public.kidquill_is_admin() then raise exception 'Studio permission required' using errcode = '42501'; end if;
  if p_limit is null or p_limit not between 1 and 100 then raise exception 'Invalid limit' using errcode = '22023'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', a.id, 'action', a.action, 'reason', a.reason, 'at', a.at,
      'actor', (select username from public.kidquill_profiles where user_id = a.actor_id),
      'target', (select username from public.kidquill_profiles where user_id = a.target_user_id),
      'previous', a.previous_value, 'resulting', a.resulting_value) order by a.id desc), '[]'::jsonb)
  into entries from (select * from kidquill_private.gamification_audit order by id desc limit p_limit) a;
  return entries;
end $$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function public.kidquill_check_username(text), public.kidquill_save_profile(text,text,text,boolean,boolean,boolean,boolean),
  public.kidquill_my_profile(), public.kidquill_gamification_summary(), public.kidquill_leaderboard(text,text,integer,integer),
  public.kidquill_my_rank(text,text), public.kidquill_public_profile(text), public.kidquill_xp_history(integer,integer),
  public.kidquill_achievements(), public.kidquill_session_rewards(text), public.kidquill_finalize_weekly(date),
  public.kidquill_start_learning_session(text,text,text,text,text[],integer[]),
  public.kidquill_admin_leaderboard(text,text,text,integer,integer), public.kidquill_admin_moderate(uuid,text,text),
  public.kidquill_admin_adjust_xp(uuid,integer,text), public.kidquill_admin_audit(integer)
  from public, anon, authenticated, service_role;
grant execute on function public.kidquill_leaderboard(text,text,integer,integer),
  public.kidquill_public_profile(text) to anon, authenticated;
grant execute on function public.kidquill_check_username(text), public.kidquill_save_profile(text,text,text,boolean,boolean,boolean,boolean),
  public.kidquill_my_profile(), public.kidquill_gamification_summary(), public.kidquill_my_rank(text,text),
  public.kidquill_xp_history(integer,integer), public.kidquill_achievements(), public.kidquill_session_rewards(text),
  public.kidquill_finalize_weekly(date), public.kidquill_start_learning_session(text,text,text,text,text[],integer[]),
  public.kidquill_admin_leaderboard(text,text,text,integer,integer),
  public.kidquill_admin_moderate(uuid,text,text), public.kidquill_admin_adjust_xp(uuid,integer,text),
  public.kidquill_admin_audit(integer) to authenticated;

commit;

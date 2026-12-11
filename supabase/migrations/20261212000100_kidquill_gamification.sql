-- Kidquill v1.4.0 "Learn, Earn & Compete" gamification foundation.
-- Additive only: no existing learning row, question key, version or policy is
-- weakened. Competitive XP is server-authoritative and append-only for students.
begin;

-- ---------------------------------------------------------------------------
-- Trusted registries and feature gate
-- ---------------------------------------------------------------------------
create table kidquill_private.reserved_usernames (name text primary key);
insert into kidquill_private.reserved_usernames(name) values
  ('admin'), ('administrator'), ('kidquill'), ('support'), ('moderator'),
  ('official'), ('system'), ('root'), ('staff');
create table kidquill_private.feature_flags (
  name text primary key,
  enabled boolean not null default true,
  updated_at timestamptz not null default clock_timestamp()
);
insert into kidquill_private.feature_flags(name, enabled) values ('gamification_rewards', true);
-- Frozen final-assessment inventories. Course expansions add rows; old ones stay.
create table kidquill_private.assessment_sets (
  id text primary key,
  language text not null check (language in ('c', 'python')),
  question_ids text[] not null check (cardinality(question_ids) > 0)
);
insert into kidquill_private.assessment_sets(id, language, question_ids) values
  ('python-final-assessment-v1', 'python', array[
    'py-io-01','py-io-04','py-var-03','py-var-05','py-type-03','py-convert-01','py-convert-05',
    'py-op-04','py-if-02','py-while-04','py-for-04','py-loop-04','py-str-04','py-list-05',
    'py-set-04','py-dict-04','py-func-04','py-scope-04','py-file-04','py-oop-05']);
revoke all on kidquill_private.reserved_usernames, kidquill_private.feature_flags, kidquill_private.assessment_sets
  from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------
create table public.kidquill_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique
    check (username = lower(username) and username ~ '^[a-z0-9][a-z0-9_]{2,19}$'),
  display_name text check (display_name is null or (char_length(btrim(display_name)) between 1 and 40)),
  avatar_key text not null default 'quill'
    check (avatar_key in ('quill','compass','spark','leaf','rocket','terminal','moon','sun')),
  leaderboard_enabled boolean not null default false,
  public_profile_enabled boolean not null default false,
  hide_display_name boolean not null default false,
  hide_stats boolean not null default false,
  moderation_status text not null default 'active' check (moderation_status in ('active','hidden','suspended')),
  username_changed_at timestamptz,
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp()
);
create index profiles_leaderboard on public.kidquill_profiles(leaderboard_enabled, moderation_status) where leaderboard_enabled;

create function kidquill_private.kq_profile_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.username := lower(btrim(new.username));
  if exists(select 1 from kidquill_private.reserved_usernames where name = new.username) then
    raise exception 'Reserved username' using errcode = '23505';
  end if;
  new.updated_at := clock_timestamp();
  return new;
end $$;
create trigger profile_guard before insert or update of username on public.kidquill_profiles
  for each row execute function kidquill_private.kq_profile_guard();
revoke all on function kidquill_private.kq_profile_guard() from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Append-only XP ledger, daily evidence and achievements
-- ---------------------------------------------------------------------------
create table public.kidquill_xp_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_type text not null check (event_type in ('question','daily_goal','streak_7','streak_30','adjustment')),
  source_id text not null check (char_length(source_id) between 1 and 160),
  question_id text,
  language text check (language in ('c','python')),
  session_id text,
  points integer not null check (points between -100000 and 100000 and (event_type = 'adjustment' or points > 0)),
  idempotency_key text not null unique,
  competition_date date not null,
  rule_version integer not null default 1 check (rule_version > 0),
  metadata jsonb not null default '{}'::jsonb,
  awarded_at timestamptz not null default clock_timestamp(),
  check ((event_type = 'question') = (question_id is not null)),
  check (event_type <> 'question' or language is not null)
);
create index xp_user_awarded on public.kidquill_xp_events(user_id, awarded_at desc);
create index xp_awarded on public.kidquill_xp_events(awarded_at) include (user_id, points, language, event_type);
create index xp_user_language on public.kidquill_xp_events(user_id, language) where language is not null;
create index xp_session on public.kidquill_xp_events(user_id, session_id) where session_id is not null;

create table public.kidquill_daily_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  activity_date date not null,
  verified_distinct_attempts integer not null default 0 check (verified_distinct_attempts >= 0),
  verified_correct_attempts integer not null default 0 check (verified_correct_attempts >= 0),
  goal_completed_at timestamptz,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (user_id, activity_date)
);
create index daily_goal_dates on public.kidquill_daily_activity(user_id, activity_date desc) where goal_completed_at is not null;

-- Normalized per-question evidence, not an editable summary counter.
create table kidquill_private.daily_activity_questions (
  user_id uuid not null,
  activity_date date not null,
  question_id text not null,
  correct boolean not null default false,
  first_at timestamptz not null default clock_timestamp(),
  primary key (user_id, activity_date, question_id),
  foreign key (user_id, activity_date) references public.kidquill_daily_activity(user_id, activity_date) on delete cascade
);

-- Server-issued learning-session identity. Competitive rewards are only
-- possible for a session the server opened and whose ordered attempts match
-- the granted question list. A fabricated or imported session still syncs its
-- educational progress, but earns no competitive XP.
create table kidquill_private.learning_session_grants (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  language text not null check (language in ('c','python')),
  topic text not null,
  kind text not null check (kind in ('lesson','review','adaptive')),
  mode text,
  question_ids text[] not null check (cardinality(question_ids) between 1 and 320),
  question_versions integer[] not null,
  accepted_attempts integer not null default 0 check (accepted_attempts >= 0),
  issued_at timestamptz not null default clock_timestamp(),
  last_accepted_at timestamptz,
  completed_at timestamptz,
  check (cardinality(question_versions) = cardinality(question_ids))
);
create index session_grants_user on kidquill_private.learning_session_grants(user_id, issued_at desc);

create table public.kidquill_achievements (
  id text primary key,
  title text not null,
  description text not null,
  icon_key text not null,
  rule_type text not null,
  requirement integer not null check (requirement > 0),
  rule_version integer not null default 1,
  enabled boolean not null default true
);
insert into public.kidquill_achievements(id, title, description, icon_key, rule_type, requirement) values
  ('first_quiz','First Step','Complete your first verified quiz.','footprints','first_quiz',1),
  ('correct_10','Quick Learner','Answer 10 distinct questions correctly.','zap','correct_count',10),
  ('correct_50','Rising Coder','Answer 50 distinct questions correctly.','trending-up','correct_count',50),
  ('correct_100','Code Master','Answer 100 distinct questions correctly.','code','correct_count',100),
  ('streak_3','Consistent','Complete a 3-day learning streak.','calendar','streak',3),
  ('streak_7','On Fire','Complete a 7-day learning streak.','flame','streak',7),
  ('streak_30','Dedicated','Complete a 30-day learning streak.','medal','streak',30),
  ('streak_100','Unstoppable','Complete a 100-day learning streak.','shield','streak',100),
  ('xp_1000','XP Collector','Earn 1,000 verified lifetime XP.','sparkles','xp',1000),
  ('xp_5000','XP Master','Earn 5,000 verified lifetime XP.','gem','xp',5000),
  ('c_complete','C Explorer','Answer every C starter question correctly at least once.','terminal','course_complete',1),
  ('python_complete','Python Explorer','Answer every Python starter question correctly at least once.','braces','course_complete',1),
  ('perfect_assessment','High Scorer','Score 100% in an eligible verified final assessment.','target','assessment',100),
  ('weekly_champion','Champion','Finish first in a finalized weekly overall ranking.','trophy','weekly_champion',1),
  ('dual_learner','Multilingual Coder','Earn verified correct answers in both C and Python.','languages','dual_language',2);

create table public.kidquill_user_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id text not null references public.kidquill_achievements(id) on delete cascade,
  unlocked_at timestamptz not null default clock_timestamp(),
  primary key (user_id, achievement_id)
);
create index user_achievements_recent on public.kidquill_user_achievements(user_id, unlocked_at desc);

create table kidquill_private.weekly_periods (
  week_start date primary key,
  finalized_at timestamptz not null default clock_timestamp()
);
create table kidquill_private.gamification_audit (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  target_user_id uuid references auth.users(id) on delete set null,
  action text not null,
  reason text not null,
  previous_value jsonb,
  resulting_value jsonb,
  at timestamptz not null default clock_timestamp()
);
create table kidquill_private.username_check_rate (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null,
  checks integer not null
);

-- ---------------------------------------------------------------------------
-- RLS: students read only their own rows. Public data goes through RPCs.
-- ---------------------------------------------------------------------------
alter table public.kidquill_profiles enable row level security;
alter table public.kidquill_xp_events enable row level security;
alter table public.kidquill_daily_activity enable row level security;
alter table public.kidquill_achievements enable row level security;
alter table public.kidquill_user_achievements enable row level security;
alter table kidquill_private.daily_activity_questions enable row level security;
alter table kidquill_private.learning_session_grants enable row level security;
alter table kidquill_private.weekly_periods enable row level security;
alter table kidquill_private.gamification_audit enable row level security;
alter table kidquill_private.username_check_rate enable row level security;

revoke all on public.kidquill_profiles, public.kidquill_xp_events, public.kidquill_daily_activity,
  public.kidquill_achievements, public.kidquill_user_achievements,
  kidquill_private.daily_activity_questions, kidquill_private.weekly_periods,
  kidquill_private.gamification_audit, kidquill_private.username_check_rate,
  kidquill_private.learning_session_grants
  from public, anon, authenticated, service_role;
grant select on public.kidquill_profiles, public.kidquill_xp_events, public.kidquill_daily_activity,
  public.kidquill_user_achievements to authenticated;
grant select on public.kidquill_achievements to anon, authenticated;
create policy profiles_read_own on public.kidquill_profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy xp_read_own on public.kidquill_xp_events for select to authenticated
  using (user_id = (select auth.uid()));
create policy daily_read_own on public.kidquill_daily_activity for select to authenticated
  using (user_id = (select auth.uid()));
create policy achievements_are_public on public.kidquill_achievements for select to anon, authenticated
  using (true);
create policy user_achievements_read_own on public.kidquill_user_achievements for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Shared helpers (server mirror of src/features/gamification/engine)
-- ---------------------------------------------------------------------------
create function kidquill_private.kq_ist_date(p_at timestamptz default clock_timestamp()) returns date
language sql stable set search_path = '' as $$ select (p_at at time zone 'Asia/Kolkata')::date $$;

create function kidquill_private.kq_week_start(p_date date) returns date
language sql immutable set search_path = '' as $$
  select p_date - (extract(isodow from p_date)::integer - 1)
$$;

create function kidquill_private.kq_month_start(p_date date) returns date
language sql immutable set search_path = '' as $$ select date_trunc('month', p_date)::date $$;

-- Mirrors LEVEL_THRESHOLDS in engine/levels.ts (LEVELS_VERSION 1).
create function kidquill_private.kq_level(points bigint) returns integer
language plpgsql immutable set search_path = '' as $$
declare value bigint := greatest(coalesce(points, 0), 0);
  thresholds bigint[] := array[0, 100, 250, 500, 1000, 1500, 2200, 3000, 4000, 5000];
begin
  if value < 5000 then
    return (select max(ord)::integer from unnest(thresholds) with ordinality t(x, ord) where x <= value);
  end if;
  return 10 + ((value - 5000) / 1000)::integer;
end $$;

-- Published versions carry an authoritative difficulty; the frozen curriculum
-- registry covers bank content. Unknown IDs earn no question XP.
create function kidquill_private.kq_difficulty(p_question text, p_version integer) returns text
language sql stable set search_path = '' as $$
  select coalesce(
    (select v.payload #>> '{data,question,difficulty}' from public.kidquill_studio_versions v
      where v.kind = 'question' and v.content_id = p_question and v.version = p_version
        and v.payload #>> '{data,question,difficulty}' in ('beginner','intermediate','advanced')),
    (select d.difficulty from kidquill_private.question_difficulty d where d.question_id = p_question)
  )
$$;

create function kidquill_private.kq_username_state(p_name text) returns text
language sql stable set search_path = '' as $$
  select case
    when p_name is null or p_name !~ '^[a-z0-9][a-z0-9_]{2,19}$' then 'invalid'
    when exists(select 1 from kidquill_private.reserved_usernames where name = p_name) then 'reserved'
    else 'ok' end
$$;

create function kidquill_private.kq_longest_streak(p_user uuid) returns integer
language sql stable set search_path = '' as $$
  select coalesce(max(length), 0)::integer from (
    select count(*)::integer as length from (
      select activity_date,
        activity_date - (row_number() over (order by activity_date))::integer as island
      from public.kidquill_daily_activity
      where user_id = p_user and goal_completed_at is not null
    ) runs group by island
  ) lengths
$$;

-- Before today's deadline, yesterday's streak is still active.
create function kidquill_private.kq_current_streak(p_user uuid, p_today date) returns integer
language sql stable set search_path = '' as $$
  with anchor as (
    select case when exists(select 1 from public.kidquill_daily_activity
      where user_id = p_user and activity_date = p_today and goal_completed_at is not null)
      then p_today else p_today - 1 end as day
  ), recent as (
    select activity_date, row_number() over (order by activity_date desc) as step
    from public.kidquill_daily_activity, anchor
    where user_id = p_user and goal_completed_at is not null and activity_date <= anchor.day
  )
  select count(*)::integer from recent, anchor where activity_date = anchor.day - (step - 1)::integer
$$;

create function kidquill_private.kq_rank(p_user uuid, p_start timestamptz, p_end timestamptz, p_language text)
returns bigint language sql stable set search_path = '' as $$
  with totals as (
    select e.user_id, sum(e.points)::bigint as xp
    from public.kidquill_xp_events e
    join public.kidquill_profiles p on p.user_id = e.user_id
      and p.leaderboard_enabled and p.moderation_status = 'active'
    where (p_start is null or e.awarded_at >= p_start) and (p_end is null or e.awarded_at < p_end)
      and (p_language = 'overall' or (e.event_type = 'question' and e.language = p_language))
    group by e.user_id having sum(e.points) > 0
  ), ranked as (
    select user_id, rank() over (order by xp desc) as position from totals
  )
  select position from ranked where user_id = p_user
$$;

-- ---------------------------------------------------------------------------
-- Achievement evaluation. Idempotent; returns newly unlocked achievement IDs.
-- ---------------------------------------------------------------------------
create function kidquill_private.kq_evaluate_achievements(p_user uuid) returns text[]
language plpgsql set search_path = '' as $$
declare total bigint; correct integer; languages_used integer; longest integer; unlocked text[];
begin
  select coalesce(sum(points), 0), count(*) filter (where event_type = 'question')
    into total, correct from public.kidquill_xp_events where user_id = p_user;
  select count(distinct language) into languages_used from public.kidquill_xp_events
    where user_id = p_user and event_type = 'question' and language is not null;
  longest := kidquill_private.kq_longest_streak(p_user);
  with inserted as (
    insert into public.kidquill_user_achievements(user_id, achievement_id)
    select p_user, a.id from public.kidquill_achievements a
    where a.enabled and (
      (a.rule_type = 'first_quiz' and correct >= 1)
      or (a.rule_type = 'correct_count' and correct >= a.requirement)
      or (a.rule_type = 'streak' and longest >= a.requirement)
      or (a.rule_type = 'xp' and total >= a.requirement)
      or (a.rule_type = 'dual_language' and languages_used >= 2)
      or (a.rule_type = 'course_complete' and exists(
        select 1 from kidquill_private.course_inventories i
        where i.id = replace(a.id, '_complete', '')
          and (select count(*) from public.kidquill_xp_events e
            where e.user_id = p_user and e.event_type = 'question'
              and e.question_id = any(i.question_ids)) >= cardinality(i.question_ids)))
    )
    on conflict do nothing returning achievement_id
  )
  select coalesce(array_agg(achievement_id), '{}') into unlocked from inserted;
  return unlocked;
end $$;

-- ---------------------------------------------------------------------------
-- Core reward engine. Called only by validated server-side learning paths.
-- p_trusted is reserved for server-issued published runs; every other path
-- must consume a matching learning-session grant.
-- ---------------------------------------------------------------------------
create function kidquill_private.kq_consume_grant(p_user uuid, p_session text, p_language text, p_attempts jsonb)
returns boolean language plpgsql set search_path = '' as $$
declare
  granted kidquill_private.learning_session_grants%rowtype;
  attempt jsonb; position integer := 0; expected integer;
begin
  if coalesce(p_session, '') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  select * into granted from kidquill_private.learning_session_grants
    where session_id = p_session::uuid and user_id = p_user for update;
  if not found or granted.language is distinct from p_language then return false; end if;
  for attempt in select value from jsonb_array_elements(p_attempts) loop
    position := position + 1;
    expected := granted.accepted_attempts + position;
    if expected > cardinality(granted.question_ids)
       or attempt->>'questionId' is distinct from granted.question_ids[expected]
       or coalesce((attempt->>'version')::integer, 1) is distinct from granted.question_versions[expected] then
      return false;
    end if;
  end loop;
  if position = 0 then return false; end if;
  update kidquill_private.learning_session_grants set
    accepted_attempts = accepted_attempts + position,
    last_accepted_at = clock_timestamp(),
    completed_at = case when accepted_attempts + position = cardinality(question_ids) then clock_timestamp() else completed_at end
  where session_id = granted.session_id;
  return true;
end $$;
revoke all on function kidquill_private.kq_consume_grant(uuid,text,text,jsonb) from public, anon, authenticated, service_role;

create function kidquill_private.kq_apply_attempts(p_user uuid, p_session text, p_language text, p_attempts jsonb, p_source text,
  p_trusted boolean default false)
returns jsonb language plpgsql set search_path = '' as $$
declare
  today date := kidquill_private.kq_ist_date();
  attempt jsonb; question text; version integer; difficulty text; awarded_points integer;
  total integer := 0; lines jsonb := '[]'; key text; streak integer := 0;
  distinct_count integer; correct_count integer; unlocked text[] := '{}';
  reward integer;
begin
  if p_user is null or p_language not in ('c','python') or jsonb_typeof(p_attempts) is distinct from 'array'
     or coalesce(p_session, '') = '' then
    raise exception 'Invalid reward request' using errcode = '22023';
  end if;
  if not coalesce((select enabled from kidquill_private.feature_flags where name = 'gamification_rewards'), false) then
    return jsonb_build_object('awarded', 0, 'lines', '[]'::jsonb, 'disabled', true);
  end if;
  -- Serializes a learner's concurrent submissions on every device.
  perform pg_advisory_xact_lock(hashtextextended('gamification:' || p_user::text, 0));
  if not p_trusted and not kidquill_private.kq_consume_grant(p_user, p_session, p_language, p_attempts) then
    -- The educational write remains valid; it is simply not competitive.
    return jsonb_build_object('awarded', 0, 'lines', '[]'::jsonb, 'unverified', true);
  end if;

  insert into public.kidquill_daily_activity(user_id, activity_date) values (p_user, today)
  on conflict (user_id, activity_date) do nothing;

  for attempt in select value from jsonb_array_elements(p_attempts) loop
    question := attempt->>'questionId';
    version := coalesce((attempt->>'version')::integer, 1);
    if coalesce(question, '') !~ '^[a-z0-9-]{1,128}$' or jsonb_typeof(attempt->'correct') is distinct from 'boolean' then
      raise exception 'Invalid rewarded question' using errcode = '22023';
    end if;
    insert into kidquill_private.daily_activity_questions(user_id, activity_date, question_id, correct)
    values (p_user, today, question, (attempt->>'correct')::boolean)
    on conflict (user_id, activity_date, question_id) do update
      set correct = kidquill_private.daily_activity_questions.correct or excluded.correct;
    if (attempt->>'correct')::boolean then
      difficulty := kidquill_private.kq_difficulty(question, version);
      if difficulty is not null then
        awarded_points := case difficulty when 'beginner' then 10 when 'intermediate' then 15 else 20 end;
        key := 'question:' || p_user::text || ':' || question;
        insert into public.kidquill_xp_events as xp(user_id, event_type, source_id, question_id, language,
          session_id, points, idempotency_key, competition_date, metadata)
        values (p_user, 'question', question, question, p_language, p_session, awarded_points, key, today,
          jsonb_build_object('difficulty', difficulty, 'version', version, 'source', p_source))
        on conflict (idempotency_key) do nothing
        returning xp.points into reward;
        if reward is not null then
          total := total + reward;
          lines := lines || jsonb_build_array(jsonb_build_object('type', 'question', 'points', reward,
            'questionId', question, 'difficulty', difficulty));
        end if;
      end if;
    end if;
  end loop;

  select count(*), count(*) filter (where correct) into distinct_count, correct_count
  from kidquill_private.daily_activity_questions where user_id = p_user and activity_date = today;
  update public.kidquill_daily_activity set verified_distinct_attempts = distinct_count,
    verified_correct_attempts = correct_count, updated_at = clock_timestamp()
    where user_id = p_user and activity_date = today;

  if distinct_count >= 5 and correct_count >= 1 then
    update public.kidquill_daily_activity set goal_completed_at = clock_timestamp()
      where user_id = p_user and activity_date = today and goal_completed_at is null;
    if found then
      insert into public.kidquill_xp_events as xp(user_id, event_type, source_id, points, idempotency_key,
        competition_date, metadata)
      values (p_user, 'daily_goal', today::text, 20, 'daily_goal:' || p_user::text || ':' || today, today, '{}'::jsonb)
      on conflict (idempotency_key) do nothing returning xp.points into reward;
      if reward is not null then
        total := total + reward;
        lines := lines || jsonb_build_array(jsonb_build_object('type', 'daily_goal', 'points', reward));
      end if;
      streak := kidquill_private.kq_current_streak(p_user, today);
      if streak > 0 and streak % 30 = 0 then
        insert into public.kidquill_xp_events as xp(user_id, event_type, source_id, points, idempotency_key,
          competition_date, metadata)
        values (p_user, 'streak_30', today::text, 200, 'streak_30:' || p_user::text || ':' || today, today,
          jsonb_build_object('streak', streak))
        on conflict (idempotency_key) do nothing returning xp.points into reward;
        if reward is not null then
          total := total + reward;
          lines := lines || jsonb_build_array(jsonb_build_object('type', 'streak_30', 'points', reward));
        end if;
      elsif streak > 0 and streak % 7 = 0 then
        insert into public.kidquill_xp_events as xp(user_id, event_type, source_id, points, idempotency_key,
          competition_date, metadata)
        values (p_user, 'streak_7', today::text, 50, 'streak_7:' || p_user::text || ':' || today, today,
          jsonb_build_object('streak', streak))
        on conflict (idempotency_key) do nothing returning xp.points into reward;
        if reward is not null then
          total := total + reward;
          lines := lines || jsonb_build_array(jsonb_build_object('type', 'streak_7', 'points', reward));
        end if;
      end if;
    end if;
  end if;

  unlocked := kidquill_private.kq_evaluate_achievements(p_user);
  return jsonb_build_object('awarded', total, 'lines', lines, 'streak', streak,
    'daily', jsonb_build_object('distinct', distinct_count, 'correct', correct_count, 'target', 5),
    'unlocked', to_jsonb(unlocked));
end $$;
revoke all on function kidquill_private.kq_apply_attempts(uuid,text,text,jsonb,text,boolean)
  from public, anon, authenticated, service_role;
revoke all on function kidquill_private.kq_ist_date(timestamptz), kidquill_private.kq_week_start(date),
  kidquill_private.kq_month_start(date), kidquill_private.kq_level(bigint), kidquill_private.kq_difficulty(text,integer),
  kidquill_private.kq_username_state(text), kidquill_private.kq_longest_streak(uuid),
  kidquill_private.kq_current_streak(uuid,date), kidquill_private.kq_rank(uuid,timestamptz,timestamptz,text),
  kidquill_private.kq_evaluate_achievements(uuid) from public, anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Hook rewards into the existing validated learning paths (same signatures
-- and return shapes, so v1.3 clients keep working).
-- ---------------------------------------------------------------------------
create or replace function public.kidquill_write_learning(owner_id uuid, record_kind text, stable_id text,
  proposed jsonb, base_revision bigint, keep_existing boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  previous public.kidquill_learning%rowtype;
  received jsonb := nullif(proposed, 'null'::jsonb);
  next_revision bigint;
  conflict boolean := false;
  accepted_before integer := 0;
begin
  if auth.uid() is null or owner_id is distinct from auth.uid() then
    raise exception 'Account changed or is unavailable' using errcode = '42501';
  end if;
  if stable_id is null or stable_id !~ '^[a-zA-Z0-9_-]{1,128}$'
      or record_kind is null or record_kind not in ('session', 'bookmark', 'preferences')
      or base_revision is null or base_revision < 0 or keep_existing is null
      or pg_column_size(received) > 150000 then
    raise exception 'Invalid learning operation' using errcode = '22023';
  end if;
  if record_kind = 'session' then
    received := kidquill_private.canonical_session(received, stable_id);
  elsif record_kind = 'bookmark' then
    if not exists(select 1 from kidquill_private.question_keys where id = stable_id) then
      raise exception 'Unknown bookmarked question' using errcode = '22023';
    end if;
    if received is not null then
      if received->>'questionId' is distinct from stable_id then
        raise exception 'Invalid bookmark' using errcode = '22023';
      end if;
      received := jsonb_build_object('questionId', stable_id, 'savedAt', kidquill_private.integer(received->'savedAt'));
    end if;
  else
    if stable_id <> 'settings' or coalesce(received->>'theme', '') not in ('light', 'dark', 'system')
       or coalesce(received->>'motion', '') not in ('full', 'reduced', 'system')
       or jsonb_typeof(received->'sound') is distinct from 'boolean'
       or jsonb_typeof(received->'volume') is distinct from 'number'
       or (received->>'volume')::numeric not between 0 and 1 then
      raise exception 'Invalid preferences' using errcode = '22023';
    end if;
    received := jsonb_build_object('theme', received->'theme', 'motion', received->'motion',
      'sound', received->'sound', 'volume', received->'volume');
  end if;

  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  select * into previous from public.kidquill_learning
    where user_id = owner_id and kind = record_kind and record_id = stable_id;
  accepted_before := coalesce(jsonb_array_length(previous.content->'attempts'), 0);
  if found then
    if previous.content is not distinct from received then
      return jsonb_build_object('record', to_jsonb(previous), 'conflict', false);
    end if;
    if keep_existing then
      conflict := true;
    elsif record_kind = 'session' then
      conflict := (previous.content - array['attempts','index','status','updatedAt'])
        is distinct from (received - array['attempts','index','status','updatedAt'])
        or previous.content->>'status' = 'complete'
        or (previous.content->>'index')::bigint > (received->>'index')::bigint
        or (previous.content->>'updatedAt')::bigint > (received->>'updatedAt')::bigint
        or exists (select 1 from jsonb_array_elements(previous.content->'attempts') with ordinality e(value, n)
                   where value is distinct from (received->'attempts'->((n-1)::integer)));
    else
      conflict := previous.revision <> base_revision;
    end if;
    if conflict then
      return jsonb_build_object('record', to_jsonb(previous), 'conflict', true);
    end if;
  elsif base_revision <> 0 then
    raise exception 'Missing base revision' using errcode = '22023';
  end if;
  select coalesce(max(revision), 0) + 1 into next_revision from public.kidquill_learning where user_id = owner_id;
  insert into public.kidquill_learning(user_id, kind, record_id, content, revision, updated_at)
    values (owner_id, record_kind, stable_id, received, next_revision, clock_timestamp())
    on conflict (user_id, kind, record_id) do update
      set content = excluded.content, revision = excluded.revision, updated_at = excluded.updated_at
    returning * into previous;
  if record_kind = 'session' then
    perform kidquill_private.kq_apply_attempts(owner_id, stable_id, received->>'language',
      (select coalesce(jsonb_agg(jsonb_build_object('questionId', a->>'questionId', 'correct', a->'correct', 'version', 1)), '[]'::jsonb)
       from jsonb_array_elements(received->'attempts') with ordinality e(a, n) where n > accepted_before), 'learning');
  end if;
  return jsonb_build_object('record', to_jsonb(previous), 'conflict', false);
end $$;
revoke all on function public.kidquill_write_learning(uuid, text, text, jsonb, bigint, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.kidquill_write_learning(uuid, text, text, jsonb, bigint, boolean) to authenticated;

create or replace function public.kidquill_write_evidence(owner_id uuid, record_kind text, stable_id text, proposed jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  prior public.kidquill_evidence%rowtype; v jsonb; answer jsonb; stamped bigint; due bigint; ver bigint;
  lesson text; objective text; q text; sid text; rev bigint; exact_version bigint; accepted_before integer := 0;
begin
  if auth.uid() is null or owner_id is distinct from auth.uid() then raise exception 'Account changed' using errcode = '42501'; end if;
  if coalesce(stable_id, '') !~ '^[a-zA-Z0-9_/-]{1,240}$' or jsonb_typeof(proposed) is distinct from 'object'
    or pg_column_size(proposed) > 150000 then raise exception 'Invalid evidence envelope' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  select * into prior from public.kidquill_evidence where user_id = owner_id and kind = record_kind and record_id = stable_id;
  accepted_before := coalesce(jsonb_array_length(prior.content->'attempts'), 0);
  if record_kind = 'session' then
    if proposed->>'kind' = 'adaptive' then v := kidquill_private.adaptive_session(proposed, stable_id);
    elsif exists(select 1 from kidquill_private.lesson_sets where language = proposed->>'language' and topic = proposed->>'topic') then
      v := kidquill_private.canonical_session(proposed, stable_id);
    else raise exception 'Use the existing practice protocol' using errcode = '22023'; end if;
    if prior.revision is not null and prior.content is distinct from v and (
      prior.content - array['attempts','index','status','updatedAt'] is distinct from v - array['attempts','index','status','updatedAt']
      or prior.content->>'status' = 'complete' or (prior.content->>'index')::integer > (v->>'index')::integer
      or (prior.content->>'updatedAt')::bigint > (v->>'updatedAt')::bigint
      or exists(select 1 from jsonb_array_elements(prior.content->'attempts') with ordinality e(item, n)
                where item is distinct from v->'attempts'->((n-1)::integer))
    ) then return to_jsonb(prior); end if;
  elsif record_kind in ('visit','objective') then
    lesson := proposed->>'lessonId'; objective := proposed->>'objectiveId'; stamped := kidquill_private.integer(proposed->'at');
    if not exists(select 1 from kidquill_private.reading_objectives where lesson_id = lesson
       and (record_kind = 'visit' or objective = any(ids))) or stable_id is distinct from
       (case when record_kind = 'visit' then lesson else lesson||'/'||objective end)
       or (record_kind = 'objective' and jsonb_typeof(proposed->'checked') is distinct from 'boolean') then
      raise exception 'Unknown lesson or objective' using errcode = '22023'; end if;
    v := jsonb_build_object('lessonId', lesson, 'at', stamped);
    if record_kind = 'objective' then v := v || jsonb_build_object('objectiveId', objective, 'checked', proposed->'checked'); end if;
    if prior.revision is not null and ((prior.content->>'at')::bigint > stamped or
      ((prior.content->>'at')::bigint = stamped and (record_kind = 'visit' or prior.content->>'checked' = 'false'))) then
      return to_jsonb(prior); end if;
  elsif record_kind in ('hint','postpone') then
    sid := proposed->>'sessionId'; q := proposed->>'questionId'; stamped := kidquill_private.integer(proposed->'at');
    if stable_id is distinct from sid||'/'||q||'/'||stamped::text then raise exception 'Invalid answer identity' using errcode = '22023'; end if;
    select item, coalesce((content->'questionVersions'->>((n-1)::integer))::bigint, 1) into answer, exact_version
     from (select content from public.kidquill_evidence where user_id = owner_id and kind = 'session' and record_id = sid
           union all select content from public.kidquill_learning where user_id = owner_id and kind = 'session' and record_id = sid) sessions
     cross join lateral jsonb_array_elements(content->'attempts') with ordinality a(item, n)
     where item->>'questionId' = q and (item->>'at')::bigint = stamped limit 1;
    if answer is null then raise exception 'Answer not accepted' using errcode = '22023'; end if;
    v := jsonb_build_object('sessionId', sid, 'questionId', q, 'at', stamped);
    if record_kind = 'hint' then
      if answer->'selected' is distinct from proposed->'selected' or
         (proposed ? 'used' and jsonb_typeof(proposed->'used') is distinct from 'boolean') then
        raise exception 'Hint does not match accepted answer' using errcode = '22023'; end if;
      ver := case when proposed ? 'version' then kidquill_private.integer(proposed->'version') end;
      if ver is not null and ver <> exact_version then raise exception 'Hint question version mismatch' using errcode = '22023'; end if;
      v := v || jsonb_build_object('selected', answer->'selected');
      if ver is not null or prior.content ? 'version' then v := v || jsonb_build_object('version', exact_version); end if;
      if proposed->>'used' = 'true' or prior.content->>'used' = 'true' then v := v || '{"used":true}'::jsonb;
      elsif proposed ? 'used' or prior.content ? 'used' then v := v || '{"used":false}'::jsonb; end if;
    else
      due := kidquill_private.integer(proposed->'until');
      if due <= stamped or due % 86400000 <> 0 then raise exception 'Invalid revision date' using errcode = '22023'; end if;
      v := v || jsonb_build_object('until', greatest(due, (prior.content->>'until')::bigint));
    end if;
  else raise exception 'Unknown evidence kind' using errcode = '22023'; end if;
  if prior.content is not distinct from v then return to_jsonb(prior); end if;
  select coalesce(max(revision), 0) + 1 into rev from public.kidquill_evidence where user_id = owner_id;
  insert into public.kidquill_evidence values(owner_id, record_kind, stable_id, v, rev)
  on conflict(user_id, kind, record_id) do update set content = excluded.content, revision = excluded.revision returning * into prior;
  if record_kind = 'session' then
    perform kidquill_private.kq_apply_attempts(owner_id, stable_id, v->>'language',
      (select coalesce(jsonb_agg(jsonb_build_object('questionId', a->>'questionId', 'correct', a->'correct',
        'version', coalesce(v->'questionVersions'->((n-1)::integer), '1'::jsonb))), '[]'::jsonb)
       from jsonb_array_elements(v->'attempts') with ordinality e(a, n) where n > accepted_before), 'evidence');
    if v->>'status' = 'complete' and not exists(
      select 1 from jsonb_array_elements(v->'attempts') a where (a->>'correct')::boolean is not true)
      and exists(select 1 from kidquill_private.assessment_sets s
        where s.language = v->>'language'
          and s.question_ids = array(select jsonb_array_elements_text(v->'questionIds'))) then
      insert into public.kidquill_user_achievements(user_id, achievement_id)
        values (owner_id, 'perfect_assessment') on conflict do nothing;
    end if;
  end if;
  return to_jsonb(prior);
end $$;
revoke all on function public.kidquill_write_evidence(uuid, text, text, jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.kidquill_write_evidence(uuid, text, text, jsonb) to authenticated;

create or replace function public.kidquill_grade_published(run uuid, question_id text, selected text[])
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  assigned kidquill_private.published_quiz_runs%rowtype; snapshot jsonb; item jsonb;
  expected text[]; chosen text[]; answer jsonb; reward jsonb; question_version integer;
begin
  if auth.uid() is null then raise exception 'Sign in to grade this quiz' using errcode = '42501'; end if;
  select * into assigned from kidquill_private.published_quiz_runs r
    where r.learner_id = auth.uid() and r.run_id = run for update;
  if not found then raise exception 'Quiz assignment unavailable' using errcode = '42501'; end if;
  select value into answer from jsonb_array_elements(assigned.answers) where value->>'questionId' = question_id;
  if found then return answer; end if;
  select v.payload into snapshot from public.kidquill_studio_versions v
    where v.kind = 'quiz' and v.content_id = assigned.quiz_id and v.version = assigned.quiz_version;
  item := (snapshot#>'{data,questions}') -> jsonb_array_length(assigned.answers);
  if item is null or item->>'id' is distinct from question_id then
    raise exception 'Answer the assigned questions in order' using errcode = '22023'; end if;
  if statement_timestamp() >= assigned.started_at + make_interval(mins => (snapshot#>>'{data,timeLimitMinutes}')::integer) then
    raise exception 'Quiz time limit reached' using errcode = '22023';
  end if;
  if selected is null or cardinality(selected) not between 1 and 6
    or (item->>'type' <> 'multiple' and cardinality(selected) <> 1)
    or cardinality(selected) <> cardinality(array(select distinct value from unnest(selected) value)) then
    raise exception 'Invalid answer' using errcode = '22023'; end if;
  if exists(select 1 from unnest(selected) as picked(option_id) where not exists(
    select 1 from jsonb_array_elements(item->'options') as options(opt) where opt->>'id' = picked.option_id)) then
    raise exception 'Answer is not an option in this question' using errcode = '22023'; end if;
  expected := array(select value from jsonb_array_elements_text(item->'correctOptionIds') value order by value);
  chosen := array(select value from unnest(selected) value order by value);
  answer := jsonb_build_object('questionId', question_id, 'correct', expected = chosen, 'selected', selected,
    'at', floor(extract(epoch from clock_timestamp()) * 1000)::bigint);
  question_version := coalesce((item->>'version')::integer, assigned.quiz_version);
  reward := kidquill_private.kq_apply_attempts(assigned.learner_id, assigned.run_id::text,
    snapshot#>>'{data,language}',
    jsonb_build_array(jsonb_build_object('questionId', question_id, 'correct', answer->'correct', 'version', question_version)),
    'published', true);
  -- The reward is part of the stored answer so a replay is byte-identical and
  -- the client never has to guess which part was already verified.
  answer := answer || jsonb_build_object('reward', reward);
  update kidquill_private.published_quiz_runs set answers = answers || jsonb_build_array(answer)
    where learner_id = assigned.learner_id and run_id = assigned.run_id;
  if (answer->>'correct')::boolean
     and jsonb_array_length(assigned.answers) + 1 = jsonb_array_length(snapshot#>'{data,questions}')
     and not exists(select 1 from jsonb_array_elements(assigned.answers) a where (a->>'correct')::boolean is not true) then
    insert into public.kidquill_user_achievements(user_id, achievement_id)
      values (assigned.learner_id, 'perfect_assessment') on conflict do nothing;
  end if;
  return answer;
end $$;
revoke all on function public.kidquill_grade_published(uuid, text, text[])
  from public, anon, authenticated, service_role;
grant execute on function public.kidquill_grade_published(uuid, text, text[]) to authenticated;

commit;

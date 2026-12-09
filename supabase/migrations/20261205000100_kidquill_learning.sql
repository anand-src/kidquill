begin;

create schema kidquill_private;
revoke all on schema kidquill_private from public, anon, authenticated;

create table kidquill_private.question_keys (
  id text primary key,
  language text not null,
  topic text not null,
  multiple boolean not null,
  option_ids text[] not null check (cardinality(option_ids) between 2 and 6),
  correct_ids text[] not null check (cardinality(correct_ids) > 0 and correct_ids <@ option_ids)
);

create table kidquill_private.admin_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  assigned_at timestamptz not null default now()
);
create table kidquill_private.lesson_sets (
  language text not null,
  topic text not null,
  question_ids text[] not null check (cardinality(question_ids) between 1 and 320),
  primary key (language, topic, question_ids)
);

create table public.kidquill_learning (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('session', 'bookmark', 'preferences')),
  record_id text not null check (record_id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  content jsonb,
  revision bigint not null check (revision > 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, record_id),
  unique (user_id, revision),
  check (content is not null or kind = 'bookmark')
);

alter table kidquill_private.question_keys enable row level security;
alter table kidquill_private.admin_roles enable row level security;
alter table kidquill_private.lesson_sets enable row level security;
alter table public.kidquill_learning enable row level security;
revoke all on public.kidquill_learning from public, anon, authenticated, service_role;
grant select on public.kidquill_learning to authenticated;
create policy kidquill_read_own on public.kidquill_learning for select to authenticated
  using (user_id = (select auth.uid()));

create function public.kidquill_is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from kidquill_private.admin_roles where user_id = auth.uid());
$$;
revoke all on function public.kidquill_is_admin() from public, anon, authenticated, service_role;
grant execute on function public.kidquill_is_admin() to authenticated;

create function kidquill_private.integer(p jsonb) returns bigint
language plpgsql immutable set search_path = ''
as $$
begin
  if jsonb_typeof(p) is distinct from 'number' or (p #>> '{}') !~ '^[0-9]{1,15}$' then
    raise exception 'Invalid integer' using errcode = '22023';
  end if;
  return (p #>> '{}')::bigint;
end;
$$;

create function kidquill_private.canonical_session(v jsonb, stable_id text) returns jsonb
language plpgsql stable set search_path = ''
as $$
declare
  ids text[];
  a jsonb;
  k kidquill_private.question_keys%rowtype;
  answers text[];
  graded jsonb := '[]'::jsonb;
  position integer := 0;
  step bigint;
  started bigint;
  updated bigint;
  previous_at bigint;
  answered_at bigint;
  correct boolean;
begin
  if jsonb_typeof(v) is distinct from 'object'
     or v->>'id' is distinct from stable_id
     or coalesce(v->>'kind', '') not in ('lesson', 'review')
     or coalesce(v->>'status', '') not in ('active', 'complete')
     or jsonb_typeof(v->'questionIds') is distinct from 'array'
     or jsonb_typeof(v->'attempts') is distinct from 'array' then
    raise exception 'Invalid learning session' using errcode = '22023';
  end if;
  ids := array(select jsonb_array_elements_text(v->'questionIds'));
  step := kidquill_private.integer(v->'index');
  started := kidquill_private.integer(v->'startedAt');
  updated := kidquill_private.integer(v->'updatedAt');
  previous_at := started;
  if cardinality(ids) not between 1 and 320 or step >= cardinality(ids) or updated < started
     or (select count(distinct id) from unnest(ids) id) <> cardinality(ids)
     or (select count(*) from kidquill_private.question_keys where id = any(ids) and language = v->>'language' and topic = v->>'topic') <> cardinality(ids)
     or (v->>'kind' = 'lesson' and not exists(select 1 from kidquill_private.lesson_sets
          where language = v->>'language' and topic = v->>'topic' and question_ids = ids))
     or (v->>'status' = 'complete' and (step <> cardinality(ids)-1 or jsonb_array_length(v->'attempts') <> cardinality(ids)))
     or (v->>'status' = 'active' and jsonb_array_length(v->'attempts') not in (step, step+1)) then
    raise exception 'Invalid session progress' using errcode = '22023';
  end if;
  for a in select value from jsonb_array_elements(v->'attempts') loop
    position := position + 1;
    if a->>'questionId' is distinct from ids[position]
       or jsonb_typeof(a->'selected') is distinct from 'array'
       or coalesce(a->>'day', '') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
      raise exception 'Invalid attempt' using errcode = '22023';
    end if;
    select * into strict k from kidquill_private.question_keys where id = ids[position];
    answers := array(select jsonb_array_elements_text(a->'selected'));
    answered_at := kidquill_private.integer(a->'at');
    if cardinality(answers) not between 1 and 6
       or (not k.multiple and cardinality(answers) <> 1)
       or (select count(distinct id) from unnest(answers) id) <> cardinality(answers)
       or not (answers <@ k.option_ids)
       or answered_at < previous_at or answered_at > updated then
      raise exception 'Invalid answer options or timestamp' using errcode = '22023';
    end if;
    correct := answers @> k.correct_ids and answers <@ k.correct_ids;
    graded := graded || jsonb_build_array(jsonb_build_object('questionId', ids[position],
      'selected', answers, 'correct', correct, 'at', answered_at, 'day', a->>'day'));
    previous_at := answered_at;
  end loop;
  return jsonb_build_object('id', stable_id, 'language', v->>'language', 'topic', v->>'topic',
    'kind', v->>'kind', 'questionIds', ids, 'index', step, 'attempts', graded,
    'startedAt', started, 'updatedAt', updated, 'status', v->>'status');
end;
$$;

create function public.kidquill_write_learning(owner_id uuid, record_kind text, stable_id text,
  proposed jsonb, base_revision bigint, keep_existing boolean) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  previous public.kidquill_learning%rowtype;
  received jsonb := nullif(proposed, 'null'::jsonb);
  next_revision bigint;
  conflict boolean := false;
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

  -- Serialize writes for this owner so incremental read cursors cannot skip late commits.
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  select * into previous from public.kidquill_learning
    where user_id = owner_id and kind = record_kind and record_id = stable_id;
  if found then
    if previous.content is not distinct from received then
      return jsonb_build_object('record', to_jsonb(previous), 'conflict', false);
    end if;
    if keep_existing then
      conflict := true;
    elsif record_kind = 'session' then
      -- A single session can only extend its immutable metadata and previously graded attempts.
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
  return jsonb_build_object('record', to_jsonb(previous), 'conflict', false);
end;
$$;
revoke all on function public.kidquill_write_learning(uuid, text, text, jsonb, bigint, boolean) from public, anon, authenticated, service_role;
grant execute on function public.kidquill_write_learning(uuid, text, text, jsonb, bigint, boolean) to authenticated;
commit;

begin;

-- Phase 7: dynamic publication. Additive only. No existing learning row,
-- attempt, question key or version is rewritten.

alter table public.kidquill_studio_versions drop constraint if exists kidquill_studio_versions_kind_check;
alter table public.kidquill_studio_versions add constraint kidquill_studio_versions_kind_check
 check(kind in ('language','topic','lesson','question','set','settings','quiz','daily'));
alter table public.kidquill_studio_versions drop constraint if exists kidquill_studio_versions_payload_check;
alter table public.kidquill_studio_versions add constraint kidquill_studio_versions_payload_check
 check(jsonb_typeof(payload)='object' and pg_column_size(payload)<=240000);
create unique index studio_one_daily_slot on public.kidquill_studio_versions
 ((payload#>>'{data,timezone}'),(payload#>>'{data,date}')) where kind='daily' and state='published';

create function kidquill_private.valid_question(item jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare option_ids text[]; answers text[]; option_count integer; answer_count integer;
begin
 if jsonb_typeof(item->'options') is distinct from 'array' or jsonb_typeof(item->'correctOptionIds') is distinct from 'array'
  or jsonb_typeof(item->'tags') is distinct from 'array'
  or jsonb_typeof(item->'version') is distinct from 'number' or jsonb_typeof(item->'level') is distinct from 'number'
  or not coalesce(item->>'id' ~ '^[a-z0-9-]{1,128}$' and item->>'version' ~ '^[1-9][0-9]{0,8}$'
   and item->>'level' ~ '^[1-9][0-9]{0,8}$' and jsonb_typeof(item->'question')='string'
   and length(btrim(item->>'question')) between 1 and 12000 and jsonb_typeof(item->'explanation')='string'
   and length(btrim(item->>'explanation')) between 1 and 12000 and jsonb_typeof(item->'code') in ('null','string')
   and length(coalesce(item->>'code',''))<=20000
   and item->>'type' in ('single_choice','true_false','output','error','fill','multiple')
   and item->>'difficulty' in ('beginner','intermediate','advanced'), false) then return false; end if;
 option_count := jsonb_array_length(item->'options');
 answer_count := jsonb_array_length(item->'correctOptionIds');
 if option_count not between 2 and 6 or
  (case when item->>'type'='multiple' then answer_count not between 2 and option_count-1 else answer_count<>1 end)
  or (item->>'type' in ('output','error','fill') and nullif(btrim(item->>'code'),'') is null)
  or exists(select 1 from jsonb_array_elements(item->'options') opt
   where not coalesce(jsonb_typeof(opt->'id')='string' and opt->>'id' ~ '^[a-z0-9-]{1,128}$'
    and jsonb_typeof(opt->'text')='string' and length(btrim(opt->>'text')) between 1 and 12000,false))
  or exists(select 1 from jsonb_array_elements(item->'correctOptionIds') ans where jsonb_typeof(ans)<>'string')
  or exists(select 1 from jsonb_array_elements(item->'tags') tag where jsonb_typeof(tag)<>'string')
  or (item ? 'hint' and not coalesce(jsonb_typeof(item->'hint')='string' and length(btrim(item->>'hint')) between 1 and 12000,false))
  then return false; end if;
 option_ids := array(select distinct opt->>'id' from jsonb_array_elements(item->'options') opt);
 answers := array(select distinct value from jsonb_array_elements_text(item->'correctOptionIds'));
 return cardinality(option_ids)=option_count and cardinality(answers)=answer_count and answers <@ option_ids
  and (select count(distinct regexp_replace(btrim(opt->>'text'),'\s+',' ','g')) from jsonb_array_elements(item->'options') opt)=option_count
  and (item->>'type'<>'true_false' or array(select opt->>'text' from jsonb_array_elements(item->'options') opt order by opt->>'text')
    = array['False','True']);
end $$;

create function kidquill_private.live_topic(course text, topic text) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from kidquill_private.question_keys k where k.language=course and k.topic=$2)
  or (exists(select 1 from public.kidquill_studio_versions c where c.kind='language' and c.content_id=course and c.state='published')
   or exists(select 1 from kidquill_private.question_keys k where k.language=course))
   and exists(select 1 from public.kidquill_studio_versions t where t.kind='topic' and t.content_id=$2
    and t.payload#>>'{data,language}'=course and t.state='published')
$$;

create function kidquill_private.valid_quiz(payload jsonb) returns boolean
language plpgsql stable set search_path='' as $$
declare data jsonb:=payload->'data'; q jsonb; seen text[]:='{}'; bank jsonb;
begin
 if jsonb_typeof(data->'questions') is distinct from 'array' then return false; end if;
 if jsonb_array_length(data->'questions') not between 1 and 50
  or not coalesce(jsonb_typeof(data->'description')='string' and length(btrim(data->>'description')) between 1 and 12000
   and data->>'difficulty' in ('beginner','intermediate','advanced')
   and coalesce(data->>'format','topic') in ('topic','mixed','revision'),false)
  or not (coalesce(data->'timeLimitMinutes','null')='null'::jsonb or
   coalesce(jsonb_typeof(data->'timeLimitMinutes')='number' and data->>'timeLimitMinutes' ~ '^([1-9]|[1-9][0-9]|1[0-7][0-9]|180)$',false))
  or not kidquill_private.live_topic(data->>'language',data->>'topic') then return false; end if;
 for q in select value from jsonb_array_elements(data->'questions') loop
  if not kidquill_private.valid_question(q) or (q->>'id')=any(seen) or q->>'language' is distinct from data->>'language'
   or not kidquill_private.live_topic(q->>'language',q->>'topic')
   or (coalesce(data->>'format','topic')='topic' and q->>'topic' is distinct from data->>'topic') then return false; end if;
  seen := array_append(seen,q->>'id');
  if q->>'id' like 'inline-%' then
   -- New C output snippets require review as bank documents with C17 evidence.
   if q->>'language'='c' and q->>'type'='output' then return false; end if;
   if exists(select 1 from public.kidquill_studio_versions v where v.kind='question' and v.content_id=q->>'id') then return false; end if;
   continue;
  end if;
  select jsonb_set(v.payload#>'{data,question}','{version}',to_jsonb(v.version)) into bank
   from public.kidquill_studio_versions v where v.kind='question' and v.content_id=q->>'id'
    and v.version=(q->>'version')::integer and v.published_at is not null;
  if found then
   if q is distinct from bank then return false; end if;
  elsif not exists(select 1 from kidquill_private.question_keys k where k.id=q->>'id' and q->>'version'='1'
    and k.language=q->>'language' and k.topic=q->>'topic' and k.multiple=(q->>'type'='multiple')
    and k.option_ids @> array(select o->>'id' from jsonb_array_elements(q->'options') o)
    and k.option_ids <@ array(select o->>'id' from jsonb_array_elements(q->'options') o)
    and k.correct_ids @> array(select jsonb_array_elements_text(q->'correctOptionIds'))
    and k.correct_ids <@ array(select jsonb_array_elements_text(q->'correctOptionIds'))) then return false;
  end if;
 end loop;
 return true;
end
$$;

create function kidquill_private.valid_daily(payload jsonb) returns boolean
language plpgsql stable set search_path='' as $$
begin
 return coalesce($1#>>'{data,date}' ~ '^\d{4}-\d{2}-\d{2}$'
  and ($1#>>'{data,date}')::date is not null
  and exists (select 1 from pg_timezone_names where name=$1#>>'{data,timezone}')
  and exists (select 1 from public.kidquill_studio_versions q
    where q.kind='quiz' and q.content_id=$1#>>'{data,quizId}' and q.state='published'), false);
exception when datetime_field_overflow or invalid_datetime_format then
 return false;
end
$$;

create function kidquill_private.student_question(q jsonb) returns jsonb
language sql immutable set search_path='' as $$
 select jsonb_object_agg(key,case when key='options' and jsonb_typeof(value)='array' then (
   select jsonb_agg(jsonb_build_object('id', opt->'id','text', opt->'text') order by ord)
   from jsonb_array_elements(value) with ordinality as items(opt,ord)
  ) else value end)
 from jsonb_each(case when jsonb_typeof(q)='object' then q else '{}' end)
 where key in ('id','language','topic','level','difficulty','type','question','code','options',
  'correctOptionIds','explanation','hint','tags','version','practice')
$$;

create function kidquill_private.student_data(kind text, data jsonb, version integer) returns jsonb
language sql immutable set search_path='' as $$
 select case kind
  when 'question' then jsonb_build_object('question',kidquill_private.student_question(data->'question')
    || jsonb_build_object('version',version),'objective',data->'objective','references','[]'::jsonb,'misconceptions','{}'::jsonb)
  when 'quiz' then chosen || jsonb_build_object('questions',(
    select jsonb_agg(kidquill_private.student_question(q)
      || case when q->>'id' like 'inline-%' then jsonb_build_object('version',version) else '{}'::jsonb end order by ord)
    from jsonb_array_elements(data->'questions') with ordinality as entries(q,ord)))
  else chosen end
 from (select jsonb_object_agg(key,value) as chosen from jsonb_each(data)
  where key=any(case kind
   when 'language' then array['description']
   when 'topic' then array['language','description','order','objectives','tags','prerequisites']
   when 'lesson' then array['language','topic','description','definition','objectives','explanation','syntax','example',
    'input','output','mistakes','takeaway','references','relatedSets','markdown']
   when 'set' then array['language','topic','lessonId','questionIds']
   when 'quiz' then array['language','topic','lessonId','description','difficulty','format','timeLimitMinutes']
   when 'daily' then array['quizId','date','timezone'] end)) filtered
$$;
revoke all on function kidquill_private.valid_question(jsonb),kidquill_private.live_topic(text,text),
 kidquill_private.valid_quiz(jsonb), kidquill_private.valid_daily(jsonb),
 kidquill_private.student_question(jsonb),kidquill_private.student_data(text,jsonb,integer) from public,anon,authenticated,service_role;

create or replace function public.kidquill_studio_change(owner_id uuid, action text, item_kind text, item_id text, item_version integer,
 expected_sequence integer, document jsonb, note text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare current_row public.kidquill_studio_versions%rowtype; next_version integer; next_state text; uid uuid:=auth.uid();
begin
 if uid is null or uid is distinct from owner_id or not public.kidquill_is_admin() then raise exception 'Studio permission required' using errcode='42501'; end if;
 if coalesce(item_id,'') !~ '^[a-z0-9-]{1,128}$' or coalesce(item_kind,'') not in ('language','topic','lesson','question','set','settings','quiz','daily')
 or coalesce(action,'') not in ('create','edit','validate','review','publish','archive','restore') then
  raise exception 'Invalid Studio content operation' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(item_kind||'/'||item_id,100));
 select * into current_row from public.kidquill_studio_versions where kind=item_kind and content_id=item_id and version=item_version;
 if action='create' then
  if exists(select 1 from public.kidquill_studio_versions where kind=item_kind and content_id=item_id and state='draft' and payload=document) then
   select * into current_row from public.kidquill_studio_versions where kind=item_kind and content_id=item_id and state='draft' and payload=document order by version desc limit 1;
   return to_jsonb(current_row);
  end if;
  if exists(select 1 from public.kidquill_studio_versions where kind=item_kind and content_id=item_id and state in ('draft','validated','reviewed')) then
   raise exception 'A working version already exists' using errcode='40001'; end if;
 elsif current_row.version is null or expected_sequence is distinct from current_row.sequence then
  raise exception 'Content changed; reload before continuing' using errcode='40001';
 end if;
 if action in ('create','edit') then
  if jsonb_typeof(document) is distinct from 'object' or pg_column_size(document)>240000 or
     document->>'id' is distinct from item_id or document->>'kind' is distinct from item_kind or
     nullif(btrim(document->>'title'),'') is null or length(document->>'title')>240 or
     jsonb_typeof(document->'data') is distinct from 'object' then raise exception 'Invalid content envelope' using errcode='22023'; end if;
  if item_kind='question' and (not kidquill_private.valid_question(document#>'{data,question}')
    or document#>>'{data,question,id}' is distinct from item_id or item_id like 'inline-%') then
   raise exception 'Invalid question draft or reserved inline ID' using errcode='22023';
  end if;
 end if;
 if action='create' then
  select greatest(coalesce(max(version),0), case when item_kind='question' then
    coalesce((select max(version) from kidquill_private.question_versions where id=item_id),0)
    when item_kind='lesson' and exists(select 1 from kidquill_private.reading_objectives where lesson_id=item_id) then 1
    when item_kind='set' and exists(select 1 from kidquill_private.lesson_sets where 'set-'||question_ids[1]=item_id) then 1
    when item_kind='topic' and exists(select 1 from kidquill_private.question_keys where topic=item_id) then 1
    when item_kind='language' and exists(select 1 from kidquill_private.question_keys where language=item_id) then 1 else 0 end)+1
  into next_version from public.kidquill_studio_versions where kind=item_kind and content_id=item_id;
  insert into public.kidquill_studio_versions(kind,content_id,version,payload,author_id)
    values(item_kind,item_id,next_version,document,uid) returning * into current_row;
 elsif action='restore' then
  if current_row.published_at is null then raise exception 'Only approved versions can be restored' using errcode='22023'; end if;
  if current_row.state='published' then return to_jsonb(current_row); end if;
  if exists(select 1 from public.kidquill_studio_versions where kind=item_kind and content_id=item_id
    and state in ('draft','validated','reviewed')) then
   raise exception 'Archive the working version before restoring' using errcode='40001';
  end if;
  if item_kind='quiz' and not kidquill_private.valid_quiz(current_row.payload)
    or item_kind='daily' and not kidquill_private.valid_daily(current_row.payload)
    or item_kind='question' and not kidquill_private.valid_question(current_row.payload#>'{data,question}') then
   raise exception 'This version no longer meets publication requirements' using errcode='22023';
  end if;
  select max(version)+1 into next_version from public.kidquill_studio_versions where kind=item_kind and content_id=item_id;
  update public.kidquill_studio_versions set state='archived',sequence=sequence+1 where kind=item_kind and content_id=item_id and state='published';
  insert into public.kidquill_studio_versions(kind,content_id,version,state,payload,author_id,reviewer_id,review_note,published_at)
   values(item_kind,item_id,next_version,'published',current_row.payload,uid,current_row.reviewer_id,current_row.review_note,clock_timestamp())
   returning * into current_row;
 else
  next_state:=case
    when action='edit' and current_row.state in ('draft','validated','reviewed') then 'draft'
    when action='validate' and current_row.state='draft' then 'validated'
    when action='review' and current_row.state='validated' and length(btrim(coalesce(note,''))) between 12 and 2000 then 'reviewed'
    when action='publish' and current_row.state='reviewed' then 'published'
    when action='archive' and current_row.state<>'archived' then 'archived' end;
  if next_state is null then raise exception 'Invalid content transition or missing review evidence' using errcode='22023'; end if;
  if action='review' and item_kind='question' and current_row.payload#>>'{data,question,language}'='c'
    and current_row.payload#>>'{data,question,type}'='output' and
    (current_row.payload#>>'{data,verification,method}' is distinct from 'gcc-c17'
      or nullif(btrim(current_row.payload#>>'{data,verification,evidence}'),'') is null) then
      raise exception 'Controlled GCC C17 evidence required' using errcode='22023';
  end if;
  if next_state='published' and item_kind='quiz' and not kidquill_private.valid_quiz(current_row.payload) then
    raise exception 'Quiz is incomplete or invalid' using errcode='22023';
  end if;
  if next_state='published' and item_kind='question' and
   (not kidquill_private.valid_question(current_row.payload#>'{data,question}')
    or current_row.payload#>>'{data,question,id}' is distinct from item_id) then
   raise exception 'Question is incomplete or invalid' using errcode='22023';
  end if;
  if next_state='published' and item_kind in ('question','lesson','set') and not kidquill_private.live_topic(
    coalesce(current_row.payload#>>'{data,question,language}',current_row.payload#>>'{data,language}'),
    coalesce(current_row.payload#>>'{data,question,topic}',current_row.payload#>>'{data,topic}')) then
   raise exception 'Publish the course and topic first' using errcode='22023';
  end if;
  if next_state='published' and item_kind='daily' and not kidquill_private.valid_daily(current_row.payload) then
    raise exception 'Daily quiz needs a published quiz and a valid publication date' using errcode='22023';
  end if;
  if next_state='published' and item_kind='daily' then
   perform pg_advisory_xact_lock(hashtextextended('daily-schedule',100));
   if exists(select 1 from public.kidquill_studio_versions d where d.kind='daily' and d.state='published'
      and d.content_id<>item_id and d.payload#>'{data,date}'=current_row.payload#>'{data,date}'
      and d.payload#>'{data,timezone}'=current_row.payload#>'{data,timezone}') then
    raise exception 'A daily quiz is already scheduled for this date and timezone' using errcode='23505';
   end if;
  end if;
  if next_state='published' then
   update public.kidquill_studio_versions set state='archived',sequence=sequence+1 where kind=item_kind and content_id=item_id and state='published';
  end if;
  update public.kidquill_studio_versions set
   state=next_state, sequence=sequence+1, payload=case when action='edit' then document else payload end,
   reviewer_id=case when action='review' then uid when action='edit' then null else reviewer_id end,
   review_note=case when action='review' then btrim(note) when action='edit' then null else review_note end,
   published_at=case when action='publish' then clock_timestamp() else published_at end
   where kind=item_kind and content_id=item_id and version=item_version returning * into current_row;
 end if;
 insert into public.kidquill_studio_audit(actor_id,operation,kind,content_id,version)
   values(uid,action,item_kind,item_id,current_row.version);
 return to_jsonb(current_row);
end $$;

create function public.kidquill_studio_import(owner_id uuid, documents jsonb, note text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); entry jsonb; changed jsonb; outcome jsonb:='[]'::jsonb; batch uuid:=gen_random_uuid();
begin
 if uid is null or uid is distinct from owner_id or not public.kidquill_is_admin() then
  raise exception 'Studio permission required' using errcode='42501'; end if;
 if jsonb_typeof(documents) is distinct from 'array' or jsonb_array_length(documents) not between 1 and 100 then
  raise exception 'Import must contain between 1 and 100 documents' using errcode='22023'; end if;
 if octet_length(documents::text)>600000 then raise exception 'Import payload is too large' using errcode='22023'; end if;
 if (select count(distinct (value->>'kind',value->>'id')) from jsonb_array_elements(documents)) <> jsonb_array_length(documents) then
  raise exception 'Repeated identity in import' using errcode='22023';
 end if;
 for entry in select value from jsonb_array_elements(documents) order by value->>'kind',value->>'id' loop
  changed := public.kidquill_studio_change(uid,'create',entry->>'kind',entry->>'id',0,0,entry,coalesce(note,''));
  outcome := outcome || jsonb_build_array(jsonb_build_object('ok',true,'kind',entry->>'kind','id',entry->>'id','version',(changed->>'version')::int));
  insert into public.kidquill_studio_audit(actor_id,operation,kind,content_id,version)
   values(uid,'import',entry->>'kind',entry->>'id',(changed->>'version')::int);
 end loop;
 insert into public.kidquill_studio_audit(actor_id,operation,kind,content_id,version)
  values(uid,'import batch','import',batch::text,jsonb_array_length(documents));
 return outcome;
end $$;

-- The only student-facing read path. Drafts, reviewer identity and review notes
-- are structurally excluded rather than filtered by the client.
create function public.kidquill_published_catalog()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'kind',v.kind,'id',v.content_id,'version',v.version,
  'publishedAt',v.published_at,'document',
   jsonb_build_object('kind',v.kind,'id',v.content_id,'title',v.payload->'title',
    'provenance',jsonb_build_object('source','manual'),'data',kidquill_private.student_data(v.kind,v.payload->'data',v.version))
 ) order by v.kind,v.content_id), '[]'::jsonb)
 from public.kidquill_studio_versions v
 where v.state='published' and v.kind in ('language','topic','lesson','question','set','quiz','daily')
 and (v.kind<>'language'
  or exists(select 1 from kidquill_private.question_keys k where k.language=v.content_id)
  or exists(select 1 from public.kidquill_studio_versions child where child.state='published'
   and child.kind in ('lesson','quiz') and child.payload#>>'{data,language}'=v.content_id))
 and (v.kind not in ('lesson','question','set','quiz') or kidquill_private.live_topic(
  coalesce(v.payload#>>'{data,question,language}',v.payload#>>'{data,language}'),
  coalesce(v.payload#>>'{data,question,topic}',v.payload#>>'{data,topic}')))
 and (v.kind<>'daily' or (
  exists (select 1 from public.kidquill_studio_versions q where q.kind='quiz' and q.state='published'
    and q.content_id=v.payload#>>'{data,quizId}')
  and v.payload#>>'{data,date}' = (
   statement_timestamp() at time zone (select name from pg_timezone_names where name=v.payload#>>'{data,timezone}')
  )::date::text
 ))
$$;

create table kidquill_private.published_quiz_runs (
 learner_id uuid not null references auth.users(id) on delete cascade,
 run_id uuid not null,
 kind text generated always as ('quiz'::text) stored,
 quiz_id text not null,
 quiz_version integer not null,
 started_at timestamptz not null default clock_timestamp(),
 answers jsonb not null default '[]',
 primary key(learner_id,run_id),
 foreign key(kind,quiz_id,quiz_version) references public.kidquill_studio_versions(kind,content_id,version)
);
alter table kidquill_private.published_quiz_runs enable row level security;
revoke all on kidquill_private.published_quiz_runs from public,anon,authenticated,service_role;

create function public.kidquill_start_published(run uuid, quiz_id text, quiz_version integer)
returns boolean language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null then raise exception 'Sign in to start this quiz' using errcode='42501'; end if;
 if exists(select 1 from kidquill_private.published_quiz_runs r where r.learner_id=uid and r.run_id=run
   and r.quiz_id=$2 and r.quiz_version=$3) then return true; end if;
 perform 1 from public.kidquill_studio_versions v where v.kind='quiz' and v.content_id=$2 and v.version=$3
  and v.state='published' and kidquill_private.live_topic(v.payload#>>'{data,language}',v.payload#>>'{data,topic}') for share;
 if not found then raise exception 'Quiz version is no longer available to start' using errcode='22023'; end if;
 insert into kidquill_private.published_quiz_runs(learner_id,run_id,quiz_id,quiz_version)
  values(uid,run,$2,$3) on conflict do nothing;
 return exists(select 1 from kidquill_private.published_quiz_runs r where r.learner_id=uid and r.run_id=run
   and r.quiz_id=$2 and r.quiz_version=$3);
end $$;

-- An assigned run can finish against its original version even after archive.
create function public.kidquill_grade_published(run uuid, question_id text, selected text[])
returns jsonb language plpgsql security definer set search_path='' as $$
declare assigned kidquill_private.published_quiz_runs%rowtype; snapshot jsonb; item jsonb;
 expected text[]; chosen text[]; answer jsonb;
begin
 if auth.uid() is null then raise exception 'Sign in to grade this quiz' using errcode='42501'; end if;
 select * into assigned from kidquill_private.published_quiz_runs r
  where r.learner_id=auth.uid() and r.run_id=run for update;
 if not found then raise exception 'Quiz assignment unavailable' using errcode='42501'; end if;
 select value into answer from jsonb_array_elements(assigned.answers) where value->>'questionId'=question_id;
 if found then return answer; end if;
 select v.payload into snapshot from public.kidquill_studio_versions v
  where v.kind='quiz' and v.content_id=assigned.quiz_id and v.version=assigned.quiz_version;
 item := (snapshot#>'{data,questions}') -> jsonb_array_length(assigned.answers);
 if item is null or item->>'id' is distinct from question_id then
  raise exception 'Answer the assigned questions in order' using errcode='22023'; end if;
 if statement_timestamp() >= assigned.started_at + make_interval(mins=>(snapshot#>>'{data,timeLimitMinutes}')::integer) then
  raise exception 'Quiz time limit reached' using errcode='22023';
 end if;
 if selected is null or cardinality(selected) not between 1 and 6
   or (item->>'type'<>'multiple' and cardinality(selected)<>1)
   or cardinality(selected) <> cardinality(array(select distinct value from unnest(selected) value)) then
  raise exception 'Invalid answer' using errcode='22023'; end if;
 if exists(select 1 from unnest(selected) as picked(option_id) where not exists(
   select 1 from jsonb_array_elements(item->'options') as options(opt) where opt->>'id'=picked.option_id)) then
  raise exception 'Answer is not an option in this question' using errcode='22023'; end if;
 expected := array(select value from jsonb_array_elements_text(item->'correctOptionIds') value order by value);
 chosen := array(select value from unnest(selected) value order by value);
 answer := jsonb_build_object('questionId',question_id,'correct',expected=chosen,'selected',selected,
  'at',floor(extract(epoch from clock_timestamp())*1000)::bigint);
 update kidquill_private.published_quiz_runs set answers=answers || jsonb_build_array(answer)
  where learner_id=assigned.learner_id and run_id=assigned.run_id;
 return answer;
end $$;

revoke all on function public.kidquill_studio_change(uuid,text,text,text,integer,integer,jsonb,text),
 public.kidquill_studio_import(uuid,jsonb,text),public.kidquill_published_catalog(),
 public.kidquill_start_published(uuid,text,integer),public.kidquill_grade_published(uuid,text,text[]) from public,anon,authenticated,service_role;
grant execute on function public.kidquill_studio_change(uuid,text,text,text,integer,integer,jsonb,text),
 public.kidquill_studio_import(uuid,jsonb,text) to authenticated;
grant execute on function public.kidquill_published_catalog() to anon,authenticated;
grant execute on function public.kidquill_start_published(uuid,text,integer),public.kidquill_grade_published(uuid,text,text[]) to authenticated;

commit;

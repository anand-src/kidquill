-- Permit one daily assignment per course per local date. Legacy quizzes stay visible.
set local lock_timeout = '5s';
alter table public.kidquill_studio_versions add column daily_language text, add column listed_from timestamptz;
update public.kidquill_studio_versions d set daily_language=(
 select q.payload#>>'{data,language}' from public.kidquill_studio_versions q
 where q.kind='quiz' and q.content_id=d.payload#>>'{data,quizId}' and q.published_at is not null
 order by (q.state='published') desc, q.version desc limit 1)
 where d.kind='daily' and d.state in ('validated','reviewed','published');
alter table public.kidquill_studio_versions add constraint daily_course_required
 check (kind<>'daily' or state<>'published' or daily_language is not null);
create unique index studio_daily_course_slot on public.kidquill_studio_versions
 ((payload#>>'{data,timezone}'),(payload#>>'{data,date}'),daily_language) where kind='daily' and state='published';
drop index public.studio_one_daily_slot;

CREATE OR REPLACE FUNCTION kidquill_private.check_studio_publication()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if new.kind='language' and new.state in ('validated','reviewed','published') and not coalesce(
   jsonb_typeof(new.payload#>'{data,description}')='string'
   and length(btrim(new.payload#>>'{data,description}')) between 1 and 12000, false) then
  raise exception 'A course needs a description before validation' using errcode='22023';
 end if;
 if new.kind='language' and new.state='published' and not kidquill_private.supported_course(new.content_id) then
  raise exception 'Course publication requires a supported student course with server grading keys' using errcode='22023';
 end if;
 if new.kind='daily' and new.state in ('validated','reviewed','published') then
  if not kidquill_private.valid_daily(new.payload) then
   raise exception 'Daily schedule needs an available published quiz, a valid date and an IANA timezone' using errcode='22023';
  end if;
  select q.payload#>>'{data,language}' into new.daily_language
    from public.kidquill_studio_versions q
    where q.kind='quiz' and q.state='published' and q.content_id=new.payload#>>'{data,quizId}' for share;
  if new.daily_language is null then raise exception 'Missing course for daily quiz'; end if;
  if exists(select 1 from public.kidquill_studio_versions d where d.kind='daily' and d.state='published'
    and d.content_id<>new.content_id and d.daily_language=new.daily_language
    and d.payload#>'{data,date}'=new.payload#>'{data,date}'
    and d.payload#>'{data,timezone}'=new.payload#>'{data,timezone}') then
   raise exception 'A daily quiz is already scheduled for this course, date and timezone' using errcode='23505';
  end if;
 end if;
 if new.kind='quiz' and new.state='published' and exists (
   select 1 from public.kidquill_studio_versions d
   where d.kind='daily' and d.state='published' and d.payload#>>'{data,quizId}'=new.content_id
     and d.daily_language is distinct from new.payload#>>'{data,language}') then
   raise exception 'A scheduled quiz must keep its original course' using errcode='22023';
 end if;
 return new;
end
$function$;

CREATE OR REPLACE FUNCTION public.kidquill_studio_change(owner_id uuid, action text, item_kind text, item_id text, item_version integer, expected_sequence integer, document jsonb, note text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
   -- The publication trigger and unique index enforce the per-course slot.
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
end $function$;

-- Only new quizzes with an explicit release timestamp wait until the scheduled day.
CREATE OR REPLACE FUNCTION public.kidquill_published_catalog()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(jsonb_build_object(
  'kind',v.kind,'id',v.content_id,'version',v.version,'publishedAt',v.published_at,
  'document',jsonb_build_object('kind',v.kind,'id',v.content_id,'title',v.payload->'title',
   'provenance',jsonb_build_object('source','manual'),'data',kidquill_private.student_data(v.kind,v.payload->'data',v.version))
 ) || case when v.kind='daily' then jsonb_build_object('availableForMs',floor(extract(epoch from (
     (((statement_timestamp() at time zone zone.name)::date + 1)::timestamp at time zone zone.name)
       - statement_timestamp())) * 1000)::bigint)
   else '{}'::jsonb end order by v.kind,v.content_id), '[]'::jsonb)
 from public.kidquill_studio_versions v
 left join pg_timezone_names zone on v.kind='daily' and zone.name=v.payload#>>'{data,timezone}'
 where (v.listed_from is null or v.listed_from <= statement_timestamp())
 and v.state='published' and v.kind in ('language','topic','lesson','question','set','quiz','daily')
 and (v.kind<>'language' or kidquill_private.supported_course(v.content_id))
 and (v.kind<>'topic' or kidquill_private.supported_course(v.payload#>>'{data,language}'))
 and (v.kind not in ('lesson','question','set','quiz') or kidquill_private.live_topic(
   coalesce(v.payload#>>'{data,question,language}',v.payload#>>'{data,language}'),
   coalesce(v.payload#>>'{data,question,topic}',v.payload#>>'{data,topic}')))
 and (v.kind<>'daily' or (
  v.payload#>>'{data,date}' = (statement_timestamp() at time zone zone.name)::date::text
  and exists(select 1 from public.kidquill_studio_versions q where q.kind='quiz' and q.state='published'
    and q.content_id=v.payload#>>'{data,quizId}'
    and kidquill_private.live_topic(q.payload#>>'{data,language}',q.payload#>>'{data,topic}'))))
$function$;

CREATE OR REPLACE FUNCTION public.kidquill_start_published(run uuid, quiz_id text, quiz_version integer)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare uid uuid:=auth.uid();
begin
 if uid is null then raise exception 'Sign in to start this quiz' using errcode='42501'; end if;
 if exists(select 1 from kidquill_private.published_quiz_runs r where r.learner_id=uid and r.run_id=run
   and r.quiz_id=$2 and r.quiz_version=$3) then return true; end if;
 perform 1 from public.kidquill_studio_versions v where v.kind='quiz' and v.content_id=$2 and v.version=$3
  and v.state='published' and (v.listed_from is null or v.listed_from <= statement_timestamp()) and kidquill_private.live_topic(v.payload#>>'{data,language}',v.payload#>>'{data,topic}') for share;
 if not found then raise exception 'Quiz version is no longer available to start' using errcode='22023'; end if;
 insert into kidquill_private.published_quiz_runs(learner_id,run_id,quiz_id,quiz_version)
  values(uid,run,$2,$3) on conflict do nothing;
 return exists(select 1 from kidquill_private.published_quiz_runs r where r.learner_id=uid and r.run_id=run
   and r.quiz_id=$2 and r.quiz_version=$3);
end $function$;

begin;

-- Match the student practice registry and require server-owned grading keys.
-- Keeping this guard in the database also protects older Studio clients.
create function kidquill_private.supported_course(course text) returns boolean
language sql stable set search_path='' as $$
 select course in ('c','python')
  and exists(select 1 from kidquill_private.question_keys k where k.language=course)
$$;

create or replace function kidquill_private.live_topic(course text, topic text) returns boolean
language sql stable set search_path='' as $$
 select kidquill_private.supported_course(course) and (
  exists(select 1 from kidquill_private.question_keys k where k.language=course and k.topic=$2)
  or exists(select 1 from public.kidquill_studio_versions t where t.kind='topic' and t.content_id=$2
    and t.payload#>>'{data,language}'=course and t.state='published'))
$$;

create or replace function kidquill_private.valid_daily(payload jsonb) returns boolean
language plpgsql stable set search_path='' as $$
begin
 return coalesce($1#>>'{data,date}' ~ '^\d{4}-\d{2}-\d{2}$'
  and ($1#>>'{data,date}')::date is not null
  and exists(select 1 from pg_timezone_names where name=$1#>>'{data,timezone}')
  and exists(select 1 from public.kidquill_studio_versions q
    where q.kind='quiz' and q.content_id=$1#>>'{data,quizId}' and q.state='published'
    and kidquill_private.live_topic(q.payload#>>'{data,language}',q.payload#>>'{data,topic}')), false);
exception when datetime_field_overflow or invalid_datetime_format then
 return false;
end
$$;

-- Use the existing RPC's state machine, locks, sequencing and audit. Also
-- cover restore (an INSERT) and reject invalid daily content before review.
create function kidquill_private.check_studio_publication() returns trigger
language plpgsql set search_path='' as $$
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
  if exists(select 1 from public.kidquill_studio_versions d where d.kind='daily' and d.state='published'
    and d.content_id<>new.content_id and d.payload#>'{data,date}'=new.payload#>'{data,date}'
    and d.payload#>'{data,timezone}'=new.payload#>'{data,timezone}') then
   raise exception 'A daily quiz is already scheduled for this date and timezone' using errcode='23505';
  end if;
 end if;
 return new;
end
$$;
create trigger studio_publication_eligibility before insert or update of state on public.kidquill_studio_versions
 for each row execute function kidquill_private.check_studio_publication();
revoke all on function kidquill_private.supported_course(text), kidquill_private.check_studio_publication()
 from public,anon,authenticated,service_role;

create or replace function public.kidquill_published_catalog()
returns jsonb language sql stable security definer set search_path='' as $$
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
 where v.state='published' and v.kind in ('language','topic','lesson','question','set','quiz','daily')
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
$$;

commit;

CREATE OR REPLACE FUNCTION kidquill_private.supported_course(course text)
 RETURNS boolean LANGUAGE sql STABLE SET search_path TO ''
AS $function$
 select course in ('c','python','java') and exists(select 1 from kidquill_private.question_keys k where k.language=course)
$function$;

-- Java starter v1 uses immutable bundled snapshots. Send the publication metadata
-- and let the app restore these ten questions locally. Later versions use full data.
CREATE OR REPLACE FUNCTION public.kidquill_published_catalog()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(jsonb_build_object(
  'kind',v.kind,'id',v.content_id,'version',v.version,'publishedAt',v.published_at,
  'document',jsonb_build_object('kind',v.kind,'id',v.content_id,'title',v.payload->'title',
   'provenance',jsonb_build_object('source','manual'),'data',case when v.kind='quiz' and v.content_id ~ '^java-start-[0-9]{2}-[0-9]{2}$' and v.version=1
    and v.payload#>>'{data,language}'='java' then kidquill_private.student_data('quiz',jsonb_set(v.payload->'data','{questions}','[]'::jsonb),v.version) || '{"questions":[]}'::jsonb
    else kidquill_private.student_data(v.kind,v.payload->'data',v.version) end)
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
$function$
;

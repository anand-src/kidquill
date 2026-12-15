-- Catalogue performance (learner library, daily quiz, quiz start).
--
-- The previous definition evaluated supported_course()/live_topic() once per
-- published row (1,103 quizzes plus 1,101 daily slots on production) and joined
-- pg_timezone_names for every row. This version precomputes the eligible
-- language/topic pairs and the daily clock once per statement.
--
-- Behaviour is intentionally unchanged: same rows, same JSON, same release
-- dates (listed_from), same daily expiry window and the same compact Java
-- snapshot. Only the query plan changes. The rollback is in
-- supabase/operations/catalog-performance-rollback.sql.

create or replace function public.kidquill_published_catalog() returns jsonb
language sql stable security definer set search_path='' as $$
 with snapshot as (
   select statement_timestamp() as now
 ), daily_zones as materialized (
   -- Only the timezones used by published, listed schedules.
   select distinct d.payload#>>'{data,timezone}' as name
   from public.kidquill_studio_versions d
   where d.kind='daily' and d.state='published'
     and (d.listed_from is null or d.listed_from <= statement_timestamp())
     and d.payload#>>'{data,timezone}' is not null
 ), zone_clock as materialized (
   -- One local date and one millisecond countdown per scheduled timezone.
   select n.name,
     (s.now at time zone n.name)::date as today,
     floor(extract(epoch from (
       (((s.now at time zone n.name)::date + 1)::timestamp at time zone n.name) - s.now
     )) * 1000)::bigint as available_for_ms
   from pg_timezone_names n
   join daily_zones z on z.name = n.name
   cross join snapshot s
 ), key_pairs as materialized (
   select distinct k.language, k.topic from kidquill_private.question_keys k
 ), supported as materialized (
   select distinct language from key_pairs where language in ('c','python','java')
 ), published_topics as materialized (
   select distinct t.payload#>>'{data,language}' as language, t.content_id as topic
   from public.kidquill_studio_versions t
   where t.kind='topic' and t.state='published'
 ), live_topic_pairs as materialized (
   select language, topic from key_pairs where language in (select language from supported)
   union
   select language, topic from published_topics where language in (select language from supported)
 ), published_quizzes as materialized (
   select q.content_id, q.payload#>>'{data,language}' as language, q.payload#>>'{data,topic}' as topic
   from public.kidquill_studio_versions q
   where q.kind='quiz' and q.state='published'
 ), live_daily_quizzes as materialized (
   -- A scheduled quiz is startable only when its topic is live.
   select distinct q.content_id from published_quizzes q
   where exists (select 1 from live_topic_pairs l where l.language=q.language and l.topic=q.topic)
 )
 select coalesce(jsonb_agg(jsonb_build_object(
  'kind',v.kind,'id',v.content_id,'version',v.version,'publishedAt',v.published_at,
  'document',jsonb_build_object('kind',v.kind,'id',v.content_id,'title',v.payload->'title',
   'provenance',jsonb_build_object('source','manual'),'data',case when v.kind='quiz' and v.content_id ~ '^java-start-[0-9]{2}-[0-9]{2}$' and v.version=1
    and v.payload#>>'{data,language}'='java' then kidquill_private.student_data('quiz',jsonb_set(v.payload->'data','{questions}','[]'::jsonb),v.version) || '{"questions":[]}'::jsonb
    else kidquill_private.student_data(v.kind,v.payload->'data',v.version) end)
 ) || case when v.kind='daily' then jsonb_build_object('availableForMs',zc.available_for_ms)
   else '{}'::jsonb end order by v.kind,v.content_id), '[]'::jsonb)
 from public.kidquill_studio_versions v
 left join zone_clock zc on v.kind='daily' and zc.name=v.payload#>>'{data,timezone}'
 where (v.listed_from is null or v.listed_from <= statement_timestamp())
 and v.state='published' and v.kind in ('language','topic','lesson','question','set','quiz','daily')
 and (v.kind<>'language' or v.content_id in (select language from supported))
 and (v.kind<>'topic' or v.payload#>>'{data,language}' in (select language from supported))
 and (v.kind not in ('lesson','question','set','quiz') or exists (
   select 1 from live_topic_pairs l
   where l.language=coalesce(v.payload#>>'{data,question,language}',v.payload#>>'{data,language}')
     and l.topic=coalesce(v.payload#>>'{data,question,topic}',v.payload#>>'{data,topic}')))
 and (v.kind<>'daily' or (
   v.payload#>>'{data,date}' = zc.today::text
   and v.payload#>>'{data,quizId}' in (select content_id from live_daily_quizzes)))
$$;

-- Ownership and grants are preserved by CREATE OR REPLACE:
--   security definer, owned by the migration role, execute granted to anon and
--   authenticated only (public/anon/authenticated/service_role revoked).

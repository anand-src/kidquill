-- Rollback for 20261215160000_kidquill_question_inventory_performance.sql
-- Restores the previous public.kidquill_question_inventory() definition exactly.
-- Ownership, SECURITY DEFINER and grants are preserved by CREATE OR REPLACE.
-- Run manually with the migration role, then verify:
--   select public.kidquill_question_inventory();

create or replace function public.kidquill_question_inventory()
returns jsonb
language sql
stable security definer
set search_path to ''
as $function$
 with practice as (
   select id, language, topic from kidquill_private.question_keys
 ), quiz_questions as (
   select q ->> 'id' as id, q ->> 'language' as language, q ->> 'topic' as topic
   from public.kidquill_studio_versions v
   cross join lateral jsonb_array_elements(case when jsonb_typeof(v.payload #> '{data,questions}') = 'array'
     then v.payload #> '{data,questions}' else '[]'::jsonb end) q
   where v.kind = 'quiz' and v.state = 'published'
     and kidquill_private.live_topic(v.payload #>> '{data,language}', v.payload #>> '{data,topic}')
 ), published as (
   select id, language, topic from quiz_questions where id is not null
 ), new_published as (
   select * from published p
   where not exists(select 1 from practice where practice.id = p.id)
 ), live_published as (
   select * from new_published where kidquill_private.live_topic(language, topic)
 ), all_live as (
   select id, language, topic from practice
   union all
   select id, language, topic from live_published
 )
 select jsonb_build_object(
   'total', (select count(distinct id) from all_live),
   'byLanguage', (select coalesce(jsonb_object_agg(language, n), '{}'::jsonb)
     from (select language, count(distinct id) n from all_live group by 1) s),
   'byTopic', (select coalesce(jsonb_object_agg(language || ':' || topic, n), '{}'::jsonb)
     from (select language, topic, count(distinct id) n from all_live group by 1,2) s),
   'practice', jsonb_build_object(
     'total', (select count(distinct id) from practice),
     'byLanguage', (select coalesce(jsonb_object_agg(language, n), '{}'::jsonb)
       from (select language, count(distinct id) n from practice group by 1) s),
     'byTopic', (select coalesce(jsonb_object_agg(language || ':' || topic, n), '{}'::jsonb)
       from (select language, topic, count(distinct id) n from practice group by 1,2) s)),
   'published', jsonb_build_object(
     'total', (select count(distinct id) from live_published),
     'byLanguage', (select coalesce(jsonb_object_agg(language, n), '{}'::jsonb)
       from (select language, count(distinct id) n from live_published group by 1) s),
     'byTopic', (select coalesce(jsonb_object_agg(language || ':' || topic, n), '{}'::jsonb)
       from (select language, topic, count(distinct id) n from live_published group by 1,2) s)))
$function$;

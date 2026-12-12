-- One authoritative question inventory for the student UI. Counts are unique
-- question IDs, not placements: bundled practice questions plus published
-- Studio questions that are not already part of the practice bank. A question
-- inside several published quizzes is counted once. Only aggregate counts are
-- returned; no question text, answer key or learner data leaves the database.
begin;

create function public.kidquill_question_inventory() returns jsonb
language sql stable security definer set search_path = '' as $$
 with practice as (
   select id, language, topic from kidquill_private.question_keys
 ), studio_questions as (
   select v.payload #>> '{data,question,id}' as id,
     v.payload #>> '{data,question,language}' as language,
     v.payload #>> '{data,question,topic}' as topic
   from public.kidquill_studio_versions v
   where v.kind = 'question' and v.state = 'published'
 ), quiz_questions as (
   select q ->> 'id' as id, q ->> 'language' as language, q ->> 'topic' as topic
   from public.kidquill_studio_versions v
   cross join lateral jsonb_array_elements(case when jsonb_typeof(v.payload #> '{data,questions}') = 'array'
     then v.payload #> '{data,questions}' else '[]'::jsonb end) q
   where v.kind = 'quiz' and v.state = 'published'
 ), published as (
   select id, language, topic from studio_questions where id is not null
   union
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
$$;

revoke all on function public.kidquill_question_inventory() from public, anon, authenticated, service_role;
grant execute on function public.kidquill_question_inventory() to anon, authenticated;

commit;

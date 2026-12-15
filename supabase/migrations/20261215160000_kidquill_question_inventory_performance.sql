-- Question inventory performance (Home and Practice counts).
--
-- The previous definition called live_topic() for every published quiz and
-- again for every question inside it, expanded 1,103 quizzes, and ignored
-- listed_from, so future content was counted and the anon statement timeout
-- (3 s) was exceeded. This version deduplicates language/topic pairs first,
-- evaluates live_topic() once per distinct pair, and anti-joins question IDs
-- directly against kidquill_private.question_keys.
--
-- The JSON shape, distinct counting, SECURITY DEFINER, search_path, ownership
-- and grants are unchanged. Rollback: supabase/operations/question-inventory-rollback.sql.

create or replace function public.kidquill_question_inventory() returns jsonb
language sql stable security definer set search_path = '' as $$
 with practice as materialized (
   select id, language, topic from kidquill_private.question_keys
 ),
 -- 1. Distinct language/topic pairs first, without calling live_topic().
 quiz_pairs as materialized (
   select distinct q.payload#>>'{data,language}' as language, q.payload#>>'{data,topic}' as topic
   from public.kidquill_studio_versions q
   where q.kind = 'quiz' and q.state = 'published'
     and (q.listed_from is null or q.listed_from <= statement_timestamp())
 ),
 question_pairs as materialized (
   select distinct e->>'language' as language, e->>'topic' as topic
   from public.kidquill_studio_versions q
   cross join lateral jsonb_array_elements(case when jsonb_typeof(q.payload #> '{data,questions}') = 'array'
     then q.payload #> '{data,questions}' else '[]'::jsonb end) e
   where q.kind = 'quiz' and q.state = 'published'
     and (q.listed_from is null or q.listed_from <= statement_timestamp())
 ),
 pairs as materialized (
   select language, topic from quiz_pairs
   union
   select language, topic from question_pairs
 ),
 -- 2. Eligible pairs: live_topic() runs once per distinct pair.
 eligible as materialized (
   select p.language, p.topic from pairs p
   where kidquill_private.live_topic(p.language, p.topic)
 ),
 -- 3. Quizzes whose course/topic pair is eligible (and already released).
 eligible_quizzes as materialized (
   select q.payload
   from public.kidquill_studio_versions q
   where q.kind = 'quiz' and q.state = 'published'
     and (q.listed_from is null or q.listed_from <= statement_timestamp())
     and exists (select 1 from eligible e
       where e.language = q.payload#>>'{data,language}' and e.topic = q.payload#>>'{data,topic}')
 ),
 quiz_questions as materialized (
   select e->>'id' as id, e->>'language' as language, e->>'topic' as topic
   from eligible_quizzes q
   cross join lateral jsonb_array_elements(case when jsonb_typeof(q.payload #> '{data,questions}') = 'array'
     then q.payload #> '{data,questions}' else '[]'::jsonb end) e
   where e->>'id' is not null
 ),
 -- 4. Direct anti-join by question ID against the practice bank.
 new_published as materialized (
   select q.id, q.language, q.topic from quiz_questions q
   where not exists (select 1 from kidquill_private.question_keys k where k.id = q.id)
 ),
 live_published as materialized (
   select n.id, n.language, n.topic from new_published n
   where exists (select 1 from eligible e where e.language = n.language and e.topic = n.topic)
 ),
 all_live as (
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

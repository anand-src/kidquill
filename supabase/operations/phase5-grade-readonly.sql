-- Run as the established read-only verification role. Only aggregate results leave the database.
with fixtures as materialized (
  select s.language, s.topic, s.question_ids, expected.correct,
    jsonb_build_object(
      'id','phase5-readonly','language',s.language,'topic',s.topic,
      'kind','lesson','status','complete','questionIds',s.question_ids,
      'index',cardinality(s.question_ids)-1,'startedAt',1,'updatedAt',2,
      'attempts',jsonb_agg(jsonb_build_object(
        'questionId',q.id,'at',2,'day','2026-12-08','correct',not expected.correct,
        'selected',case when expected.correct then k.correct_ids else array[
          (select opt.id from unnest(k.option_ids) with ordinality opt(id,n)
           where not (opt.id = any(k.correct_ids)) order by opt.n limit 1)
        ] end
      ) order by q.n)
    ) as proposed
  from kidquill_private.lesson_sets s
  cross join (values (true),(false)) expected(correct)
  cross join lateral unnest(s.question_ids) with ordinality q(id,n)
  join kidquill_private.question_keys k on k.id=q.id
  group by s.language,s.topic,s.question_ids,expected.correct
), graded as materialized (
  select *, kidquill_private.canonical_session(proposed,'phase5-readonly') as result
  from fixtures
)
select current_setting('transaction_read_only') as read_only,
  (select count(*) from graded where correct) as ordered_sets_checked,
  (select count(*) from graded) as graded_sessions,
  count(distinct a.value->>'questionId') as question_ids_checked,
  count(*) filter (where g.correct) as correct_attempts_checked,
  count(*) filter (where not g.correct) as incorrect_attempts_checked,
  count(*) filter (where (a.value->>'correct')::boolean is distinct from g.correct
    or a.value->>'questionId' is distinct from g.question_ids[a.n::int]) as grading_or_order_mismatches,
  (select count(*) from graded where result->'questionIds' is distinct from to_jsonb(question_ids)
    or jsonb_array_length(result->'attempts') is distinct from cardinality(question_ids)) as session_shape_mismatches
from graded g cross join lateral jsonb_array_elements(g.result->'attempts') with ordinality a(value,n);

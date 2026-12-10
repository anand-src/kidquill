-- Additive, backward-compatible replacement for the C-only adaptive evidence
-- validation. The language is derived from the stored question versions, never
-- trusted from the client, and all questions in one session must share it.
-- C behaviour is unchanged; Python becomes valid once its question versions
-- are registered through the existing Studio publication pipeline.

create or replace function kidquill_private.adaptive_session(v jsonb, stable_id text) returns jsonb
language plpgsql stable set search_path='' as $$
declare ids text[]; versions jsonb; step bigint; started bigint; updated bigint; last_at bigint; at_ms bigint;
 i integer; a jsonb; k kidquill_private.question_versions%rowtype; chosen text[]; graded jsonb := '[]';
 lang text; matched integer;
begin
 if v->>'id' is distinct from stable_id or v->>'topic' is distinct from 'adaptive'
 or v->>'kind' is distinct from 'adaptive' or coalesce(v->>'mode','') not in ('diagnostic','weak','mistakes','lessons','mixed','challenge','revision')
 or coalesce(v->>'status','') not in ('active','complete') or jsonb_typeof(v->'questionIds') is distinct from 'array'
 or jsonb_typeof(v->'attempts') is distinct from 'array' then raise exception 'Invalid adaptive session' using errcode='22023'; end if;
 ids := array(select jsonb_array_elements_text(v->'questionIds'));
 versions := coalesce(v->'questionVersions', to_jsonb(array_fill(1,array[cardinality(ids)])));
 -- Derive the course from registered content instead of trusting v->>'language'.
 select count(*) into matched from (select distinct id from kidquill_private.question_versions where id = any(ids)) known;
 if matched <> cardinality(ids) then raise exception 'Unknown question version' using errcode='22023'; end if;
 select language into lang from kidquill_private.question_versions where id = ids[1] limit 1;
 if lang is null or exists (select 1 from kidquill_private.question_versions where id = any(ids) and language is distinct from lang) then
   raise exception 'Mixed question languages' using errcode='22023';
 end if;
 if v->>'language' is distinct from lang then raise exception 'Invalid adaptive session' using errcode='22023'; end if;
 step := kidquill_private.integer(v->'index');
 started := kidquill_private.integer(v->'startedAt');
 updated := kidquill_private.integer(v->'updatedAt');
 last_at := started;
 if cardinality(ids) not between 1 and 20 or (select count(distinct id) from unnest(ids) id)<>cardinality(ids)
 or jsonb_typeof(versions) is distinct from 'array' or jsonb_array_length(versions)<>cardinality(ids)
 or step >= cardinality(ids) or updated<started
 or (v->>'status'='complete' and (step<>cardinality(ids)-1 or jsonb_array_length(v->'attempts')<>cardinality(ids)))
 or (v->>'status'='active' and jsonb_array_length(v->'attempts') not in (step,step+1)) then
 raise exception 'Invalid adaptive progress' using errcode='22023'; end if;
 for i in 1..cardinality(ids) loop
  select * into k from kidquill_private.question_versions where id=ids[i] and language=lang
   and version=kidquill_private.integer(versions->(i-1));
  if not found then raise exception 'Unknown question version' using errcode='22023'; end if;
  a := v->'attempts'->(i-1);
  if a is null then continue; end if;
  if a->>'questionId' is distinct from ids[i] or jsonb_typeof(a->'selected') is distinct from 'array'
    or coalesce(a->>'day','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Invalid adaptive attempt' using errcode='22023'; end if;
  chosen := array(select jsonb_array_elements_text(a->'selected'));
  at_ms := kidquill_private.integer(a->'at');
  if cardinality(chosen) not between 1 and 6 or (not k.multiple and cardinality(chosen)<>1)
  or (select count(distinct item) from unnest(chosen) item)<>cardinality(chosen)
  or not (chosen <@ k.option_ids) or at_ms<last_at or at_ms>updated then raise exception 'Invalid adaptive answer' using errcode='22023'; end if;
  graded := graded || jsonb_build_array(jsonb_build_object('questionId',ids[i],'selected',chosen,
    'correct',chosen @> k.correct_ids and chosen <@ k.correct_ids,'at',at_ms,'day',a->>'day'));
  last_at:=at_ms;
 end loop;
 return jsonb_build_object('id',stable_id,'language',lang,'topic','adaptive','kind','adaptive','mode',v->>'mode',
  'questionIds',ids,'questionVersions',versions,'index',step,'status',v->>'status','startedAt',started,'updatedAt',updated,'attempts',graded);
end $$;

revoke all on function kidquill_private.adaptive_session(jsonb,text) from public,anon,authenticated,service_role;

-- Route canonical sessions from registered lesson sets instead of the
-- hard-coded C topic names. canonical_session() still validates the language,
-- question versions and lesson-set membership server-side.
create or replace function public.kidquill_write_evidence(owner_id uuid, record_kind text, stable_id text, proposed jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare prior public.kidquill_evidence%rowtype; v jsonb; answer jsonb; stamped bigint; due bigint; ver bigint;
 lesson text; objective text; q text; sid text; rev bigint; exact_version bigint;
begin
 if auth.uid() is null or owner_id is distinct from auth.uid() then raise exception 'Account changed' using errcode='42501'; end if;
 if coalesce(stable_id,'') !~ '^[a-zA-Z0-9_/-]{1,240}$' or jsonb_typeof(proposed) is distinct from 'object'
 or pg_column_size(proposed)>150000 then raise exception 'Invalid evidence envelope' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(owner_id::text,0));
 select * into prior from public.kidquill_evidence where user_id=owner_id and kind=record_kind and record_id=stable_id;
 if record_kind='session' then
  if proposed->>'kind'='adaptive' then v:=kidquill_private.adaptive_session(proposed,stable_id);
  elsif exists(select 1 from kidquill_private.lesson_sets where language=proposed->>'language' and topic=proposed->>'topic') then v:=kidquill_private.canonical_session(proposed,stable_id);
  else raise exception 'Use the existing practice protocol' using errcode='22023'; end if;
  if prior.revision is not null and prior.content is distinct from v and (
    prior.content - array['attempts','index','status','updatedAt'] is distinct from v - array['attempts','index','status','updatedAt']
    or prior.content->>'status'='complete' or (prior.content->>'index')::integer>(v->>'index')::integer
    or (prior.content->>'updatedAt')::bigint>(v->>'updatedAt')::bigint
    or exists(select 1 from jsonb_array_elements(prior.content->'attempts') with ordinality e(item,n) where item is distinct from v->'attempts'->((n-1)::integer))
  ) then return to_jsonb(prior); end if;
 elsif record_kind in ('visit','objective') then
  lesson:=proposed->>'lessonId'; objective:=proposed->>'objectiveId'; stamped:=kidquill_private.integer(proposed->'at');
  if not exists(select 1 from kidquill_private.reading_objectives where lesson_id=lesson
     and (record_kind='visit' or objective=any(ids))) or stable_id is distinct from
     (case when record_kind='visit' then lesson else lesson||'/'||objective end)
     or (record_kind='objective' and jsonb_typeof(proposed->'checked') is distinct from 'boolean') then
     raise exception 'Unknown lesson or objective' using errcode='22023'; end if;
  v:=jsonb_build_object('lessonId',lesson,'at',stamped);
  if record_kind='objective' then v:=v||jsonb_build_object('objectiveId',objective,'checked',proposed->'checked'); end if;
  if prior.revision is not null and ((prior.content->>'at')::bigint>stamped or
    ((prior.content->>'at')::bigint=stamped and (record_kind='visit' or prior.content->>'checked'='false'))) then return to_jsonb(prior); end if;
 elsif record_kind in ('hint','postpone') then
  sid:=proposed->>'sessionId'; q:=proposed->>'questionId'; stamped:=kidquill_private.integer(proposed->'at');
  if stable_id is distinct from sid||'/'||q||'/'||stamped::text then raise exception 'Invalid answer identity' using errcode='22023'; end if;
  select item,coalesce((content->'questionVersions'->>((n-1)::integer))::bigint,1) into answer,exact_version
   from (select content from public.kidquill_evidence where user_id=owner_id and kind='session' and record_id=sid
         union all select content from public.kidquill_learning where user_id=owner_id and kind='session' and record_id=sid) sessions
   cross join lateral jsonb_array_elements(content->'attempts') with ordinality a(item,n)
   where item->>'questionId'=q and (item->>'at')::bigint=stamped limit 1;
  if answer is null then raise exception 'Answer not accepted' using errcode='22023'; end if;
  v:=jsonb_build_object('sessionId',sid,'questionId',q,'at',stamped);
  if record_kind='hint' then
   if answer->'selected' is distinct from proposed->'selected' or
      (proposed ? 'used' and jsonb_typeof(proposed->'used') is distinct from 'boolean') then
      raise exception 'Hint does not match accepted answer' using errcode='22023'; end if;
   ver:=case when proposed ? 'version' then kidquill_private.integer(proposed->'version') end;
   if ver is not null and ver<>exact_version then raise exception 'Hint question version mismatch' using errcode='22023'; end if;
   v:=v||jsonb_build_object('selected',answer->'selected');
   if ver is not null or prior.content ? 'version' then v:=v||jsonb_build_object('version',exact_version); end if;
   if proposed->>'used'='true' or prior.content->>'used'='true' then v:=v||'{"used":true}'::jsonb;
   elsif proposed ? 'used' or prior.content ? 'used' then v:=v||'{"used":false}'::jsonb; end if;
  else
   due:=kidquill_private.integer(proposed->'until');
   if due<=stamped or due%86400000<>0 then raise exception 'Invalid revision date' using errcode='22023'; end if;
   v:=v||jsonb_build_object('until',greatest(due,(prior.content->>'until')::bigint));
  end if;
 else raise exception 'Unknown evidence kind' using errcode='22023'; end if;
 if prior.content is not distinct from v then return to_jsonb(prior); end if;
 select coalesce(max(revision),0)+1 into rev from public.kidquill_evidence where user_id=owner_id;
 insert into public.kidquill_evidence values(owner_id,record_kind,stable_id,v,rev)
 on conflict(user_id,kind,record_id) do update set content=excluded.content,revision=excluded.revision returning * into prior;
 return to_jsonb(prior);
end $$;
revoke all on function public.kidquill_write_evidence(uuid,text,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.kidquill_write_evidence(uuid,text,text,jsonb) to authenticated;

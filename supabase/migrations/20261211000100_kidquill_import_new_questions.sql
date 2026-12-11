-- Excel imports create new question identities. A replay of the same payload
-- returns its existing version without another write or audit entry.
create function public.kidquill_import_new_questions(owner_id uuid, documents jsonb, note text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid();
  entry jsonb;
  identifier text;
  existing_version integer;
  pending jsonb:='[]'::jsonb;
  outcomes jsonb:='[]'::jsonb;
begin
  if uid is null or uid is distinct from owner_id or not public.kidquill_is_admin() then
    raise exception 'Studio permission required' using errcode='42501';
  end if;
  if jsonb_typeof(documents) is distinct from 'array' then
    raise exception 'Upload a list of questions' using errcode='22023';
  end if;
  if jsonb_array_length(documents) not between 1 and 100 or octet_length(documents::text)>600000 then
    raise exception 'Import needs 1 to 100 questions within the size limit' using errcode='22023';
  end if;
  if (select count(distinct value->>'id') from jsonb_array_elements(documents)) <> jsonb_array_length(documents) then
    raise exception 'Each question needs its own ID in the spreadsheet' using errcode='22023';
  end if;
  for entry in select value from jsonb_array_elements(documents) order by value->>'id' loop
    identifier:=entry->>'id';
    if entry->>'kind' is distinct from 'question' or coalesce(identifier,'') !~ '^[a-z0-9-]{1,128}$'
       or identifier like 'inline-%' then
      raise exception 'Import a valid standalone question with a stable ID' using errcode='22023';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('question/'||identifier,100));
    select version into existing_version from public.kidquill_studio_versions
      where kind='question' and content_id=identifier and payload=entry order by version desc limit 1;
    if existing_version is not null then
      outcomes:=outcomes||jsonb_build_array(jsonb_build_object(
        'ok',true,'kind','question','id',identifier,'version',existing_version,'replayed',true));
    elsif exists(select 1 from public.kidquill_studio_versions where kind='question' and content_id=identifier)
       or exists(select 1 from kidquill_private.question_versions where id=identifier) then
      raise exception 'Question ID % is already in use. Choose another ID or edit it in the bank.', identifier using errcode='23505';
    else
      pending:=pending||jsonb_build_array(entry);
    end if;
  end loop;
  if jsonb_array_length(pending)>0 then
    outcomes:=outcomes||public.kidquill_studio_import(uid,pending,note);
  end if;
  return outcomes;
end $$;

revoke all on function public.kidquill_import_new_questions(uuid,jsonb,text) from public, anon;
grant execute on function public.kidquill_import_new_questions(uuid,jsonb,text) to authenticated;

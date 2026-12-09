begin;

create table public.kidquill_studio_versions (
 kind text not null check(kind in ('language','topic','lesson','question','set','settings')),
 content_id text not null check(content_id ~ '^[a-z0-9-]{1,128}$'),
 version integer not null check(version>0), sequence integer not null default 1,
 state text not null default 'draft' check(state in ('draft','validated','reviewed','published','archived')),
 payload jsonb not null check(jsonb_typeof(payload)='object' and pg_column_size(payload)<=120000),
 author_id uuid references auth.users on delete set null,
 reviewer_id uuid references auth.users on delete set null,
 review_note text check(length(review_note)<=2000),
 created_at timestamptz not null default clock_timestamp(), published_at timestamptz,
 primary key(kind,content_id,version)
);
create unique index studio_single_current_version on public.kidquill_studio_versions(kind,content_id) where state='published';
create table public.kidquill_studio_audit (
 id bigint generated always as identity primary key,
 actor_id uuid references auth.users on delete set null,
 operation text not null, kind text not null, content_id text not null, version integer not null,
 at timestamptz not null default clock_timestamp()
);
create table public.kidquill_question_reports (
 id uuid primary key,
 reporter_id uuid references auth.users on delete cascade,
 question_id text not null, question_version integer not null,
 category text not null check(category in ('answer','explanation','code','ambiguity','typo','other')),
 detail text not null check(length(detail)<=800),
 created_at timestamptz not null default clock_timestamp(), resolved_at timestamptz
);
create index question_reports_reporter_recent on public.kidquill_question_reports(reporter_id,created_at desc);
alter table public.kidquill_studio_versions enable row level security;
alter table public.kidquill_studio_audit enable row level security;
alter table public.kidquill_question_reports enable row level security;
revoke all on public.kidquill_studio_versions,public.kidquill_studio_audit,public.kidquill_question_reports from public,anon,authenticated,service_role;
grant select on public.kidquill_studio_versions,public.kidquill_studio_audit to authenticated;
grant select(id,question_id,question_version,category,detail,created_at,resolved_at) on public.kidquill_question_reports to authenticated;
create policy studio_admin_versions on public.kidquill_studio_versions for select to authenticated using((select public.kidquill_is_admin()));
create policy studio_admin_audit on public.kidquill_studio_audit for select to authenticated using((select public.kidquill_is_admin()));
create policy studio_admin_reports on public.kidquill_question_reports for select to authenticated using((select public.kidquill_is_admin()));

create function public.kidquill_studio_change(owner_id uuid, action text, item_kind text, item_id text, item_version integer,
 expected_sequence integer, document jsonb, note text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare current_row public.kidquill_studio_versions%rowtype; next_version integer; next_state text; uid uuid:=auth.uid();
begin
 if uid is null or uid is distinct from owner_id or not public.kidquill_is_admin() then raise exception 'Studio permission required' using errcode='42501'; end if;
 if coalesce(item_id,'') !~ '^[a-z0-9-]{1,128}$' or coalesce(item_kind,'') not in ('language','topic','lesson','question','set','settings')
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
  if jsonb_typeof(document) is distinct from 'object' or pg_column_size(document)>120000 or
     document->>'id' is distinct from item_id or document->>'kind' is distinct from item_kind or
     nullif(btrim(document->>'title'),'') is null or length(document->>'title')>240 or
     jsonb_typeof(document->'data') is distinct from 'object' then raise exception 'Invalid content envelope' using errcode='22023'; end if;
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
  update public.kidquill_studio_versions set state='archived',sequence=sequence+1 where kind=item_kind and content_id=item_id and state='published';
  update public.kidquill_studio_versions set state='published',sequence=sequence+1
    where kind=item_kind and content_id=item_id and version=item_version returning * into current_row;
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
end $$;

create function public.kidquill_report_question(report_id uuid, item_id text, item_version integer, reason text, message text)
returns boolean language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid();
begin
 if uid is null then raise exception 'Sign in to report' using errcode='42501'; end if;
 if report_id is null or not exists(select 1 from kidquill_private.question_versions where id=item_id and version=item_version)
 or coalesce(reason,'') not in ('answer','explanation','code','ambiguity','typo','other') or message is null or length(message)>800 then
 raise exception 'Invalid question report' using errcode='22023'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,200));
 if exists(select 1 from public.kidquill_question_reports where id=report_id and reporter_id=uid) then return true; end if;
 if (select count(*) from public.kidquill_question_reports where reporter_id=uid and created_at>clock_timestamp()-interval '1 hour')>=5 then
 raise exception 'Report limit reached' using errcode='22023'; end if;
 insert into public.kidquill_question_reports(id,reporter_id,question_id,question_version,category,detail)
 values(report_id,uid,item_id,item_version,reason,btrim(message));
 return true;
end $$;

create function public.kidquill_resolve_report(owner_id uuid, report_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or auth.uid() is distinct from owner_id or not public.kidquill_is_admin() then raise exception 'Studio permission required' using errcode='42501'; end if;
 update public.kidquill_question_reports set resolved_at=clock_timestamp() where id=report_id and resolved_at is null;
 if found then insert into public.kidquill_studio_audit(actor_id,operation,kind,content_id,version) values(auth.uid(),'resolve','report',report_id::text,1); end if;
 return true;
end $$;
revoke all on function public.kidquill_studio_change(uuid,text,text,text,integer,integer,jsonb,text),
 public.kidquill_report_question(uuid,text,integer,text,text),public.kidquill_resolve_report(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.kidquill_studio_change(uuid,text,text,text,integer,integer,jsonb,text),
 public.kidquill_report_question(uuid,text,integer,text,text),public.kidquill_resolve_report(uuid,uuid) to authenticated;
commit;

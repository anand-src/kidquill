-- Candidate for local isolation tests only. Deploy separately from the current grader.
begin;

create table public.kidquill_evidence_v1 (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  event_id uuid not null,
  kind text not null,
  subject_id text not null check (subject_id ~ '^[a-z0-9-]{1,100}$'),
  observed_at bigint not null check (observed_at between 0 and 8640000000000000),
  objective_id text check (objective_id ~ '^[a-z0-9-]{1,100}$'),
  flag boolean,
  session_id text check (session_id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  attempt_at bigint check (attempt_at between 0 and observed_at),
  question_version integer check (question_version > 0),
  selection text check (selection ~ '^[a-z](,[a-z]){0,5}$'),
  postpone_until bigint check (postpone_until > attempt_at and postpone_until <= 8640000000000000 and postpone_until % 86400000 = 0),
  primary key (user_id, event_id),
  check (
    (kind = 'objective' and objective_id is not null and flag is not null and session_id is null
      and attempt_at is null and question_version is null and selection is null and postpone_until is null)
    or
    (kind = 'hint' and subject_id like 'c-%' and objective_id is null and flag is not null and session_id is not null
      and attempt_at is not null and question_version is not null and selection is not null and postpone_until is null)
    or
    (kind = 'postpone' and subject_id like 'c-%' and objective_id is null and flag is null and session_id is not null
      and attempt_at is not null and question_version is null and selection is null and postpone_until is not null)
  )
);

alter table public.kidquill_evidence_v1 enable row level security;
revoke all on public.kidquill_evidence_v1 from public, anon, authenticated, service_role;
grant select, insert on public.kidquill_evidence_v1 to authenticated;
create policy kidquill_evidence_read_own on public.kidquill_evidence_v1
  for select to authenticated using (user_id = (select auth.uid()));
create policy kidquill_evidence_insert_own on public.kidquill_evidence_v1
  for insert to authenticated with check (user_id = (select auth.uid()));

commit;

import { PGlite } from '@electric-sql/pglite'
import { readFile, readdir } from 'node:fs/promises'

export async function openIsolatedPostgres(upTo?: string) {
  const postgres = new PGlite()
  try {
    // Model the Supabase auth objects referenced by the migrations. No HTTP server or production access.
    await postgres.exec(`
      create role anon nologin;
      create role authenticated nologin;
      create role service_role nologin bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated;
      grant execute on function auth.uid() to anon, authenticated;
      -- Minimal Storage surface so avatar bucket and ownership policies are
      -- exercised by the real migrations in tests. No files are stored here.
      create schema storage;
      create table storage.buckets (
        id text primary key, name text not null unique, public boolean not null default false,
        file_size_limit bigint, allowed_mime_types text[]);
      create table storage.objects (
        id uuid primary key default gen_random_uuid(), bucket_id text not null references storage.buckets(id),
        name text not null, owner_id text, metadata jsonb, created_at timestamptz not null default clock_timestamp());
      alter table storage.objects enable row level security;
      create function storage.foldername(name text) returns text[] language sql immutable as
        $$ select (string_to_array(name, '/'))[1:greatest(array_length(string_to_array(name, '/'), 1) - 1, 0)] $$;
      grant usage on schema storage to anon, authenticated, service_role;
      grant select on storage.buckets to anon, authenticated;
      grant select, insert, update, delete on storage.objects to anon, authenticated, service_role;
    `)
    const folder = 'supabase/migrations'
    for (const migration of (await readdir(folder)).filter(file => file.endsWith('.sql')).sort()) {
      if (upTo && migration > upTo) continue
      await postgres.exec(await readFile(`${folder}/${migration}`, 'utf8'))
    }
    return postgres
  } catch (error) {
    await postgres.close()
    throw error
  }
}

/** Applies migrations newer than a cutoff to an already-open isolated database. */
export async function applyMigrationsAfter(postgres: Awaited<ReturnType<typeof openIsolatedPostgres>>, after: string) {
  const folder = 'supabase/migrations'
  for (const migration of (await readdir(folder)).filter(file => file.endsWith('.sql')).sort()) {
    if (migration <= after) continue
    await postgres.exec(await readFile(`${folder}/${migration}`, 'utf8'))
  }
}

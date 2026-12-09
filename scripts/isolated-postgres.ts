import { PGlite } from '@electric-sql/pglite'
import { readFile, readdir } from 'node:fs/promises'

export async function openIsolatedPostgres() {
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
    `)
    const folder = 'supabase/migrations'
    for (const migration of (await readdir(folder)).filter(file => file.endsWith('.sql')).sort()) {
      await postgres.exec(await readFile(`${folder}/${migration}`, 'utf8'))
    }
    return postgres
  } catch (error) {
    await postgres.close()
    throw error
  }
}

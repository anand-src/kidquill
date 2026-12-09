import { readFile } from 'node:fs/promises'
import { expect, it } from 'vitest'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'

it('isolates evidence, deduplicates replay, rejects invalid events and cascades account deletion', async () => {
  const database = await openIsolatedPostgres()
  const user = '00000000-0000-4000-8000-000000000010'
  const other = '00000000-0000-4000-8000-000000000011'
  const event = '00000000-0000-4000-8000-000000000012'
  try {
    await database.exec(await readFile('supabase/drafts/20261207000100_kidquill_evidence.sql', 'utf8'))
    await database.query('insert into auth.users values ($1), ($2)', [user, other])
    const as = (role: 'authenticated' | 'anon', owner: string, sql: string, args: unknown[] = []) => database.transaction(async tx => {
      await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [owner])
      await tx.exec(`set local role ${role}`)
      return tx.query(sql, args)
    })
    const insert = `insert into public.kidquill_evidence_v1 (event_id,kind,subject_id,observed_at,objective_id,flag)
      values ($1,'objective','program-structure',123,'entry',true) on conflict do nothing returning event_id`
    expect((await as('authenticated', user, insert, [event])).rows).toHaveLength(1)
    expect((await as('authenticated', user, insert, [event])).rows).toHaveLength(0)
    expect((await as('authenticated', user, insert.replace('true)', 'false)'), [event])).rows).toHaveLength(0)
    expect((await as('authenticated', user, 'select flag from public.kidquill_evidence_v1')).rows).toEqual([{ flag: true }])
    expect((await as('authenticated', other, 'select * from public.kidquill_evidence_v1')).rows).toHaveLength(0)
    await expect(as('anon', '', 'select * from public.kidquill_evidence_v1')).rejects.toThrow(/permission denied/)
    await expect(as('authenticated', other, `insert into public.kidquill_evidence_v1 (user_id,event_id,kind,subject_id,observed_at,objective_id,flag)
      values ($1,$2,'objective','program-structure',123,'entry',false)`, [user, event])).rejects.toThrow(/row-level security/)
    await expect(as('authenticated', user, insert.replace("'objective'", "'hint'"), [event])).rejects.toThrow(/check constraint/)
    await expect(as('authenticated', user, 'update public.kidquill_evidence_v1 set flag = false')).rejects.toThrow(/permission denied/)
    await database.query('delete from auth.users where id = $1', [user])
    expect((await database.query('select * from public.kidquill_evidence_v1')).rows).toHaveLength(0)
  } finally { await database.close() }
}, 30_000)

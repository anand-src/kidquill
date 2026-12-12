import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'

const owner = '00000000-0000-4000-8000-000000000081'
const learner = '00000000-0000-4000-8000-000000000082'
const other = '00000000-0000-4000-8000-000000000083'
let db: Awaited<ReturnType<typeof openIsolatedPostgres>>

beforeAll(async () => {
  db = await openIsolatedPostgres()
  await db.query('insert into auth.users values ($1),($2),($3)', [owner, learner, other])
  await db.query('insert into kidquill_private.admin_roles(user_id) values ($1)', [owner])
}, 30_000)
afterAll(async () => { await db?.close() })

function as<T = unknown>(user: string, sql: string, params: unknown[] = [], role = 'authenticated') {
  return db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user])
    await tx.exec(`set local role ${role}`)
    const result = await tx.query<{ result: T }>(`select ${sql} as result`, params)
    return result.rows[0]?.result
  })
}
function run(user: string, sql: string, params: unknown[] = [], role = 'authenticated') {
  return db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user])
    await tx.exec(`set local role ${role}`)
    return tx.query(sql, params)
  })
}

describe('profile identity, avatars and leaderboard enrolment', () => {
  it('keeps avatars owner-scoped in Storage and records only an owner path', async () => {
    await as(learner, "public.kidquill_save_profile('avatar_owner','Avatar Owner','quill',false,true,false,false)")
    await as(other, "public.kidquill_save_profile('other_owner','Other Owner','quill',false,false,false,false)")
    const folder = (await db.query<{ folder: string }>('select avatar_folder folder from public.kidquill_profiles where user_id=$1', [learner])).rows[0].folder
    const otherFolder = (await db.query<{ folder: string }>('select avatar_folder folder from public.kidquill_profiles where user_id=$1', [other])).rows[0].folder
    expect(folder).toMatch(/^[a-z0-9]{16,64}$/)
    expect(folder).not.toBe(learner)
    await run(learner, "insert into storage.objects(bucket_id,name) values('avatars',$1)", [`${folder}/avatar.jpg`])
    // Avatars are publicly readable, but anonymous writes are not.
    expect((await run('', "select count(*)::int as n from storage.objects where bucket_id='avatars'", [], 'anon')).rows[0])
      .toEqual({ n: 1 })
    expect((await run('', "delete from storage.objects where bucket_id='avatars'", [], 'anon')).rowCount).toBe(0)
    await expect(run(learner, "insert into storage.objects(bucket_id,name) values('avatars',$1)", [`${otherFolder}/avatar.jpg`]))
      .rejects.toThrow(/row-level security|violates/)
    await run(other, "insert into storage.objects(bucket_id,name) values('avatars',$1)", [`${otherFolder}/avatar.jpg`])
    await expect(run('', "insert into storage.objects(bucket_id,name) values('avatars',$1)", [`${folder}/anon.jpg`], 'anon'))
      .rejects.toThrow(/row-level security|violates/)
    const foreign = await run(learner, 'update storage.objects set name=$1 where name=$2', [`${otherFolder}/stolen.jpg`, `${otherFolder}/avatar.jpg`])
    expect(foreign.rowCount).toBe(0)
    const foreignDelete = await run(learner, 'delete from storage.objects where name=$1', [`${otherFolder}/avatar.jpg`])
    expect(foreignDelete.rowCount).toBe(0)

    const photo = await as<{ status: string; profile: Record<string, unknown> }>(learner,
      'public.kidquill_set_avatar($1)', [`${folder}/avatar.jpg`])
    expect(photo).toMatchObject({ status: 'saved', profile: { avatarPath: `${folder}/avatar.jpg` } })
    expect(photo.profile.avatarUpdatedAt).toEqual(expect.any(String))
    await expect(as(learner, 'public.kidquill_set_avatar($1)', [`${otherFolder}/avatar.jpg`])).rejects.toThrow('Invalid avatar path')
    expect(await as(learner, 'public.kidquill_set_avatar(null)'))
      .toMatchObject({ status: 'saved', profile: { avatarPath: null } })
  })

  it('enrolls completed profiles automatically and publishes only approved identity', async () => {
    const saved = await as<{ profile: Record<string, unknown> }>(learner,
      "public.kidquill_save_profile('avatar_owner','Avatar Owner','quill',false,true,true,true)")
    expect(saved.profile).toMatchObject({ leaderboardEnabled: true, hideDisplayName: false, hideStats: false })
    await db.query(`insert into public.kidquill_xp_events(user_id,event_type,source_id,question_id,language,points,idempotency_key,competition_date)
      values($1,'question','profile-fixture','c-fundamentals-entry','c',10,'profile-fixture-1',current_date)`, [learner])
    const publicProfile = await as<Record<string, unknown>>('', 'public.kidquill_public_profile($1)', ['avatar_owner'], 'anon')
    expect(publicProfile).toMatchObject({ username: 'avatar_owner', displayName: 'Avatar Owner' })
    expect(JSON.stringify(publicProfile)).not.toContain('@')
    const board = await as<{ entries: Record<string, unknown>[] }>('', "public.kidquill_leaderboard('all','overall',25,0)", [], 'anon')
    expect(board.entries.find(entry => entry.username === 'avatar_owner'))
      .toMatchObject({ displayName: 'Avatar Owner' })
  })
})

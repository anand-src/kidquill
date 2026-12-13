import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { applyMigrationsAfter, openIsolatedPostgres } from '../../scripts/isolated-postgres'

const cutoff = '20261212000300_kidquill_studio_publication_eligibility.sql'
const hidden = '00000000-0000-4000-8000-000000000101'
const privateBoard = '00000000-0000-4000-8000-000000000102'
const fresh = '00000000-0000-4000-8000-000000000103'
let db: Awaited<ReturnType<typeof openIsolatedPostgres>>

beforeAll(async () => {
  // Build the production schema before this release, create representative
  // accounts, then apply the pending migrations exactly as production would.
  db = await openIsolatedPostgres(cutoff)
  await db.query('insert into auth.users values ($1),($2),($3)', [hidden, privateBoard, fresh])
  await db.query(`insert into public.kidquill_profiles(user_id,username,display_name,leaderboard_enabled,
    public_profile_enabled,hide_display_name,hide_stats) values
    ($1,'hidden_learner','Hidden Learner',true,true,true,true),
    ($2,'private_board','Private Board',false,true,false,true)`, [hidden, privateBoard])
  await db.query(`insert into public.kidquill_xp_events(user_id,event_type,source_id,question_id,language,points,
    idempotency_key,competition_date) values
    ($1,'question','privacy-fixture-1','c-fundamentals-entry','c',10,'privacy-fixture-1',current_date),
    ($2,'question','privacy-fixture-2','c-fundamentals-entry','c',10,'privacy-fixture-2',current_date)`, [hidden, privateBoard])
  await applyMigrationsAfter(db, cutoff)
}, 60_000)
afterAll(async () => { await db?.close() })

function as<T = unknown>(user: string, sql: string, params: unknown[] = [], role = 'authenticated') {
  return db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user])
    await tx.exec(`set local role ${role}`)
    const result = await tx.query<{ result: T }>(`select ${sql} as result`, params)
    return result.rows[0]?.result
  })
}

describe('existing visibility is preserved until explicit acknowledgement', () => {
  it('does not rewrite hide flags or leaderboard choices during the migration', async () => {
    const rows = (await db.query<{
      username: string; leaderboard_enabled: boolean; hide_display_name: boolean; hide_stats: boolean
      visibility_acknowledged_at: string | null
    }>(`select username,leaderboard_enabled,hide_display_name,hide_stats,visibility_acknowledged_at
      from public.kidquill_profiles order by username`)).rows
    expect(rows).toEqual([
      expect.objectContaining({ username: 'hidden_learner', leaderboard_enabled: true, hide_display_name: true, hide_stats: true, visibility_acknowledged_at: null }),
      expect.objectContaining({ username: 'private_board', leaderboard_enabled: false, hide_display_name: false, hide_stats: true, visibility_acknowledged_at: null }),
    ])
  })

  it('keeps hidden fields hidden and unranked accounts out of the public leaderboard', async () => {
    const hiddenProfile = await as<Record<string, unknown>>('', 'public.kidquill_public_profile($1)', ['hidden_learner'], 'anon')
    expect(hiddenProfile).toMatchObject({ username: 'hidden_learner', displayName: null, streak: null, stats: null })
    const privateProfile = await as<Record<string, unknown>>('', 'public.kidquill_public_profile($1)', ['private_board'], 'anon')
    expect(privateProfile).toMatchObject({ username: 'private_board', displayName: 'Private Board', streak: null, stats: null })
    const board = await as<{ entries: Record<string, unknown>[] }>('', "public.kidquill_leaderboard('all','overall',25,0)", [], 'anon')
    expect(board.entries.map(entry => entry.username)).toContain('hidden_learner')
    expect(board.entries.map(entry => entry.username)).not.toContain('private_board')
    expect(board.entries.find(entry => entry.username === 'hidden_learner')).toMatchObject({ displayName: null })
  })

  it('does not acknowledge on a normal profile save', async () => {
    await as(hidden, "public.kidquill_save_profile('hidden_learner','Hidden Learner','quill',true,true,false,false)")
    const row = (await db.query<{ leaderboard_enabled: boolean; hide_display_name: boolean; hide_stats: boolean;
      visibility_acknowledged_at: string | null }>(`select leaderboard_enabled,hide_display_name,hide_stats,visibility_acknowledged_at
      from public.kidquill_profiles where user_id=$1`, [hidden])).rows[0]
    expect(row).toEqual({ leaderboard_enabled: true, hide_display_name: true, hide_stats: true, visibility_acknowledged_at: null })
  })

  it('publishes the confirmed identity only after acknowledgement', async () => {
    const acknowledged = await as<{ profile: Record<string, unknown> }>(hidden, 'public.kidquill_acknowledge_visibility()')
    expect(acknowledged.profile).toMatchObject({ leaderboardEnabled: true, hideDisplayName: false, hideStats: false,
      visibilityAcknowledgedAt: expect.any(String) })
    const profile = await as<Record<string, unknown>>('', 'public.kidquill_public_profile($1)', ['hidden_learner'], 'anon')
    expect(profile).toMatchObject({ displayName: 'Hidden Learner' })
    expect(profile.streak).not.toBeNull()
    expect(profile.stats).not.toBeNull()
  })

  it('gives a brand-new profile the disclosed public defaults', async () => {
    const saved = await as<{ profile: Record<string, unknown> }>(fresh,
      "public.kidquill_save_profile('fresh_learner','Fresh Learner','quill',false,false,true,true)")
    expect(saved.profile).toMatchObject({ leaderboardEnabled: true, hideDisplayName: false, hideStats: false,
      visibilityAcknowledgedAt: expect.any(String) })
  })

  it('keeps the profile helper private while exposing only the acknowledgement RPC', async () => {
    expect((await db.query(`select
      has_function_privilege('authenticated','kidquill_private.kq_profile_json(uuid)','EXECUTE') as helper,
      has_function_privilege('authenticated','public.kidquill_acknowledge_visibility()','EXECUTE') as acknowledge`)).rows[0])
      .toEqual({ helper: false, acknowledge: true })
  })
})

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'
import { levelForXp } from '../../src/features/gamification/engine/levels'

type Db = Awaited<ReturnType<typeof openIsolatedPostgres>>
const learnerA = '00000000-0000-4000-8000-000000000101'
const learnerB = '00000000-0000-4000-8000-000000000102'
const learnerC = '00000000-0000-4000-8000-000000000103'
const admin = '00000000-0000-4000-8000-000000000104'
const learnerD = '00000000-0000-4000-8000-000000000105'
const learnerE = '00000000-0000-4000-8000-000000000106'
let database: Db

beforeAll(async () => {
  database = await openIsolatedPostgres()
  await database.query('insert into auth.users values ($1),($2),($3),($4),($5),($6)', [learnerA, learnerB, learnerC, admin, learnerD, learnerE])
  await database.query('insert into kidquill_private.admin_roles(user_id) values ($1)', [admin])
}, 60_000)
afterAll(async () => { await database?.close() })

function as<T = Record<string, unknown>>(user: string, sql: string, params: unknown[] = [], role: 'authenticated' | 'anon' = 'authenticated') {
  return database.transaction(async tx => {
    if (user) await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user])
    await tx.exec(`set local role ${role}`)
    return tx.query<T>(sql, params)
  })
}
const today = async () => (await database.query<{ d: string }>("select (now() at time zone 'Asia/Kolkata')::date::text as d")).rows[0].d

async function seedEvent(user: string, language: 'c' | 'python' | null, points: number, key: string,
  at = new Date().toISOString(), type = 'question') {
  await database.query(`insert into public.kidquill_xp_events(user_id, event_type, source_id, question_id, language, points,
    idempotency_key, competition_date, awarded_at) values ($1,$2,$3,$4,$5,$6,$7,current_date,$8)`, [
    user, type, key, type === 'question' ? key : null, language, points, `${user}:${key}`, at,
  ])
}
async function seedGoalDays(user: string, days: number[]) {
  for (const day of days) {
    await database.query(`insert into public.kidquill_daily_activity(user_id, activity_date, verified_distinct_attempts,
      verified_correct_attempts, goal_completed_at) values ($1, (now() at time zone 'Asia/Kolkata')::date - $2::integer, 5, 1, clock_timestamp())
      on conflict (user_id, activity_date) do update set goal_completed_at = excluded.goal_completed_at`, [user, day])
  }
}
const xpFor = (difficulty: string) => ({ beginner: 10, intermediate: 15, advanced: 20 }[difficulty] ?? -1)

describe('username and profile authority', () => {
  it('normalizes, validates, reserves and enforces case-insensitive uniqueness', async () => {
    expect((await as(learnerA, "select public.kidquill_check_username('Anand_Codes') as s")).rows[0]).toEqual({ s: 'available' })
    for (const [name, expected] of [['ab', 'invalid'], ['admin', 'reserved'], ['a@b.com', 'invalid'], ['has space', 'invalid'], ['_leading', 'invalid']]) {
      expect((await as(learnerA, 'select public.kidquill_check_username($1) as s', [name])).rows[0], name).toEqual({ s: expected })
    }
    const saved = (await as<{ r: { status: string; profile: { username: string; cooldownSeconds: number } } }>(learnerA,
      "select public.kidquill_save_profile('anand_codes','Anand Sharma','spark',true,true,false,false) as r")).rows[0].r
    expect(saved.status).toBe('saved')
    expect(saved.profile.username).toBe('anand_codes')
    expect(saved.profile.cooldownSeconds).toBeGreaterThan(0)
    expect((await as(learnerB, "select public.kidquill_check_username('ANAND_CODES') as s")).rows[0]).toEqual({ s: 'taken' })
    expect((await as(learnerB, "select public.kidquill_save_profile('Anand_Codes') as r")).rows[0].r).toMatchObject({ status: 'taken' })
    expect((await as(learnerB, "select public.kidquill_save_profile('admin') as r")).rows[0].r).toMatchObject({ status: 'reserved' })
    await expect(database.query("insert into public.kidquill_profiles(user_id,username) values ($1,'admin')", [learnerC]))
      .rejects.toThrow(/Reserved username/)
  })

  it('applies the 30-day cooldown using server time', async () => {
    const blocked = (await as<{ r: { status: string; retryAfterSeconds: number } }>(learnerA,
      "select public.kidquill_save_profile('anand_renamed') as r")).rows[0].r
    expect(blocked.status).toBe('cooldown')
    expect(blocked.retryAfterSeconds).toBeGreaterThan(86_000)
    await database.query("update public.kidquill_profiles set username_changed_at = clock_timestamp() - interval '31 days' where user_id=$1", [learnerA])
    expect((await as(learnerA, "select public.kidquill_save_profile('anand_renamed','Anand Sharma','spark',true,true,false,false) as r")).rows[0].r)
      .toMatchObject({ status: 'saved' })
  })

  it('hides private columns and rejects direct writes and cross-account reads', async () => {
    expect((await as(learnerB, 'select * from public.kidquill_profiles')).rows).toEqual([])
    await expect(as(learnerB, "update public.kidquill_profiles set username='stolen' where user_id=$1", [learnerA])).rejects.toThrow(/permission denied/)
    await expect(as(learnerB, "insert into public.kidquill_xp_events(user_id,event_type,source_id,points,idempotency_key,competition_date) values ($1,'daily_goal','x',20,'x',current_date)", [learnerB]))
      .rejects.toThrow(/permission denied/)
    const anonProfile = (await as<{ p: unknown }>('', 'select public.kidquill_public_profile($1) as p', ['anand_renamed'], 'anon')).rows[0].p
    expect(anonProfile).toMatchObject({ username: 'anand_renamed', level: 1, xp: 0 })
    const text = JSON.stringify(anonProfile)
    expect(text).not.toContain(learnerA)
    expect(text).not.toContain('@')
    expect((await as('', 'select public.kidquill_public_profile($1) as p', ['nobody_here'], 'anon')).rows[0].p).toBeNull()
  })

  it('rate-limits availability checks without leaking accounts', async () => {
    await database.query(`insert into kidquill_private.username_check_rate(user_id, window_start, checks)
      values ($1, date_trunc('minute', clock_timestamp()), 30)
      on conflict (user_id) do update set checks=30, window_start=excluded.window_start`, [learnerB])
    await expect(as(learnerB, "select public.kidquill_check_username('fresh_name')")).rejects.toThrow(/Too many username checks/)
    await expect(as('', "select public.kidquill_check_username('fresh_name')", [], 'anon')).rejects.toThrow(/permission denied/)
  })

  it('serializes simultaneous registration of the same username', async () => {
    const results = await Promise.allSettled([
      as<{ r: { status: string } }>(learnerB, "select public.kidquill_save_profile('race_name') as r"),
      as<{ r: { status: string } }>(learnerC, "select public.kidquill_save_profile('race_name') as r"),
    ])
    const statuses = results.map(result => result.status === 'fulfilled' ? result.value.rows[0].r.status : 'rejected').sort()
    expect(statuses.filter(status => status === 'saved')).toHaveLength(1)
    expect(statuses.filter(status => status === 'taken')).toHaveLength(1)
  })

  it('keeps leaderboard identity public and ignores retired privacy toggles', async () => {
    const saved = (await as<{ r: { status: string } }>(learnerA,
      "select public.kidquill_save_profile('anand_renamed','Anand Sharma','spark',false,true,true,true) as r")).rows[0].r
    expect(saved.status).toBe('saved')
    const visible = (await as<{ p: Record<string, unknown> }>('', 'select public.kidquill_public_profile($1) as p', ['anand_renamed'], 'anon')).rows[0].p
    expect(visible).toMatchObject({ displayName: 'Anand Sharma', username: 'anand_renamed' })
    expect(visible.streak).not.toBeNull()
    expect(visible.stats).not.toBeNull()
    const own = (await as<{ r: { profile: Record<string, unknown> } }>(learnerA,
      'select public.kidquill_my_profile() as r')).rows[0].r
    expect(own.profile).toMatchObject({ leaderboardEnabled: true, hideDisplayName: false, hideStats: false })
  })
})

describe('verified XP, daily goals and streaks', () => {
  it('awards difficulty-based XP once per question and never for incorrect or repeated answers', async () => {
    const set = (await database.query<{ topic: string; question_ids: string[] }>(
      "select topic, question_ids from kidquill_private.lesson_sets where language='c' order by cardinality(question_ids) desc limit 1")).rows[0]
    const ids = set.question_ids
    const details = (await database.query<{ id: string; correct_ids: string[]; option_ids: string[]; difficulty: string }>(
      `select v.id, v.correct_ids, v.option_ids, d.difficulty from kidquill_private.question_versions v
       join kidquill_private.question_difficulty d on d.question_id = v.id where v.id = any($1) and v.version = 1`, [ids])).rows
    const byId = new Map(details.map(item => [item.id, item]))
    const expected = ids.slice(1).reduce((sum, id) => sum + xpFor(byId.get(id)!.difficulty), 0)
    const grant = (await as<{ r: { sessionId: string } }>(learnerC,
      "select public.kidquill_start_learning_session('c',$1::text,'lesson',null::text,$2::text[],null::integer[]) as r", [set.topic, ids])).rows[0].r
    const base = {
      id: grant.sessionId, language: 'c', topic: set.topic, kind: 'lesson', status: 'active', questionIds: ids,
      startedAt: 1000, updatedAt: 100_000, index: ids.length - 1,
    }
    const attempts = ids.map((id, index) => {
      const item = byId.get(id)!
      const selected = index === 0 ? [item.option_ids.find(option => !item.correct_ids.includes(option))!] : item.correct_ids
      return { questionId: id, selected, at: 2000 + index, day: '2026-12-11' }
    })
    const write = (payload: { id: string } & Record<string, unknown>) => as<{ r: { content: unknown } }>(learnerC,
      'select public.kidquill_write_evidence($1,$2,$3,$4) as r', [learnerC, 'session', payload.id, JSON.stringify(payload)])
    await write({ ...base, attempts })
    const events = await database.query<{ points: number; question_id: string }>(
      "select points, question_id from public.kidquill_xp_events where user_id=$1 and event_type='question' order by question_id", [learnerC])
    expect(events.rows).toHaveLength(ids.length - 1)
    expect(events.rows.reduce((sum, row) => sum + row.points, 0)).toBe(expected)
    expect(events.rows.every(row => row.points === xpFor(byId.get(row.question_id)!.difficulty))).toBe(true)
    await write({ ...base, attempts })
    expect((await database.query("select count(*)::int as n from public.kidquill_xp_events where user_id=$1 and event_type='question'", [learnerC])).rows[0])
      .toEqual({ n: ids.length - 1 })
    // A later first correct answer to the initially missed question still earns its reward.
    const first = byId.get(ids[0])!
    const reviewGrant = (await as<{ r: { sessionId: string } }>(learnerC,
      "select public.kidquill_start_learning_session('c',$1::text,'review',null::text,$2::text[],null::integer[]) as r", [set.topic, [ids[0]]])).rows[0].r
    await write({ ...base, id: reviewGrant.sessionId, index: 0, updatedAt: 300_000, attempts: [{ questionId: ids[0], selected: first.correct_ids, at: 200_000, day: '2026-12-11' }] })
    expect((await database.query<{ n: number }>("select count(*)::int as n from public.kidquill_xp_events where user_id=$1 and event_type='question'", [learnerC])).rows[0].n)
      .toBe(ids.length)
  })

  it('keeps fabricated sessions educational but never competitive', async () => {
    const set = (await database.query<{ topic: string; question_ids: string[] }>(
      "select topic, question_ids from kidquill_private.lesson_sets where language='c' order by cardinality(question_ids) desc limit 1")).rows[0]
    const ids = set.question_ids
    const details = (await database.query<{ id: string; correct_ids: string[] }>(
      'select id, correct_ids from kidquill_private.question_versions where id = any($1) and version = 1', [ids])).rows
    const byId = new Map(details.map(item => [item.id, item.correct_ids]))
    const attempts = ids.map((id, index) => ({ questionId: id, selected: byId.get(id), at: 2000 + index, day: '2026-12-11' }))
    const payload = {
      id: 'fabricated-no-grant', language: 'c', topic: set.topic, kind: 'lesson', status: 'active',
      questionIds: ids, startedAt: 1000, updatedAt: 100_000, index: ids.length - 1, attempts,
    }
    const written = await as<{ r: { content: { attempts: unknown[] } } }>(learnerE,
      'select public.kidquill_write_evidence($1,$2,$3,$4) as r', [learnerE, 'session', payload.id, JSON.stringify(payload)])
    expect(written.rows[0].r.content.attempts).toHaveLength(ids.length)
    expect((await database.query<{ n: number }>(
      'select count(*)::int as n from public.kidquill_xp_events where user_id=$1 and session_id=$2', [learnerE, payload.id])).rows[0].n).toBe(0)
    expect((await database.query<{ n: number }>(
      'select count(*)::int as n from public.kidquill_daily_activity where user_id=$1', [learnerE])).rows[0].n).toBe(0)
  })

  it('binds a grant to ordered questions and to one account', async () => {
    const set = (await database.query<{ topic: string; question_ids: string[] }>(
      "select topic, question_ids from kidquill_private.lesson_sets where language='c' order by cardinality(question_ids) desc limit 1")).rows[0]
    const ids = set.question_ids.slice(0, 2)
    const details = (await database.query<{ id: string; correct_ids: string[] }>(
      'select id, correct_ids from kidquill_private.question_versions where id = any($1) and version = 1', [ids])).rows
    const byId = new Map(details.map(item => [item.id, item.correct_ids]))
    const grant = (await as<{ r: { sessionId: string } }>(learnerE,
      "select public.kidquill_start_learning_session('c',$1::text,'review',null::text,$2::text[],null::integer[]) as r", [set.topic, ids])).rows[0].r
    const reversed = {
      id: grant.sessionId, language: 'c', topic: set.topic, kind: 'review', status: 'active',
      questionIds: [ids[1], ids[0]], startedAt: 1000, updatedAt: 10_000, index: 1,
      attempts: [ids[1], ids[0]].map((id, index) => ({ questionId: id, selected: byId.get(id), at: 2000 + index, day: '2026-12-11' })),
    }
    await as(learnerE, 'select public.kidquill_write_evidence($1,$2,$3,$4)', [learnerE, 'session', grant.sessionId, JSON.stringify(reversed)])
    expect((await database.query<{ n: number }>(
      'select count(*)::int as n from public.kidquill_xp_events where user_id=$1 and session_id=$2', [learnerE, grant.sessionId])).rows[0].n).toBe(0)
    // Another account cannot spend someone else's grant.
    const crossAccount = { ...reversed, questionIds: ids, attempts: [ids[0], ids[1]].map((id, index) => ({ questionId: id, selected: byId.get(id), at: 3000 + index, day: '2026-12-11' })) }
    await as(learnerA, 'select public.kidquill_write_evidence($1,$2,$3,$4)', [learnerA, 'session', grant.sessionId, JSON.stringify(crossAccount)])
    expect((await database.query<{ n: number }>(
      'select count(*)::int as n from public.kidquill_xp_events where user_id=$1 and session_id=$2', [learnerA, grant.sessionId])).rows[0].n).toBe(0)
    // A correctly ordered grant for the same account does earn.
    const ordered = (await as<{ r: { sessionId: string } }>(learnerE,
      "select public.kidquill_start_learning_session('c',$1::text,'review',null::text,$2::text[],null::integer[]) as r", [set.topic, ids])).rows[0].r
    await as(learnerE, 'select public.kidquill_write_evidence($1,$2,$3,$4)', [learnerE, 'session', ordered.sessionId, JSON.stringify({
      ...reversed, id: ordered.sessionId, questionIds: ids, attempts: ids.map((id, index) => ({ questionId: id, selected: byId.get(id), at: 4000 + index, day: '2026-12-11' })),
    })])
    expect((await database.query<{ n: number }>(
      'select count(*)::int as n from public.kidquill_xp_events where user_id=$1 and session_id=$2', [learnerE, ordered.sessionId])).rows[0].n).toBe(2)
  })

  it('completes the daily goal only with five distinct questions and one correct answer', async () => {
    const ids = (await database.query<{ id: string }>("select question_id as id from kidquill_private.question_difficulty where language='c' limit 6")).rows.map(row => row.id)
    const attempt = (id: string, correct: boolean) => ({ questionId: id, correct, version: 1 })
    const apply = (attempts: object[]) => database.query(
      "select kidquill_private.kq_apply_attempts($1::uuid,'daily-test'::text,'c'::text,$2::jsonb,'test'::text,true) as r", [learnerC, JSON.stringify(attempts)])
    await database.query('delete from public.kidquill_xp_events where user_id=$1', [learnerC])
    await database.query('delete from kidquill_private.daily_activity_questions where user_id=$1', [learnerC])
    await database.query('delete from public.kidquill_daily_activity where user_id=$1', [learnerC])
    await apply([ids[0], ids[1], ids[2], ids[3], ids[4]].map(id => attempt(id, false)))
    expect((await database.query<{ goal_completed_at: string | null }>('select goal_completed_at from public.kidquill_daily_activity where user_id=$1', [learnerC])).rows[0].goal_completed_at).toBeNull()
    await apply([attempt(ids[0], false), attempt(ids[0], false), attempt(ids[0], false), attempt(ids[0], false), attempt(ids[0], false)])
    expect((await database.query<{ verified_distinct_attempts: number }>('select verified_distinct_attempts from public.kidquill_daily_activity where user_id=$1', [learnerC])).rows[0].verified_distinct_attempts).toBe(5)
    await apply([attempt(ids[5], true)])
    expect((await database.query<{ n: number }>("select count(*)::int as n from public.kidquill_xp_events where user_id=$1 and event_type='daily_goal'", [learnerC])).rows[0].n).toBe(1)
    await apply([attempt(ids[4], true)])
    expect((await database.query<{ n: number }>("select count(*)::int as n from public.kidquill_xp_events where user_id=$1 and event_type='daily_goal'", [learnerC])).rows[0].n).toBe(1)
  })

  it('extends consecutive days, preserves the longest streak and resets after a missed day', async () => {
    await seedGoalDays(learnerB, [1, 2, 3, 4, 5, 6])
    const questions = (await database.query<{ id: string }>("select question_id as id from kidquill_private.question_difficulty where language='python' limit 5")).rows.map(row => row.id)
    const result = (await database.query<{ r: { streak: number; lines: { type: string; points: number }[] } }>(
      "select kidquill_private.kq_apply_attempts($1::uuid,'streak-test'::text,'python'::text,$2::jsonb,'test'::text,true) as r",
      [learnerB, JSON.stringify(questions.map((id, index) => ({ questionId: id, correct: index === 0, version: 1 })))])).rows[0].r
    expect(result.streak).toBe(7)
    expect(result.lines).toEqual(expect.arrayContaining([{ type: 'streak_7', points: 50 }]))
    expect((await database.query<{ current: number; longest: number }>(
      'select kidquill_private.kq_current_streak($1,$2) as current, kidquill_private.kq_longest_streak($1) as longest', [learnerB, await today()])).rows[0])
      .toEqual({ current: 7, longest: 7 })
    await seedGoalDays(learnerB, [10, 11, 12, 13, 14, 15, 16, 17, 18])
    expect((await database.query<{ longest: number }>('select kidquill_private.kq_longest_streak($1) as longest', [learnerB])).rows[0].longest).toBe(9)
  })

  it('uses IST day and Monday week boundaries', async () => {
    expect((await database.query<{ d: string }>("select kidquill_private.kq_ist_date('2026-12-11 18:29:59+00'::timestamptz)::text as d")).rows[0].d).toBe('2026-12-11')
    expect((await database.query<{ d: string }>("select kidquill_private.kq_ist_date('2026-12-11 18:30:00+00'::timestamptz)::text as d")).rows[0].d).toBe('2026-12-12')
    expect((await database.query<{ d: string }>("select kidquill_private.kq_week_start('2026-12-13'::date)::text as d")).rows[0].d).toBe('2026-12-07')
    expect((await database.query<{ d: string }>("select kidquill_private.kq_week_start('2026-12-14'::date)::text as d")).rows[0].d).toBe('2026-12-14')
  })

  it('unlocks the perfect assessment achievement from a complete verified assessment', async () => {
    const set = (await database.query<{ question_ids: string[] }>("select question_ids from kidquill_private.assessment_sets where language='python' limit 1")).rows[0]
    const keys = (await database.query<{ id: string; correct_ids: string[] }>(
      'select id, correct_ids from kidquill_private.question_versions where id = any($1) and version = 1', [set.question_ids])).rows
    const byId = new Map(keys.map(item => [item.id, item.correct_ids]))
    const attempts = set.question_ids.map((id, index) => ({ questionId: id, selected: byId.get(id), at: 1001 + index, day: '2026-12-11' }))
    const grant = (await as<{ r: { sessionId: string } }>(learnerD,
      "select public.kidquill_start_learning_session('python','adaptive','adaptive','mixed',$1::text[],$2::integer[]) as r",
      [set.question_ids, set.question_ids.map(() => 1)])).rows[0].r
    const payload = {
      id: grant.sessionId, language: 'python', topic: 'adaptive', kind: 'adaptive', mode: 'mixed',
      status: 'complete', questionIds: set.question_ids, questionVersions: set.question_ids.map(() => 1),
      index: set.question_ids.length - 1, startedAt: 1000, updatedAt: 5000, attempts,
    }
    await as(learnerD, 'select public.kidquill_write_evidence($1,$2,$3,$4)', [learnerD, 'session', grant.sessionId, JSON.stringify(payload)])
    expect((await database.query<{ n: number }>(
      "select count(*)::int as n from public.kidquill_user_achievements where user_id=$1 and achievement_id='perfect_assessment'", [learnerD])).rows[0].n).toBe(1)
  })

  it('matches the shared TypeScript level table exactly', async () => {
    const values = [0, 1, 99, 100, 249, 250, 499, 500, 999, 1000, 1499, 1500, 2199, 2200, 2999, 3000, 3999, 4000, 4999, 5000, 5999, 6000, 7000, 12_345]
    for (const xp of values) {
      const sql = (await database.query<{ level: number }>('select kidquill_private.kq_level($1) as level', [xp])).rows[0].level
      expect(sql, `level for ${xp}`).toBe(levelForXp(xp))
    }
  })

  it('covers every registered question with a trusted difficulty', async () => {
    expect((await database.query<{ n: number }>(`select count(*)::int as n from kidquill_private.question_keys k
      where not exists (select 1 from kidquill_private.question_difficulty d where d.question_id = k.id)`)).rows[0].n).toBe(0)
    expect((await database.query<{ n: number }>(`select count(*)::int as n from kidquill_private.question_difficulty d
      join kidquill_private.question_keys k on d.question_id = k.id where d.language <> k.language`)).rows[0].n).toBe(0)
  })
})

describe('leaderboards and achievements', () => {
  beforeAll(async () => {
    await database.query(`insert into public.kidquill_profiles(user_id,username,leaderboard_enabled,public_profile_enabled)
      values ($1,'learner_b',true,false),($2,'opted_out',false,false) on conflict (user_id) do update
      set username=excluded.username, leaderboard_enabled=excluded.leaderboard_enabled`, [learnerB, learnerC])
    await database.query('update public.kidquill_profiles set leaderboard_enabled=true, moderation_status=\'active\', public_profile_enabled=true where user_id=$1', [learnerA])
    await database.query('delete from public.kidquill_xp_events')
    await seedEvent(learnerA, 'c', 20, 'a-c')
    await seedEvent(learnerA, 'python', 10, 'a-py')
    await seedEvent(learnerA, null, 20, 'a-daily', new Date().toISOString(), 'daily_goal')
    await seedEvent(learnerB, 'c', 30, 'b-c')
    await seedEvent(learnerC, 'c', 100, 'c-hidden')
    await database.query('select kidquill_private.kq_evaluate_achievements($1)', [learnerA])
  })

  const board = (period: string, language: string) => as<{ r: { entries: { rank: number; xp: number; username: string }[]; total: number } }>(
    '', 'select public.kidquill_leaderboard($1,$2,25,0) as r', [period, language], 'anon').then(result => result.rows[0].r)

  it('filters by period and course, keeps global bonuses out of course boards and excludes opt-outs', async () => {
    expect(await board('weekly', 'overall')).toMatchObject({ total: 2 })
    expect((await board('weekly', 'overall')).entries.map(entry => [entry.username, entry.xp, entry.rank]))
      .toEqual([['anand_renamed', 50, 1], ['learner_b', 30, 2]])
    expect((await board('weekly', 'c')).entries.map(entry => [entry.username, entry.xp])).toEqual([['learner_b', 30], ['anand_renamed', 20]])
    expect((await board('weekly', 'python')).entries.map(entry => [entry.username, entry.xp])).toEqual([['anand_renamed', 10]])
    expect((await board('all', 'c')).entries.map(entry => entry.username)).not.toContain('opted_out')
    expect((await board('weekly', 'overall')).entries[0].username).not.toBe('opted_out')
  })

  it('shares ranks for tied XP, then excludes suspended and opted-out students', async () => {
    await seedEvent(learnerB, 'python', 20, 'b-py')
    expect((await board('weekly', 'overall')).entries.map(entry => [entry.username, entry.xp, entry.rank]))
      .toEqual([['anand_renamed', 50, 1], ['learner_b', 50, 1]])
    await database.query("update public.kidquill_profiles set moderation_status='suspended' where user_id=$1", [learnerB])
    expect((await board('weekly', 'overall')).entries.map(entry => entry.username)).not.toContain('learner_b')
    await database.query("update public.kidquill_profiles set moderation_status='active', leaderboard_enabled=false where user_id=$1", [learnerB])
    expect((await board('weekly', 'overall')).entries.map(entry => entry.username)).not.toContain('learner_b')
  })

  it('paginates and reports the signed-in student rank outside the page', async () => {
    await database.query('update public.kidquill_profiles set leaderboard_enabled=true where user_id=$1', [learnerB])
    const page = (await as<{ r: { entries: unknown[]; hasMore: boolean } }>('', "select public.kidquill_leaderboard('weekly','overall',1,0) as r", [], 'anon')).rows[0].r
    expect(page.entries).toHaveLength(1)
    expect(page.hasMore).toBe(true)
    expect((await as<{ r: { participating: boolean; rank: number | null; xp: number } }>(learnerA,
      "select public.kidquill_my_rank('weekly','overall') as r")).rows[0].r).toMatchObject({ participating: true, rank: 1, xp: 50 })
    expect((await as<{ r: { participating: boolean } }>(learnerC, "select public.kidquill_my_rank('weekly','overall') as r")).rows[0].r.participating).toBe(false)
  })

  it('unlocks achievements once, with real progress, and reads only own history', async () => {
    const achievements = (await as<{ a: { id: string; unlockedAt: string | null; progress: number }[] }>(learnerA,
      'select public.kidquill_achievements() as a')).rows[0].a
    const byId = new Map(achievements.map(item => [item.id, item]))
    expect(byId.get('first_quiz')?.unlockedAt).toBeTruthy()
    expect(byId.get('dual_learner')?.unlockedAt).toBeTruthy()
    expect(byId.get('correct_10')?.unlockedAt).toBeNull()
    expect(byId.get('correct_10')?.progress).toBe(2)
    expect((await as<{ a: unknown[] }>(learnerA, 'select public.kidquill_achievements() as a')).rows[0].a).toEqual(achievements)
    const history = (await as<{ h: { entries: { type: string }[]; total: number } }>(learnerA,
      'select public.kidquill_xp_history(20,0) as h')).rows[0].h
    expect(history.total).toBe(3)
    expect(history.entries.map(entry => entry.type).sort()).toEqual(['daily_goal', 'question', 'question'])
    expect((await as<{ h: { total: number } }>(learnerB, 'select public.kidquill_xp_history(20,0) as h')).rows[0].h.total).toBe(2)
  })

  it('finalizes an ended week once and only awards the champion after closure', async () => {
    // Reading the leaderboard above already finalized the most recent ended
    // week automatically. Use an older week outside the automatic lookback so
    // the explicit administrator path can be exercised deterministically.
    const lastMonday = (await database.query<{ d: string }>(
      'select (kidquill_private.kq_week_start(kidquill_private.kq_ist_date()) - 7)::text as d')).rows[0].d
    expect((await database.query<{ n: number }>(
      'select count(*)::int as n from kidquill_private.weekly_periods where week_start=$1', [lastMonday])).rows[0].n).toBe(1)
    const previousMonday = (await database.query<{ d: string }>(
      'select (kidquill_private.kq_week_start(kidquill_private.kq_ist_date()) - 70)::text as d')).rows[0].d
    await seedEvent(learnerA, 'c', 40, 'past-week', `${previousMonday}T12:00:00+05:30`)
    const first = (await as<{ r: { alreadyFinalized: boolean; ranking: { username: string; rank: number }[] } }>(admin,
      'select public.kidquill_finalize_weekly($1) as r', [previousMonday])).rows[0].r
    expect(first.alreadyFinalized).toBe(false)
    expect(first.ranking[0]).toMatchObject({ username: 'anand_renamed', rank: 1 })
    const replay = (await as<{ r: { alreadyFinalized: boolean } }>(admin,
      'select public.kidquill_finalize_weekly($1) as r', [previousMonday])).rows[0].r
    expect(replay.alreadyFinalized).toBe(true)
    expect((await database.query<{ n: number }>("select count(*)::int as n from public.kidquill_user_achievements where achievement_id='weekly_champion'")).rows[0].n).toBe(1)
    const thisMonday = (await database.query<{ d: string }>('select kidquill_private.kq_week_start(kidquill_private.kq_ist_date())::text as d')).rows[0].d
    await expect(as(admin, 'select public.kidquill_finalize_weekly($1)', [thisMonday])).rejects.toThrow(/has not ended/)
    await expect(as(learnerA, 'select public.kidquill_finalize_weekly($1)', [previousMonday])).rejects.toThrow(/Studio permission required/)
  })

  it('evaluates course achievements against a frozen inventory', async () => {
    const ids = (await database.query<{ id: string }>("select question_id as id from kidquill_private.question_difficulty where language='c' limit 2")).rows.map(row => row.id)
    await database.query(`insert into public.kidquill_achievements(id,title,description,icon_key,rule_type,requirement)
      values ('fixture_complete','Fixture','Fixture course completion.','terminal','course_complete',1)`)
    await database.query("insert into kidquill_private.course_inventories(id,version,question_ids) values ('fixture',1,$1)", [ids])
    for (const id of ids) await seedEvent(learnerD, 'c', 10, id)
    await database.query('select kidquill_private.kq_evaluate_achievements($1)', [learnerD])
    expect((await database.query<{ n: number }>(
      "select count(*)::int as n from public.kidquill_user_achievements where user_id=$1 and achievement_id='fixture_complete'", [learnerD])).rows[0].n).toBe(1)
    await database.query("delete from public.kidquill_user_achievements where achievement_id='fixture_complete'")
    await database.query("delete from public.kidquill_achievements where id='fixture_complete'")
    await database.query("delete from kidquill_private.course_inventories where id='fixture'")
    await database.query('delete from public.kidquill_xp_events where user_id=$1 and question_id = any($2)', [learnerD, ids])
  })

  it('keeps administrator moderation auditable and forbids students from using it', async () => {
    expect((await as('', 'select public.kidquill_public_profile($1) as p', ['anand_renamed'], 'anon')).rows[0].p).toBeTruthy()
    await expect(as(learnerA, "select public.kidquill_admin_moderate($1,'hide','Repeated abusive name')", [learnerA]))
      .rejects.toThrow(/Studio permission required/)
    await expect(as(learnerA, "select public.kidquill_admin_adjust_xp($1,100,'A justified correction for testing')", [learnerA]))
      .rejects.toThrow(/Studio permission required/)
    const moderated = (await as<{ r: { moderationStatus: string } }>(admin,
      "select public.kidquill_admin_moderate($1,'hide','Repeated abusive name') as r", [learnerA])).rows[0].r
    expect(moderated.moderationStatus).toBe('hidden')
    expect((await as('', 'select public.kidquill_public_profile($1) as p', ['anand_renamed'], 'anon')).rows[0].p).toBeNull()
    const adjusted = (await as<{ r: { previousXp: number; resultingXp: number } }>(admin,
      "select public.kidquill_admin_adjust_xp($1,25,'Correction after a verified mistake') as r", [learnerA])).rows[0].r
    expect(adjusted.resultingXp).toBe(adjusted.previousXp + 25)
    const audit = (await as<{ a: { action: string; reason: string }[] }>(admin, 'select public.kidquill_admin_audit(10) as a')).rows[0].a
    expect(audit.map(item => item.action)).toEqual(expect.arrayContaining(['moderate:hide', 'adjust_xp']))
    expect(audit.every(item => item.reason.length >= 12)).toBe(true)
  })
})

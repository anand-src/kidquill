import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'
import { coreQuestions } from '../../src/data/questions/c'

const studentA = '00000000-0000-4000-8000-000000000001'
const studentB = '00000000-0000-4000-8000-000000000002'
const admin = '00000000-0000-4000-8000-000000000003'
const fundamentals = coreQuestions.filter(q => q.topic === 'fundamentals')
const session = {
  id: 'existing-session', language: 'c', topic: 'fundamentals', kind: 'lesson', index: 0,
  questionIds: fundamentals.map(q => q.id), status: 'active', startedAt: 1, updatedAt: 2,
  attempts: [{ questionId: fundamentals[0].id, selected: ['a'], correct: true, day: '2026-12-05', at: 2 }],
}
let database: Awaited<ReturnType<typeof openIsolatedPostgres>>
beforeAll(async () => {
  database = await openIsolatedPostgres()
  await database.query('insert into auth.users values ($1), ($2), ($3)', [studentA, studentB, admin])
  await database.query('insert into kidquill_private.admin_roles(user_id) values ($1)', [admin])
}, 30_000)
afterAll(async () => { await database?.close() })

function as<T>(role: 'anon' | 'authenticated', user: string, sql: string, params: unknown[] = []) {
  return database.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub', $1, true)", [user])
    await tx.exec(`set local role ${role}`)
    return tx.query<T>(sql, params)
  })
}
function write(user: string, owner: string, kind: string, id: string, content: unknown, base = 0, preserve = false) {
  return as<{ reply: { record: { revision: number; content: unknown }; conflict: boolean } }>('authenticated',
    user, 'select public.kidquill_write_learning($1,$2,$3,$4,$5,$6) as reply',
    [owner, kind, id, JSON.stringify(content), base, preserve])
}

describe('cloud migration access control', () => {
  it('denies guest reads and restricted functions, and prevents students from assigning roles', async () => {
    await expect(as('anon', '', 'select * from public.kidquill_learning')).rejects.toThrow(/permission denied/)
    await expect(as('anon', '', "select public.kidquill_write_learning(null,'bookmark','a',null,0,false)")).rejects.toThrow(/permission denied/)
    await expect(as('authenticated', studentA, "select public.generate_quiz()")).rejects.toThrow(/does not exist/)
    await expect(as('authenticated', studentA, 'insert into kidquill_private.admin_roles(user_id) values ($1)', [studentA])).rejects.toThrow(/permission denied/)
    await expect(as('authenticated', studentA, 'select * from kidquill_private.question_keys')).rejects.toThrow(/permission denied/)
    expect((await as<{ admin: boolean }>('authenticated', studentA, 'select public.kidquill_is_admin() as admin')).rows[0].admin).toBe(false)
    expect((await as<{ admin: boolean }>('authenticated', admin, 'select public.kidquill_is_admin() as admin')).rows[0].admin).toBe(true)
  })

  it('regrades answers, refuses cross-account writes and filters other students even for admins', async () => {
    const { rows: [saved] } = await write(studentA, studentA, 'session', session.id, session)
    expect(saved.reply.record.content).toMatchObject({ attempts: [{ correct: false }] })
    await expect(write(studentB, studentA, 'session', session.id, session)).rejects.toThrow(/Account changed/)
    await expect(as('authenticated', studentA, 'update public.kidquill_learning set content = \'{}\'')).rejects.toThrow(/permission denied/)
    for (const identity of [studentB, admin]) {
      expect((await as('authenticated', identity, 'select * from public.kidquill_learning where user_id = $1', [studentA])).rows).toEqual([])
    }
    expect((await as('authenticated', studentA, 'select * from public.kidquill_learning')).rows).toHaveLength(1)
  })

  it('preserves revisions on replay and rejects divergent edits to immutable answers', async () => {
    const start = await write(studentA, studentA, 'session', session.id, session)
    const replay = await write(studentA, studentA, 'session', session.id, session)
    expect(replay.rows).toEqual(start.rows)
    const changed = { ...session, attempts: [{ ...session.attempts[0], selected: fundamentals[0].correctOptionIds }] }
    const conflict = await write(studentA, studentA, 'session', session.id, changed, start.rows[0].reply.record.revision)
    expect(conflict.rows[0].reply).toEqual({ ...start.rows[0].reply, conflict: true })
    await expect(write(studentA, studentA, 'session', session.id, { ...session, questionIds: [session.questionIds[0]] })).rejects.toThrow(/Invalid session progress/)
  })

  it('stores bookmark tombstones and preserves them against stale devices and guest imports', async () => {
    const questionId = fundamentals[0].id
    const bookmark = { questionId, savedAt: 100 }
    const saved = (await write(studentB, studentB, 'bookmark', questionId, bookmark)).rows[0].reply
    const deleted = (await write(studentB, studentB, 'bookmark', questionId, null, saved.record.revision)).rows[0].reply
    expect(deleted).toMatchObject({ record: { content: null }, conflict: false })
    expect(deleted.record.revision).toBeGreaterThan(saved.record.revision)
    const stale = (await write(studentB, studentB, 'bookmark', questionId, bookmark, saved.record.revision)).rows[0].reply
    const transferred = (await write(studentB, studentB, 'bookmark', questionId, bookmark, 0, true)).rows[0].reply
    expect(stale).toEqual({ ...deleted, conflict: true })
    expect(transferred).toEqual(stale)
  })
})

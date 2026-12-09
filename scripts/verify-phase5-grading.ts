import { createHash } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { isHostedPractice, languages } from '../src/data/curriculum'
import { practiceSets } from '../src/data/practice'
import type { Question } from '../src/data/schema'
import { sessionSchema, type Session } from '../src/features/quiz/engine'
import { openIsolatedPostgres } from './isolated-postgres'

const ref = 'xjnjusihusezvrkskvle'
const project = `https://${ref}.supabase.co`
const [language] = languages
const bank = await language.load()
const byId = new Map(bank.map(question => [question.id, question]))
const sets = language.topics.flatMap(topic => practiceSets(bank.filter(question => question.topic === topic.id))
  .map(set => ({ topic: topic.id, ids: set.ids })))
const md5 = (rows: string[]) => createHash('md5').update(rows.join('\n')).digest('hex')
const compare = (a: string, b: string) => a === b ? 0 : a < b ? -1 : 1
const orderedBank = [...bank].sort((a, b) => compare(a.id, b.id))
const inventory = {
  questions: bank.length, sets: sets.length,
  keysMd5: md5(orderedBank.map(q => [q.id, q.language, q.topic, q.type === 'multiple', q.options.map(o => o.id).join(','), q.correctOptionIds.join(',')].join('|'))),
  setsMd5: md5(sets.map(set => [set.topic, set.ids.join(',')]).sort((a, b) => compare(a[0], b[0]) || compare(a[1], b[1]))
    .map(([topic, ids]) => `c|${topic}|${ids}`)),
}

const versionedGroups = Array.from({ length: Math.ceil(bank.length / 20) }, (_, n) => ({
  topic: 'adaptive', ids: bank.slice(n * 20, n * 20 + 20).map(q => q.id),
}))
let checked = 0
let attempts = 0
function answer(question: Question, correct: boolean) {
  return correct ? question.correctOptionIds : [question.options.find(option => !question.correctOptionIds.includes(option.id))!.id]
}

async function verify(owner: string, invoke: (rpc: string, args: Record<string, unknown>) => Promise<unknown>) {
  for (const { topic, ids } of [...sets, ...versionedGroups]) {
    for (const correct of [true, false]) {
      const id = `p5-accept-${checked}`
      const common: Session = {
        id, language: 'c', topic, kind: 'lesson', status: 'complete', questionIds: ids,
        index: ids.length - 1, startedAt: 1, updatedAt: 2,
        attempts: ids.map(questionId => ({
          questionId, selected: answer(byId.get(questionId)!, correct), correct: !correct, at: 2, day: '2026-12-08',
        })),
      }
      const proposed: Session = topic === 'adaptive' ? {
        ...common, kind: 'adaptive', mode: 'diagnostic', questionVersions: ids.map(id => byId.get(id)!.version),
      } : common
      const legacy = isHostedPractice(proposed)
      const raw = await invoke(legacy ? 'kidquill_write_learning' : 'kidquill_write_evidence', {
        owner_id: owner, record_kind: 'session', stable_id: id, proposed,
        ...(legacy ? { base_revision: 0, keep_existing: false } : {}),
      }) as { user_id?: string; content?: unknown; record?: { user_id: string; content: unknown }; conflict?: boolean }
      const row = legacy ? raw.record : raw
      const graded = sessionSchema.safeParse(row?.content)
      if (row?.user_id !== owner || raw.conflict || !graded.success || graded.data.id !== id ||
          graded.data.questionIds.join(',') !== ids.join(',') ||
          graded.data.questionVersions?.join(',') !== proposed.questionVersions?.join(',') ||
          graded.data.status !== 'complete' || graded.data.attempts.length !== ids.length ||
          graded.data.attempts.some((attempt, index) => attempt.correct !== correct ||
            attempt.selected.join(',') !== proposed.attempts[index].selected.join(','))) {
        throw new Error('Grading result mismatch')
      }
      checked++
      attempts += graded.data.attempts.length
    }
  }
}

async function hosted() {
  const { PHASE5_HOSTED_GRADING_APPROVED, PHASE5_DISPOSABLE_UUID, PHASE5_DISPOSABLE_EMAIL,
    PHASE5_DISPOSABLE_PASSWORD, VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY } = process.env
  if (PHASE5_HOSTED_GRADING_APPROVED !== ref || VITE_SUPABASE_URL !== project ||
      !/^sb_publishable_[\w-]+$/.test(VITE_SUPABASE_PUBLISHABLE_KEY ?? '') ||
      !PHASE5_DISPOSABLE_UUID || !PHASE5_DISPOSABLE_EMAIL || !PHASE5_DISPOSABLE_PASSWORD) throw new Error('Approval or fixture missing')
  const client = createClient(project, VITE_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data, error } = await client.auth.signInWithPassword({
    email: PHASE5_DISPOSABLE_EMAIL, password: PHASE5_DISPOSABLE_PASSWORD,
  })
  try {
    if (error || data.user?.id !== PHASE5_DISPOSABLE_UUID || !data.user.email_confirmed_at) throw new Error('Approved identity mismatch')
    const role = await client.rpc('kidquill_is_admin')
    if (role.error || role.data !== false) throw new Error('Grading requires a non-admin fixture')
    for (const table of ['kidquill_learning', 'kidquill_evidence']) {
      const rows = await client.from(table).select('record_id', { count: 'exact', head: true })
      if (rows.error || rows.count !== 0) throw new Error('Grading requires a fresh isolated fixture')
    }
    await verify(data.user.id, async (rpc, args) => {
      const result = await client.rpc(rpc, args)
      if (result.error) throw new Error('Hosted grading RPC rejected the request')
      return result.data
    })
  } finally {
    if (data.user?.id === PHASE5_DISPOSABLE_UUID) await client.auth.signOut({ scope: 'local' })
  }
}

async function local() {
  const postgres = await openIsolatedPostgres()
  const owner = '00000000-0000-4000-8000-000000000065'
  try {
    await postgres.query('insert into auth.users(id) values ($1)', [owner])
    await postgres.transaction(async tx => {
      await tx.query(`select set_config('request.jwt.claim.sub',$1,true)`, [owner])
      await tx.exec('set local role authenticated')
      await verify(owner, async (rpc, args) => {
        const sql = rpc === 'kidquill_write_learning'
          ? 'select public.kidquill_write_learning($1,$2,$3,$4::jsonb,$5,$6) as result'
          : 'select public.kidquill_write_evidence($1,$2,$3,$4::jsonb) as result'
        const { rows } = await tx.query<{ result: unknown }>(sql, Object.values(args))
        return rows[0].result
      })
    })
    const { rows } = await postgres.query(`
      select proname as name, md5(pg_get_functiondef(p.oid)) as md5
      from pg_proc p join pg_namespace n on n.oid=p.pronamespace
      where n.nspname='public' and p.prosecdef and p.proname like 'kidquill_%' order by proname`)
    return rows
  } finally { await postgres.close() }
}

const live = process.argv.includes('--hosted')
try {
  const definerDefinitions = await (live ? hosted() : local())
  console.log(JSON.stringify({ target: live ? ref : 'isolated-postgres', ...inventory, checked, attempts, definerDefinitions }))
} catch {
  // SDK/database errors can contain content or identifiers; report only aggregate progress.
  console.error(JSON.stringify({ target: live ? ref : 'isolated-postgres', status: 'failed', checked, attempts }))
  process.exitCode = 1
}

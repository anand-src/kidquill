import { afterAll, beforeAll, expect, it } from 'vitest'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'
import { questions } from '../../src/data/questions/c'

const owner = '00000000-0000-4000-8000-000000000071'
const learner = '00000000-0000-4000-8000-000000000072'
const other = '00000000-0000-4000-8000-000000000073'
const run = '00000000-0000-4000-8000-000000000074'
const question = questions.find(item => item.id === 'c-fundamentals-entry')!
const quiz = {
  id: 'fixture-publishing', kind: 'quiz', title: 'Versioned fixture',
  provenance: { source: 'import', reference: 'private-source.csv' },
  data: { language: 'c', topic: 'fundamentals', description: 'An isolated quiz publication.', difficulty: 'beginner',
    timeLimitMinutes: null, questions: [question] },
}
let db: Awaited<ReturnType<typeof openIsolatedPostgres>>
beforeAll(async () => {
  db = await openIsolatedPostgres()
  await db.query('insert into auth.users values ($1),($2),($3)', [owner, learner, other])
  await db.query('insert into kidquill_private.admin_roles(user_id) values ($1)', [owner])
}, 30_000)
afterAll(async () => { await db?.close() })

function as<T = unknown>(user: string, sql: string, params: unknown[] = []) {
  return db.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user])
    await tx.exec(user ? 'set local role authenticated' : 'set local role anon')
    return (await tx.query<{ result: T }>(sql, params)).rows[0]?.result
  })
}
function change(action: string, document: { id: string; kind: string }, version = 0, sequence = 0, actor = owner) {
  return as<{ version: number; state: string; sequence: number }>(actor,
    'select public.kidquill_studio_change($1,$2,$3,$4,$5,$6,$7,$8) as result',
    [actor, action, document.kind, document.id, version, sequence, JSON.stringify(document), 'Reviewed all learner-facing material.'])
}
function catalogue(user = '') {
  return as<{ id: string; version: number; document: unknown }[]>(user, 'select public.kidquill_published_catalog() as result')
}

it('publishes only reviewed snapshots and grades assigned versions after replacement and archive', async () => {
  await expect(change('create', quiz, 0, 0, learner)).rejects.toThrow('Studio permission required')
  await change('create', quiz)
  expect(await catalogue()).toEqual([])
  expect(await as(learner, 'select count(*)::int as result from public.kidquill_studio_versions')).toBe(0)
  await change('validate', quiz, 1, 1)
  await change('review', quiz, 1, 2)
  await change('publish', quiz, 1, 3)
  expect(await catalogue()).toEqual([expect.objectContaining({ id: quiz.id, version: 1 })])
  expect(JSON.stringify(await catalogue())).not.toMatch(/private-source|review_note|author_id/)
  const assign = (version: number, id = run, actor = learner) => as(actor,
    'select public.kidquill_start_published($1,$2,$3) as result', [id, quiz.id, version])
  expect(await assign(1)).toBe(true)
  const second = { ...quiz, title: 'Revised fixture' }
  await change('create', second)
  await change('validate', second, 2, 1)
  await change('review', second, 2, 2)
  const competing = await Promise.allSettled([change('publish', second, 2, 3), change('publish', second, 2, 3)])
  expect(competing.map(result => result.status).sort()).toEqual(['fulfilled','rejected'])
  await expect(assign(1, other)).rejects.toThrow('no longer available')
  const grade = (user: string, selected: string[]) => as(user,
    'select public.kidquill_grade_published($1,$2,$3) as result', [run, question.id, selected])
  await expect(grade(other, question.correctOptionIds)).rejects.toThrow('Quiz assignment unavailable')
  const wrong = question.options.find(option => !question.correctOptionIds.includes(option.id))!
  await expect(grade(learner, ['invalid'])).rejects.toThrow('Answer is not an option')
  const answer = await grade(learner, [wrong.id])
  expect(answer).toMatchObject({ correct: false, selected: [wrong.id] })
  expect(await grade(learner, question.correctOptionIds)).toEqual(answer)

  const scheduled = {
    id: 'fixture-future', kind: 'daily', title: 'Future schedule', provenance: { source: 'manual' },
    data: { quizId: quiz.id, date: '2099-01-01', timezone: 'Asia/Kolkata' },
  }
  await change('create', scheduled)
  await change('validate', scheduled, 1, 1)
  await change('review', scheduled, 1, 2)
  await change('publish', scheduled, 1, 3)
  expect((await catalogue()).map(row => row.id)).toEqual([quiz.id])
  await change('archive', second, 2, 4)
  expect(await catalogue()).toEqual([])
  expect(await grade(learner, question.correctOptionIds)).toEqual(answer)
  await expect(assign(2, other)).rejects.toThrow('no longer available')
  expect(await change('restore', quiz, 1, 5)).toMatchObject({ version: 3, state: 'published' })
})

it('rejects incomplete quizzes and rolls back failed imports without committing audit rows', async () => {
  const invalid = { ...quiz, id: 'broken-quiz', data: { ...quiz.data, questions: [] } }
  await change('create', invalid)
  await change('validate', invalid, 1, 1)
  await change('review', invalid, 1, 2)
  await expect(change('publish', invalid, 1, 3)).rejects.toThrow('Quiz is incomplete')
  const valid = { id: 'a-import-row', kind: 'settings', title: 'Valid settings', data: {} }
  const malformed = { ...valid, id: 'z-invalid-row', title: '' }
  const batch = (actor: string, docs: unknown[]) => as(actor,
    'select public.kidquill_studio_import($1,$2,$3) as result', [actor, JSON.stringify(docs), 'Fixture import'])
  await expect(batch(learner, [valid])).rejects.toThrow('Studio permission required')
  await expect(batch(owner, [valid, valid])).rejects.toThrow('Repeated identity')
  await expect(batch(owner, [valid, malformed])).rejects.toThrow('Invalid content envelope')
  expect(await as(owner, "select count(*)::int as result from public.kidquill_studio_audit where content_id='a-import-row'")).toBe(0)
  expect(await batch(owner, [valid])).toEqual([expect.objectContaining({ ok: true, version: 1 })])
  await db.query('delete from kidquill_private.admin_roles where user_id=$1', [owner])
  await expect(change('archive', invalid, 1, 3)).rejects.toThrow('Studio permission required')
})

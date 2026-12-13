import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'
import { questions } from '../../src/data/questions/c'

const owner = '00000000-0000-4000-8000-000000000091'
let db: Awaited<ReturnType<typeof openIsolatedPostgres>>

beforeAll(async () => {
  db = await openIsolatedPostgres()
  await db.query('insert into auth.users values ($1)', [owner])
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

describe('question inventory', () => {
  const admin = owner
  const question = questions.find(item => item.id === 'c-fundamentals-entry')!
  const document = (id: string) => ({
    id, kind: 'question', title: `Inventory fixture ${id}`, provenance: { source: 'manual' },
    data: { question: { ...question, id }, objective: 'entry', references: [], misconceptions: {} },
  })
  async function publish(id: string) {
    const created = await as<{ version: number; sequence: number }>(admin,
      'public.kidquill_studio_change($1,$2,$3,$4,$5,$6,$7,$8)',
      [admin, 'create', 'question', id, 0, 0, JSON.stringify(document(id)), 'Inventory fixture review.'])
    await as(admin, 'public.kidquill_studio_change($1,$2,$3,$4,$5,$6,$7,$8)',
      [admin, 'validate', 'question', id, created.version, created.sequence, JSON.stringify(document(id)), 'Inventory fixture review.'])
    const validated = (await db.query<{ sequence: number }>(
      "select sequence from public.kidquill_studio_versions where kind='question' and content_id=$1 and state='validated'", [id])).rows[0]
    await as(admin, 'public.kidquill_studio_change($1,$2,$3,$4,$5,$6,$7,$8)',
      [admin, 'review', 'question', id, created.version, validated.sequence, JSON.stringify(document(id)), 'Reviewed the explanation and answer.'])
    const reviewed = (await db.query<{ sequence: number }>(
      "select sequence from public.kidquill_studio_versions where kind='question' and content_id=$1 and state='reviewed'", [id])).rows[0]
    await as(admin, 'public.kidquill_studio_change($1,$2,$3,$4,$5,$6,$7,$8)',
      [admin, 'publish', 'question', id, created.version, reviewed.sequence, JSON.stringify(document(id)), 'Reviewed the explanation and answer.'])
  }
  const inventory = () => as<{
    total: number; byLanguage: Record<string, number>; byTopic: Record<string, number>
    practice: { total: number }; published: { total: number; byLanguage: Record<string, number> }
  }>('', 'public.kidquill_question_inventory()', [], 'anon')

  it('counts unique published questions once and excludes drafts and archived content', async () => {
    const baseline = await inventory()
    expect(baseline.practice.total).toBe(440)
    expect(baseline.published.total).toBe(0)
    expect(baseline.total).toBe(440)

    const draftId = 'c-inventory-draft'
    await as(admin, 'public.kidquill_studio_change($1,$2,$3,$4,$5,$6,$7,$8)',
      [admin, 'create', 'question', draftId, 0, 0, JSON.stringify(document(draftId)), 'Draft only.'])
    expect((await inventory()).total).toBe(baseline.total)

    const id = 'c-inventory-live'
    await publish(id)
    // A published question document is an administrative record until a
    // learner-facing quiz exposes it.
    expect((await inventory()).published.total).toBe(0)
    expect((await inventory()).total).toBe(baseline.total)

    const quizFor = (quizId: string) => ({ id: quizId, kind: 'quiz', title: `Inventory quiz ${quizId}`,
      provenance: { source: 'manual' },
      data: { language: 'c', topic: question.topic, description: 'Inventory dedupe fixture.', difficulty: 'beginner',
        timeLimitMinutes: null, questions: [{ ...question, id }] } })
    async function publishQuiz(quizId: string) {
      const quiz = quizFor(quizId)
      const created = await as<{ version: number; sequence: number }>(admin,
        'public.kidquill_studio_change($1,$2,$3,$4,$5,$6,$7,$8)',
        [admin, 'create', 'quiz', quizId, 0, 0, JSON.stringify(quiz), 'Inventory quiz review.'])
      for (const action of ['validate', 'review', 'publish']) {
        const row = (await db.query<{ sequence: number }>(
          "select sequence from public.kidquill_studio_versions where kind='quiz' and content_id=$1 and state<>'archived' order by version desc limit 1", [quizId])).rows[0]
        await as(admin, 'public.kidquill_studio_change($1,$2,$3,$4,$5,$6,$7,$8)',
          [admin, action, 'quiz', quizId, created.version, row.sequence, JSON.stringify(quiz), 'Inventory quiz review.'])
      }
      return quiz
    }
    const firstQuiz = await publishQuiz('inventory-quiz')
    const published = await inventory()
    expect(published.published.total).toBe(1)
    expect(published.byLanguage.c).toBe(baseline.byLanguage.c + 1)
    expect(published.total).toBe(baseline.total + 1)
    expect(published.byTopic[`c:${question.topic}`]).toBe(baseline.byTopic[`c:${question.topic}`] + 1)

    // The same question in a second published quiz is still one question.
    const secondQuiz = await publishQuiz('inventory-quiz-2')
    expect((await inventory()).published.total).toBe(1)

    for (const [quizId, quiz] of [['inventory-quiz', firstQuiz], ['inventory-quiz-2', secondQuiz]] as const) {
      const liveQuiz = (await db.query<{ version: number; sequence: number }>(
        "select version,sequence from public.kidquill_studio_versions where kind='quiz' and content_id=$1 and state='published'", [quizId])).rows[0]
      await as(admin, 'public.kidquill_studio_change($1,$2,$3,$4,$5,$6,$7,$8)',
        [admin, 'archive', 'quiz', quizId, liveQuiz.version, liveQuiz.sequence, JSON.stringify(quiz), 'Archive fixture.'])
    }
    expect((await inventory()).published.total).toBe(0)

    const live = (await db.query<{ version: number; sequence: number }>(
      "select version,sequence from public.kidquill_studio_versions where kind='question' and content_id=$1 and state='published'", [id])).rows[0]
    await as(admin, 'public.kidquill_studio_change($1,$2,$3,$4,$5,$6,$7,$8)',
      [admin, 'archive', 'question', id, live.version, live.sequence, JSON.stringify(document(id)), 'Archive fixture.'])
    expect((await inventory()).published.total).toBe(0)
    expect((await inventory()).total).toBe(baseline.total)
  })
})

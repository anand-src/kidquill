import { afterAll, beforeAll, expect, it } from 'vitest'
import { openIsolatedPostgres } from '../../scripts/isolated-postgres'
import { questionJsonTemplate } from '../../src/features/studio/engine/import'

const admin = '00000000-0000-4000-8000-000000000071'
const student = '00000000-0000-4000-8000-000000000072'
let database: Awaited<ReturnType<typeof openIsolatedPostgres>>
const fixture = JSON.parse(questionJsonTemplate).documents[0]

beforeAll(async () => {
  database = await openIsolatedPostgres()
  await database.query('insert into auth.users values ($1),($2)', [admin, student])
  await database.query('insert into kidquill_private.admin_roles(user_id) values ($1)', [admin])
}, 30_000)
afterAll(() => database?.close())

function importQuestions(actor: string, owner: string, documents: unknown[]) {
  return database.transaction(async tx => {
    await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [actor])
    await tx.exec('set local role authenticated')
    return tx.query('select public.kidquill_import_new_questions($1,$2,$3)', [owner, JSON.stringify(documents), 'Excel import fixture'])
  })
}

it('accepts new spreadsheet questions only from provisioned admins and never overwrites on a conflicting batch', async () => {
  await expect(importQuestions(student, student, [fixture])).rejects.toThrow('Studio permission required')
  await expect(importQuestions(student, admin, [fixture])).rejects.toThrow('Studio permission required')
  await importQuestions(admin, admin, [fixture])
  const different = { ...fixture, title: 'Changed text under an existing ID' }
  const newId = 'c-aaa-transaction-fixture'
  const newQuestion = { ...fixture, id: newId, data: { ...fixture.data, question: { ...fixture.data.question, id: newId } } }
  await expect(importQuestions(admin, admin, [newQuestion, different])).rejects.toThrow('is already in use')
  const { rows } = await database.query<{ state: string; payload: unknown }>('select state,payload from public.kidquill_studio_versions')
  expect(rows).toEqual([{ state: 'draft', payload: fixture }])
})

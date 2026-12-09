import 'fake-indexeddb/auto'
import { afterEach, expect, it } from 'vitest'
import { coreQuestions } from '../../src/data/questions/c'
import { db, readLearning, replaceLearning, saveAnswer, startSession, workspaceDatabase } from '../../src/services/database'
import { setWorkspaceScope } from '../../src/services/database/workspace'
import { acceptPull, acceptPush, stageGuestLearning } from '../../src/services/cloud/replica'
import { cloudConfiguration } from '../../src/services/cloud/config'

const ids = coreQuestions.filter(q => q.topic === 'fundamentals').map(q => q.id)
const owner = '00000000-0000-4000-8000-000000000001'
afterEach(async () => {
  setWorkspaceScope(null)
  await replaceLearning({ sessions: [], bookmarks: [] })
})

it('keeps the guest database and other accounts separate and requires a deliberate transfer', async () => {
  const guest = await startSession('c', 'fundamentals', ids)
  const first = workspaceDatabase('test-project.first')
  const second = workspaceDatabase('test-project.second')
  setWorkspaceScope(first.scope)
  expect((await readLearning()).sessions).toEqual([])
  expect(await stageGuestLearning(first)).toBe(1)
  expect(await stageGuestLearning(first)).toBe(0)
  expect((await first.pending.toArray())[0]).toMatchObject({ id: guest.id, preserve: true })
  setWorkspaceScope(second.scope)
  expect((await readLearning()).sessions).toEqual([])
  expect((await readLearning(db)).sessions[0].id).toBe(guest.id)
  await first.delete()
  await second.delete()
})

it('keeps a newer offline edit queued while accepting an earlier acknowledgment', async () => {
  const local = workspaceDatabase('test-project.offline')
  setWorkspaceScope(local.scope)
  const session = await startSession('c', 'fundamentals', ids)
  const sent = (await local.pending.toArray())[0]
  await saveAnswer(session.id, coreQuestions[0], coreQuestions[0].correctOptionIds)
  await acceptPush(local, sent, { kind: 'session', content: session, record_id: session.id, user_id: owner, revision: 1 }, false)
  const newest = (await local.pending.toArray())[0]
  expect(newest.base).toBe(1)
  expect(newest.nonce).not.toBe(sent.nonce)
  expect((await readLearning()).sessions[0].attempts).toHaveLength(1)
  await acceptPull(local, [{ kind: 'session', content: session, record_id: session.id, user_id: owner, revision: 1 }])
  expect((await local.metadata.get('cursor'))?.value).toBe(1)
  expect((await readLearning()).sessions[0].attempts).toHaveLength(1)
  await local.delete()
})

it('rejects private keys and insecure project URLs without disabling guest mode', () => {
  expect(cloudConfiguration()).toEqual({ state: 'unconfigured' })
  expect(cloudConfiguration('https://example.supabase.co', 'sb_secret_not-for-a-browser')).toEqual({ state: 'invalid' })
  expect(cloudConfiguration('http://example.supabase.co', 'sb_publishable_public-key-fixture')).toEqual({ state: 'invalid' })
  expect(cloudConfiguration('https://example.supabase.co', 'sb_publishable_public-key-fixture')).toMatchObject({ state: 'configured' })
})

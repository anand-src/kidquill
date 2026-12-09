import { db, queueRecord, readLearning, type LearningDatabase, type PendingRecord } from '../database'
import { cacheRemotePreferences } from '../../stores/settings'
import type { Preferences } from '../../stores/preferences'
import type { CloudRecord } from './repository'
import { isHostedBookmark, isHostedPractice } from '../../data/curriculum'
import { evidenceEnabled } from '../database/evidence'

async function applyRow(database: LearningDatabase, row: CloudRecord) {
  const key = `${row.kind}/${row.record_id}`
  const latest = await database.versions.get(key)
  if (latest && latest.revision >= row.revision) return
  await database.versions.put({ key, revision: row.revision })
  if (row.kind === 'session') await database.sessions.put(row.content)
  else if (row.kind === 'bookmark') {
    if (row.content) await database.bookmarks.put(row.content)
    else await database.bookmarks.delete(row.record_id)
  } else return row.content
}
function tables(database: LearningDatabase) {
  return [database.pending, database.sessions, database.bookmarks, database.versions, database.metadata]
}
export async function acceptPush(database: LearningDatabase, sent: PendingRecord, row: CloudRecord, conflict: boolean) {
  const preferences = await database.transaction('rw', tables(database), async () => {
    const queued = await database.pending.get(sent.key)
    if (queued && queued.nonce !== sent.nonce) {
      // A more recent local edit must survive the reply to its predecessor.
      if (!conflict) await database.pending.put({ ...queued, base: Math.max(queued.base, row.revision) })
      return
    }
    if (queued) await database.pending.delete(sent.key)
    return applyRow(database, row)
  })
  if (preferences && database.scope) cacheRemotePreferences(database.scope, preferences)
}
export async function acceptPull(database: LearningDatabase, received: CloudRecord[]) {
  let preferences: Preferences | undefined
  await database.transaction('rw', tables(database), async () => {
    let cursor = (await database.metadata.get('cursor'))?.value ?? 0
    for (const row of received) {
      if (row.revision <= cursor) continue
      cursor = row.revision
      if (await database.pending.get(`${row.kind}/${row.record_id}`)) continue
      preferences = (await applyRow(database, row)) ?? preferences
    }
    await database.metadata.put({ key: 'cursor', value: cursor })
  })
  if (preferences && database.scope) cacheRemotePreferences(database.scope, preferences)
}
export async function stageGuestLearning(database: LearningDatabase) {
  if (!database.scope) throw new Error('Sign in before transferring progress.')
  const guest = await readLearning(db)
  const standard = await database.transaction('rw', tables(database), async () => {
    let queued = 0
    for (const session of guest.sessions) {
      if (!isHostedPractice(session)) continue
      if (await database.sessions.get(session.id) || await database.versions.get(`session/${session.id}`)) continue
      await database.sessions.add(session)
      await queueRecord(database, 'session', session.id, session, true)
      queued++
    }
    for (const bookmark of guest.bookmarks) {
      if (!isHostedBookmark(bookmark.questionId)) continue
      if (await database.bookmarks.get(bookmark.questionId) || await database.versions.get(`bookmark/${bookmark.questionId}`)) continue
      await database.bookmarks.add(bookmark)
      await queueRecord(database, 'bookmark', bookmark.questionId, bookmark, true)
      queued++
    }
    return queued
  })
  return standard + (evidenceEnabled ? await (await import('./evidence-replica')).stageGuestEvidence(database) : 0)
}

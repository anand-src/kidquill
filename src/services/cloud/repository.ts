import type { PendingRecord } from '../database'
import { cloudClient } from './client'
import type { Json } from './database.types'
import { isHostedPractice } from '../../data/curriculum'
import type { CloudRecord } from './repository-schema'
export type { CloudRecord } from './repository-schema'

function checkOwner(row: CloudRecord, owner: string) {
  if (row.user_id !== owner || (row.kind === 'session' && (row.content.id !== row.record_id || !isHostedPractice(row.content))) ||
      (row.kind === 'bookmark' && row.content && row.content.questionId !== row.record_id) ||
      (row.kind === 'preferences' && row.record_id !== 'settings')) throw new Error('An invalid cloud record was received.')
  return row
}
export async function pushRecord(owner: string, record: PendingRecord, signal: AbortSignal) {
  const { data, error } = await (await cloudClient()).rpc('kidquill_write_learning', {
    owner_id: owner, record_kind: record.kind, stable_id: record.id, proposed: record.content as Json,
    base_revision: record.base, keep_existing: record.preserve,
  }).abortSignal(signal)
  if (error) throw error
  const { parseWriteReply } = await import('./repository-schema')
  const reply = parseWriteReply(data)
  return { ...reply, record: checkOwner(reply.record, owner) }
}
export async function pullRecords(owner: string, after: number, signal: AbortSignal) {
  const { data, error } = await (await cloudClient()).from('kidquill_learning').select('*')
    .eq('user_id', owner).gt('revision', after).order('revision').limit(100).abortSignal(signal)
  if (error) throw error
  const { parsePullRows } = await import('./repository-schema')
  return parsePullRows(data).map(row => checkOwner(row, owner))
}

import { z } from 'zod'
import { sessionSchema } from '../../features/quiz/engine'
import type { PendingRecord } from '../database'
import { themes, motionPreferences } from '../../stores/preferences'
import { cloudClient } from './client'
import type { Json } from './database.types'
import { isHostedPractice } from '../../data/curriculum'

const identity = { revision: z.number().int().positive(), user_id: z.string().uuid(), record_id: z.string().min(1) }
export const rows = z.discriminatedUnion('kind', [
  z.object({ ...identity, kind: z.literal('session'), content: sessionSchema }),
  z.object({ ...identity, kind: z.literal('bookmark'), content: z.object({ questionId: z.string(), savedAt: z.number().int().nonnegative() }).nullable() }),
  z.object({ ...identity, kind: z.literal('preferences'), content: z.object({ theme: z.enum(themes), motion: z.enum(motionPreferences), sound: z.boolean(), volume: z.number().min(0).max(1) }) }),
])
export type CloudRecord = z.infer<typeof rows>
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
  const reply = z.object({ record: rows, conflict: z.boolean() }).parse(data)
  return { ...reply, record: checkOwner(reply.record, owner) }
}
export async function pullRecords(owner: string, after: number, signal: AbortSignal) {
  const { data, error } = await (await cloudClient()).from('kidquill_learning').select('*')
    .eq('user_id', owner).gt('revision', after).order('revision').limit(100).abortSignal(signal)
  if (error) throw error
  return z.array(rows).parse(data).map(row => checkOwner(row, owner))
}

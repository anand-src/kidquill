import { z } from 'zod'
import { sessionSchema } from '../../features/quiz/engine'
import { motionPreferences, themes } from '../../stores/preferences'

// Cloud record validation is only needed while synchronizing an account, so
// this module is imported on demand by repository.ts instead of at startup.
const identity = { revision: z.number().int().positive(), user_id: z.string().uuid(), record_id: z.string().min(1) }
export const rows = z.discriminatedUnion('kind', [
  z.object({ ...identity, kind: z.literal('session'), content: sessionSchema }),
  z.object({ ...identity, kind: z.literal('bookmark'), content: z.object({ questionId: z.string(), savedAt: z.number().int().nonnegative() }).nullable() }),
  z.object({ ...identity, kind: z.literal('preferences'), content: z.object({ theme: z.enum(themes), motion: z.enum(motionPreferences), sound: z.boolean(), volume: z.number().min(0).max(1) }) }),
])
export type CloudRecord = z.infer<typeof rows>

export function parseWriteReply(data: unknown) {
  return z.object({ record: rows, conflict: z.boolean() }).parse(data)
}
export function parsePullRows(data: unknown) {
  return z.array(rows).parse(data)
}

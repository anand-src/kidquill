import { studioClient } from '../../services/cloud/client'
import type { Json } from '../../services/cloud/database.types'
import { studioRowSchema, type Document, type StudioRow } from './engine/content'
import { z } from 'zod'

export async function loadStudio(signal?: AbortSignal) {
  const client = await studioClient()
  let versionsQuery = client.from('kidquill_studio_versions').select('*').order('created_at', { ascending: false })
    .order('kind').order('content_id').order('version', { ascending: false })
  let reportsQuery = client.from('kidquill_question_reports').select('id,question_id,question_version,category,detail,created_at,resolved_at').order('created_at', { ascending: false })
  let auditQuery = client.from('kidquill_studio_audit').select('*').order('at', { ascending: false }).limit(200)
  if (signal) {
    versionsQuery = versionsQuery.abortSignal(signal)
    reportsQuery = reportsQuery.abortSignal(signal)
    auditQuery = auditQuery.abortSignal(signal)
  }
  // Pagination prevents the API's default max-row limit from truncating Studio history.
  async function all<T>(query: (start: number, end: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
    const records: T[] = []
    for (let start = 0; ; start += 200) {
      const { data, error } = await query(start, start + 199)
      if (error || !data) throw new Error('Studio data is unavailable.')
      records.push(...data)
      if (data.length < 200) return records
    }
  }
  const [versions, reports, audit] = await Promise.all([
    all((start, end) => versionsQuery.range(start, end)),
    all((start, end) => reportsQuery.range(start, end)),
    auditQuery.then(({ data, error }) => error || !data ? Promise.reject(new Error('Studio audit is unavailable.')) : data),
  ])
  return { versions: versions.map(item => studioRowSchema.parse(item)), reports, audit }
}

export async function changeVersion(owner: string, action: string, doc: Document, row?: StudioRow, note = '') {
  const { data, error } = await (await studioClient()).rpc('kidquill_studio_change', {
    owner_id: owner, action, item_kind: doc.kind, item_id: doc.id, item_version: row?.version ?? 0,
    expected_sequence: row?.sequence ?? 0, document: doc as Json, note,
  })
  if (error) throw new Error(error.message)
  return studioRowSchema.parse(data)
}
export async function resolveReport(owner: string, id: string) {
  const { error, data } = await (await studioClient()).rpc('kidquill_resolve_report', { owner_id: owner, report_id: id })
  if (error || data !== true) throw new Error('Could not resolve the report.')
}

const importResult = z.array(z.object({
  ok: z.boolean(), kind: z.string(), id: z.string(), version: z.number().int().positive().optional(), error: z.string().optional(),
  replayed: z.boolean().optional(),
}))
/** A rejected write rolls back the confirmed batch. */
export async function importDocuments(owner: string, documents: Document[], note = 'Phase 7 import', newQuestionsOnly = false) {
  const { data, error } = await (await studioClient()).rpc(newQuestionsOnly ? 'kidquill_import_new_questions' : 'kidquill_studio_import', {
    owner_id: owner, documents: documents as unknown as Json, note,
  })
  if (error) throw new Error(error.message)
  return importResult.parse(data)
}

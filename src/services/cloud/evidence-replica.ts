import { z } from 'zod'
import { isHostedPractice } from '../../data/curriculum'
import { sessionSchema } from '../../features/quiz/engine'
import { db, type LearningDatabase } from '../database'
import { attemptEvidenceId, evidenceKey, hintEvidence, postponementEvidence, queueEvidence, type Evidence } from '../database/evidence'
import { cloudClient } from './client'
import type { Json } from './database.types'

const safeId = z.string().regex(/^[a-zA-Z0-9_-]{1,128}$/)
const time = z.number().int().nonnegative().max(999_999_999_999_999)
const reading = z.object({ lessonId: safeId, at: time })
const answer = z.object({ sessionId: safeId, questionId: safeId, at: time })
const envelope = z.object({ user_id: z.string().uuid(), revision: z.number().int().positive(), record_id: z.string() })
const wire = z.discriminatedUnion('kind', [
  envelope.extend({ kind: z.literal('session'), content: sessionSchema }),
  envelope.extend({ kind: z.literal('visit'), content: reading }),
  envelope.extend({ kind: z.literal('objective'), content: reading.extend({ objectiveId: safeId, checked: z.boolean() }) }),
  envelope.extend({ kind: z.literal('hint'), content: answer.extend({
    selected: z.array(safeId).min(1).max(6), used: z.boolean().optional(), version: z.number().int().positive().optional(),
  }) }),
  envelope.extend({ kind: z.literal('postpone'), content: answer.extend({ until: time }) }),
])
type Row = z.infer<typeof wire>

function checkedRow(value: unknown, owner: string): Row {
  const row = wire.parse(value)
  const c = row.content
  const id = row.kind === 'session' ? row.content.id : row.kind === 'visit' ? row.content.lessonId
    : row.kind === 'objective' ? `${row.content.lessonId}/${row.content.objectiveId}`
      : attemptEvidenceId(row.content.sessionId, row.content.questionId, row.content.at)
  if (row.user_id !== owner || row.record_id !== id || (row.kind === 'session' && isHostedPractice(row.content)) || !c) throw new Error('Invalid evidence record.')
  return row
}

// Backfill only records actually observed on this workspace. Reading absence is not an unchecked observation.
export async function stageEvidence(target: LearningDatabase, source = target) {
  const snapshot = await source.transaction('r', [source.sessions, source.lessons, source.attemptHints, source.postponements], async () => ({
    sessions: await source.sessions.toArray(), lessons: await source.lessons.toArray(),
    hints: await source.attemptHints.toArray(), notes: await source.postponements.toArray(),
  }))
  let count = 0
  await target.transaction('rw', [target.sessions, target.lessons, target.evidencePending, target.evidenceReading, target.metadata, target.versions], async () => {
    if (source === target && (await target.metadata.get('evidenceSeeded'))) return
    async function put(item: Evidence) {
      const key = evidenceKey(item)
      if (await target.evidencePending.get(key) || await target.evidenceReading.get(key) || await target.versions.get(`evidence/${key}`)) return
      await queueEvidence(target, item)
      count++
    }
    for (const session of snapshot.sessions) {
      if (isHostedPractice(session)) continue
      if (source !== target && (await target.sessions.get(session.id))) continue
      if (source !== target) await target.sessions.add(session)
      await put({ kind: 'session', id: session.id, content: session })
    }
    for (const lesson of snapshot.lessons) {
      const previous = await target.lessons.get(lesson.lessonId)
      if (source !== target && !previous) await target.lessons.add(lesson)
      await put({ kind: 'visit', id: lesson.lessonId, content: { lessonId: lesson.lessonId, at: lesson.viewedAt } })
      for (const objectiveId of lesson.objectiveIds) await put({
        kind: 'objective', id: `${lesson.lessonId}/${objectiveId}`,
        content: { lessonId: lesson.lessonId, objectiveId, checked: true, at: lesson.completedAt ?? lesson.viewedAt },
      })
    }
    for (const hint of snapshot.hints) await put(hintEvidence(hint))
    for (const note of snapshot.notes) await put(postponementEvidence(note))
    if (source === target) await target.metadata.put({ key: 'evidenceSeeded', value: 1 })
  })
  return count
}

export function stageGuestEvidence(target: LearningDatabase) {
  return stageEvidence(target, db)
}

export async function acceptEvidence(database: LearningDatabase, rows: Row[], cursor?: number, sent?: { key: string; nonce: string }) {
  if (rows.length === 0) return
  const containsReading = rows.some(row => row.kind === 'visit' || row.kind === 'objective')
  const curriculum = containsReading ? (await import('../../features/learn/content/c')).lessons : undefined
  await database.transaction('rw', [database.sessions, database.lessons, database.attemptHints, database.postponements,
    database.evidencePending, database.evidenceReading, database.metadata, database.versions], async () => {
    const touched = new Set<string>()
    for (const row of rows) {
      const key = evidenceKey({ kind: row.kind, id: row.record_id })
      const pending = await database.evidencePending.get(key)
      if (pending && (pending.key !== sent?.key || pending.nonce !== sent?.nonce)) continue
      if (pending) await database.evidencePending.delete(key)
      const latest = await database.versions.get(`evidence/${key}`)
      if (latest && (latest.revision > row.revision || (!pending && latest.revision === row.revision))) continue
      if (row.kind === 'session') await database.sessions.put(row.content)
      else if (row.kind === 'hint') await database.attemptHints.put(row.content)
      else if (row.kind === 'postpone') {
        const note = row.content
        const previous = await database.postponements.get(note.questionId)
        if (!previous || note.at > previous.attemptAt || (note.at === previous.attemptAt &&
          (note.sessionId > previous.sessionId || (note.sessionId === previous.sessionId && note.until > previous.until)))) {
          await database.postponements.put({ ...note, attemptAt: note.at })
        }
      } else {
        touched.add(row.content.lessonId)
        const identity = { id: row.record_id, key, nonce: '' }
        await database.evidenceReading.put(row.kind === 'visit'
          ? { ...identity, kind: 'visit', content: row.content }
          : { ...identity, kind: 'objective', content: row.content })
      }
      await database.versions.put({ key: `evidence/${key}`, revision: row.revision })
    }
    for (const lessonId of touched) {
      if (!curriculum || !Object.hasOwn(curriculum, lessonId)) continue
      const lesson = curriculum[lessonId as keyof typeof curriculum]
      const states = await database.evidenceReading.bulkGet(lesson.objectives.map(item => `objective/${lessonId}/${item.id}`))
      const checked = states.filter(state => state?.kind === 'objective' && state.content.checked)
      const timestamps = checked.flatMap(state => state?.kind === 'objective' ? [state.content.at] : [])
      const visit = await database.evidenceReading.get(`visit/${lessonId}`)
      const current = await database.lessons.get(lessonId)
      const viewedAt = Math.max(current?.viewedAt ?? 0, visit?.kind === 'visit' ? visit.content.at : 0, ...timestamps)
      await database.lessons.put({
        lessonId, viewedAt, objectiveIds: checked.flatMap(state => state?.kind === 'objective' ? [state.content.objectiveId] : []),
        completedAt: checked.length === lesson.objectives.length ? Math.max(...timestamps) : null,
      })
    }
    if (cursor !== undefined) await database.metadata.put({ key: 'evidenceCursor', value: cursor })
  })
}

export async function syncEvidence(database: LearningDatabase, owner: string, signal: AbortSignal) {
  if (!(await database.metadata.get('evidenceSeeded'))) await stageEvidence(database)
  const sessions = await database.evidencePending.where('kind').equals('session').limit(20).toArray()
  const other = (await database.pending.count()) ? [] : await database.evidencePending.filter(row => row.kind !== 'session').limit(20 - sessions.length).toArray()
  let conflicts = 0
  for (const sent of [...sessions, ...other]) {
    signal.throwIfAborted()
    const { data, error } = await (await cloudClient()).rpc('kidquill_write_evidence', {
      owner_id: owner, record_kind: sent.kind, stable_id: sent.id, proposed: sent.content as Json,
    }).abortSignal(signal)
    signal.throwIfAborted()
    if (error?.code === '22023') {
      await database.transaction('rw', database.evidencePending, async () => {
        if ((await database.evidencePending.get(sent.key))?.nonce === sent.nonce) await database.evidencePending.delete(sent.key)
      })
      conflicts++
      continue
    }
    if (error) throw error
    const row = checkedRow(data, owner)
    if (row.record_id !== sent.id || row.kind !== sent.kind) throw new Error('Evidence response did not match request.')
    await acceptEvidence(database, [row], undefined, sent)
  }
  const cursor = (await database.metadata.get('evidenceCursor'))?.value ?? 0
  const { data, error } = await (await cloudClient()).from('kidquill_evidence').select('*').eq('user_id', owner)
    .gt('revision', cursor).order('revision').limit(100).abortSignal(signal)
  signal.throwIfAborted()
  if (error) throw error
  const page = data.map(item => checkedRow(item, owner))
  await acceptEvidence(database, page, page.at(-1)?.revision)
  return { pending: await database.evidencePending.count(), more: page.length === 100, conflicts }
}

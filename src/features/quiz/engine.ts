import { z } from 'zod'
import type { Question } from '../../data/schema'
import { localDay } from '../progress/date'
import { practiceModes } from '../adaptive/modes'

export const attemptSchema = z.object({
  questionId: z.string(), selected: z.array(z.string()).min(1),
  correct: z.boolean(), at: z.number().int().nonnegative(), day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
})
export const sessionSchema = z.object({
  id: z.string().min(1), language: z.string(), topic: z.string(), kind: z.enum(['lesson', 'review', 'adaptive', 'quiz']),
  mode: z.enum(practiceModes).optional(),
  quiz: z.object({ id: z.string().min(1), version: z.number().int().positive(), title: z.string().min(1) }).optional(),
  questionVersions: z.array(z.number().int().positive()).optional(),
  submittedEarly: z.literal(true).optional(),
  assessment: z.object({
    minutes: z.union([z.literal(10), z.literal(20), z.literal(30)]).nullable(),
    picks: z.record(z.string(), z.array(z.string()).min(1)),
    flagged: z.array(z.string()),
  }).optional(),
  questionIds: z.array(z.string()).min(1), index: z.number().int().nonnegative(),
  attempts: z.array(attemptSchema), startedAt: z.number().int().nonnegative(),
  updatedAt: z.number().int().nonnegative(), status: z.enum(['active', 'complete']),
}).refine(s => {
  const count = s.questionIds.length
  if (s.assessment) {
    const { picks, flagged } = s.assessment
    const answered = s.questionIds.filter(id => Object.hasOwn(picks, id))
    return s.kind === 'adaptive' && s.mode === 'mixed' && s.topic === 'adaptive' && !s.quiz && !s.questionVersions && !s.submittedEarly &&
      count <= 20 && new Set(s.questionIds).size === count && s.index < count && s.updatedAt >= s.startedAt &&
      answered.length === Object.keys(picks).length && new Set(flagged).size === flagged.length &&
      flagged.every(id => s.questionIds.includes(id)) &&
      (s.status === 'active' ? s.attempts.length === 0 : s.attempts.length === answered.length &&
        s.attempts.every((a, index) => a.questionId === answered[index] && a.at === s.updatedAt &&
          JSON.stringify(a.selected) === JSON.stringify(picks[a.questionId])))
  }
  const shape = s.kind === 'adaptive'
    ? s.topic === 'adaptive' && s.mode !== undefined && !s.quiz && count <= 20
    : s.kind === 'quiz'
      ? s.topic !== 'adaptive' && s.mode === undefined && Boolean(s.quiz) && Boolean(s.questionVersions) && s.questionVersions?.length === count
      : s.topic !== 'adaptive' && s.mode === undefined && !s.quiz && !s.questionVersions
  return shape &&
    (!s.submittedEarly || (s.kind === 'quiz' && s.status === 'complete' && s.attempts.length < count && s.attempts.length >= s.index)) &&
    (!s.questionVersions || s.questionVersions.length === count) &&
    new Set(s.questionIds).size === count && s.index < count && s.updatedAt >= s.startedAt &&
    (s.status === 'complete' ? (s.submittedEarly ? s.attempts.length <= s.index + 1 : s.index === count - 1 && s.attempts.length === count) :
      s.attempts.length === s.index || s.attempts.length === s.index + 1) &&
    s.attempts.every((a, i) => a.questionId === s.questionIds[i] && a.at >= (s.attempts[i - 1]?.at ?? s.startedAt) && a.at <= s.updatedAt)
}, 'Invalid session state')

export type Session = z.infer<typeof sessionSchema>
export function grade(q: Question, selected: string[]) {
  if (!selected.length || new Set(selected).size !== selected.length ||
      (q.type !== 'multiple' && selected.length !== 1) ||
      selected.some(id => !q.options.some(option => option.id === id))) throw new Error('Invalid answer')
  return selected.length === q.correctOptionIds.length && selected.every(id => q.correctOptionIds.includes(id))
}
export function submit(s: Session, q: Question, selected: string[], now = Date.now()): Session {
  if (s.status !== 'active' || s.questionIds[s.index] !== q.id || s.attempts[s.index]) return s
  return submitGraded(s, q, selected, grade(q, selected), now)
}
/** Applies an authoritative grade returned by the publication RPC. */
export function submitGraded(s: Session, q: Question, selected: string[], correct: boolean, now = Date.now()): Session {
  if (s.status !== 'active' || s.questionIds[s.index] !== q.id || s.attempts[s.index]) return s
  const at = Math.max(now, s.updatedAt)
  return { ...s, updatedAt: at, attempts: [...s.attempts, { questionId: q.id, selected, correct, at, day: localDay(new Date(at)) }] }
}
export function advance(s: Session, questionId: string, now = Date.now()): Session {
  if (s.status !== 'active' || s.questionIds[s.index] !== questionId || !s.attempts[s.index]) return s
  const updatedAt = Math.max(now, s.updatedAt)
  return s.index + 1 === s.questionIds.length ? { ...s, status: 'complete', updatedAt } : { ...s, index: s.index + 1, updatedAt }
}
export function shuffleOptions(q: Question, sessionId: string) {
  if (q.type === 'true_false') return q.options
  let seed = Array.from(sessionId + q.id).reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261)
  const options = [...q.options]
  for (let i = options.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const j = seed % (i + 1)
    ;[options[i], options[j]] = [options[j], options[i]]
  }
  return options
}

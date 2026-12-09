import { z } from 'zod'

export const questionSchema = z.object({
  id: z.string().min(1), language: z.string().min(1), topic: z.string().min(1),
  level: z.number().int().positive(), difficulty: z.enum(['beginner', 'intermediate', 'advanced']),
  type: z.enum(['single_choice', 'true_false', 'output', 'error', 'fill', 'multiple']),
  question: z.string().min(1), code: z.string().nullable(),
  options: z.array(z.object({ id: z.string().min(1), text: z.string().min(1) })).min(2).max(6),
  correctOptionIds: z.array(z.string()).min(1), explanation: z.string().min(1),
  hint: z.string().min(1).optional(), tags: z.array(z.string()), version: z.number().int().positive(),
  practice: z.literal(true).optional(),
}).superRefine((q, context) => {
  const unique = new Set(q.options.map(option => option.id))
  if (unique.size !== q.options.length || new Set(q.options.map(option => option.text)).size !== q.options.length ||
      new Set(q.correctOptionIds).size !== q.correctOptionIds.length || !q.correctOptionIds.every(id => unique.has(id)) ||
      (q.type === 'multiple' ? q.correctOptionIds.length < 2 || q.correctOptionIds.length >= unique.size : q.correctOptionIds.length !== 1) ||
      (q.type === 'true_false' && (unique.size !== 2 || !q.options.some(o => o.text === 'True') || !q.options.some(o => o.text === 'False'))) ||
      (['output', 'error', 'fill'].includes(q.type) && !q.code)) {
    context.addIssue({ code: 'custom', message: 'Invalid answer options or missing code' })
  }
})

export type Question = z.infer<typeof questionSchema>

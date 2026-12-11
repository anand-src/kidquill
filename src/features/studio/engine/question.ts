import type { Question } from '../../../data/schema'
import { generateStableId, isValidStableId } from './ids'
import type { Catalog, Document } from './content'

export interface QuestionDraftInput {
  id?: string
  language: string
  topic: string
  lessonId?: string
  type: Question['type']
  difficulty: Question['difficulty']
  text: string
  code?: string | null
  options: { id: string; text: string }[]
  correctOptionIds: string[]
  explanation: string
  hint?: string
  tags?: string[]
  objective?: string
  verification?: { method: 'editorial' | 'gcc-c17'; evidence: string }
  references?: { label: string; url: string }[]
  misconceptions?: Record<string, string>
  version?: number
  provenance?: Document['provenance']
}

export type QuestionDocument = Extract<Document, { kind: 'question' }>

const letters = 'abcdef'
const normalize = (value: string) => value.trim().replace(/\s+/g, ' ')

/** Next unused option identifier, keeping existing identifiers stable. */
export function nextOptionId(options: readonly { id: string }[]): string {
  const used = new Set(options.map(option => option.id))
  for (const letter of letters) if (!used.has(letter)) return letter
  let index = 1
  while (used.has(`option-${index}`)) index++
  return `option-${index}`
}

/**
 * Pure construction and beginner-level validation shared by the visual editor
 * and bulk paste. The authoritative schema check still runs afterwards.
 */
export function buildQuestionDocument(input: QuestionDraftInput, catalog: Catalog, takenIds: Iterable<string>) {
  const errors: string[] = []
  const options = input.options.map(option => ({ id: option.id, text: option.text }))
  const correctOptionIds = [...new Set(input.correctOptionIds)]
  if (!input.language) errors.push('Choose a course.')
  if (!input.topic) errors.push('Choose a topic.')
  if (!input.text.trim()) errors.push('Enter the question text.')
  if (options.length < 2) errors.push('Add at least two answer options.')
  if (options.length > 6) errors.push('A question may have at most six answer options.')
  if (options.some(option => !option.text.trim())) errors.push('Every answer option needs text.')
  if (new Set(options.map(option => option.id)).size !== options.length) errors.push('Every answer option needs a unique identifier.')
  if (new Set(options.map(option => normalize(option.text))).size !== options.length) errors.push('Two answer options are the same.')
  if (!correctOptionIds.length) errors.push('Select the correct answer.')
  if (!correctOptionIds.every(id => options.some(option => option.id === id))) errors.push('The correct answer must reference an available option.')
  if (input.type === 'multiple') {
    if (correctOptionIds.length < 2) errors.push('Select at least two correct options for a multiple-answer question.')
    if (correctOptionIds.length >= options.length) errors.push('Leave at least one distractor in a multiple-answer question.')
  } else if (correctOptionIds.length !== 1) {
    errors.push('Select exactly one correct answer.')
  }
  if (input.type === 'true_false' && (options.length !== 2 || !options.some(option => option.text === 'True') || !options.some(option => option.text === 'False'))) {
    errors.push('A true/false question needs exactly True and False options.')
  }
  if (['output', 'error', 'fill'].includes(input.type) && !input.code?.trim()) errors.push('Add the code snippet this question type requires.')
  if (!input.explanation.trim()) errors.push('Write an explanation for the answer.')
  const topic = catalog.find(item => item.kind === 'topic' && item.id === input.topic)
  const objective = input.objective?.trim() || (topic?.kind === 'topic' ? topic.data.objectives[0]?.id : '') || ''
  if (!objective) errors.push('Choose a learning objective.')
  if (input.verification && !input.verification.evidence.trim()) errors.push('Verification needs evidence.')
  let id = input.id?.trim() ?? ''
  if (id) {
    if (!isValidStableId(id)) errors.push('The stable ID must use lowercase letters, digits and hyphens.')
  } else {
    id = generateStableId({ language: input.language, topic: input.topic, text: input.text }, takenIds)
  }
  const question: Question = {
    id,
    language: input.language,
    topic: input.topic,
    level: 1,
    difficulty: input.difficulty,
    type: input.type,
    question: input.text.trim(),
    code: input.code?.trim() ? input.code : null,
    options,
    correctOptionIds,
    explanation: input.explanation.trim(),
    ...(input.hint?.trim() ? { hint: input.hint.trim() } : {}),
    tags: [...new Set(input.tags ?? [])],
    version: input.version ?? 1,
  }
  const document: QuestionDocument = {
    id,
    title: question.question.slice(0, 200),
    kind: 'question',
    provenance: input.provenance ?? { source: 'manual' },
    data: {
      question,
      objective,
      references: input.references ?? [],
      misconceptions: input.misconceptions ?? {},
      ...(input.lessonId ? { lessonId: input.lessonId } : {}),
      ...(input.verification ? { verification: input.verification } : {}),
    },
  }
  return { id, document, errors }
}

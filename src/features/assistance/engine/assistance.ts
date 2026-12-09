import { z } from 'zod'
import type { Question } from '../../../data/schema'
import type { LessonId } from '../../../data/lesson-index'
import { lessons } from '../../learn/content/c'
import { mappedOptions } from '../../adaptive/engine/misconceptions'
import { conceptsFor } from '../../adaptive/engine/evidence'
import { grade } from '../../quiz/engine'
import { cards } from './cards'

export type Style = 'simple' | 'step-by-step' | 'exam' | 'code'
export type ExplanationLanguage = 'en' | 'hi' | 'hinglish'
export type AssistanceRequest =
  | { id: string; type: 'hint'; question: Question; level: 1 | 2 | 3; language: ExplanationLanguage }
  | { id: string; type: 'mistake' | 'simplify'; question: Question; selected: string[]; style: Style; language: ExplanationLanguage }
  | { id: string; type: 'code'; lessonId: LessonId; language: ExplanationLanguage }

const modelSchema = z.object({
  version: z.literal(1), requestId: z.string().regex(/^[\w-]{1,80}$/),
  type: z.enum(['hint', 'mistake', 'simplify', 'code']), language: z.enum(['en', 'hi', 'hinglish']),
  explanation: z.string().min(1).max(900), reasoningSteps: z.array(z.string().min(1).max(320)).max(3),
  conceptIds: z.array(z.string().min(1).max(80)).max(4), lessonIds: z.array(z.string().min(1).max(80)).max(4),
  answerOptionIds: z.array(z.string().min(1).max(32)).max(6).nullable(),
}).strict()
type ResponseBody = z.infer<typeof modelSchema>

export function prepareAssistance(request: AssistanceRequest) {
  const isQuiz = request.type !== 'code'
  const question = isQuiz ? request.question : undefined
  const card = question && cards[question.id]
  const lessonId = request.type === 'code' ? request.lessonId : card?.lesson
  const lesson = lessonId ? lessons[lessonId] : undefined
  const languageIndex = request.language === 'en' ? 0 : request.language === 'hi' ? 2 : 1
  const afterAnswer = request.type === 'mistake' || request.type === 'simplify'
  if (afterAnswer) {
    const correct = grade(request.question, request.selected)
    if (request.type === 'mistake' && correct) throw new Error('Mistake assistance requires an incorrect selection')
  }

  const authored = request.type === 'hint' ? (card?.hints[request.level - 1][0] ?? request.question.hint
    ?? 'Review the relevant lesson and compare the options before answering.')
    : request.type === 'code' ? lessons[request.lessonId].takeaway : request.question.explanation
  const mapped = request.type === 'mistake'
    ? [...new Set(request.selected.flatMap(id => mappedOptions[request.question.id]?.[id] ?? []))]
    : []
  const common: Omit<ResponseBody, 'explanation' | 'reasoningSteps' | 'language'> = {
    version: 1, requestId: request.id, type: request.type,
    conceptIds: card ? [card.concept] : [], lessonIds: lessonId ? [lessonId] : [],
    answerOptionIds: afterAnswer ? request.question.correctOptionIds : null,
  }
  const curated: ResponseBody = { ...common, language: 'en', explanation: authored, reasoningSteps: [] }
  let choices: ResponseBody[] = []
  if (card && request.type === 'hint') {
    choices = [{ ...common, language: request.language, explanation: card.hints[request.level - 1][languageIndex], reasoningSteps: [] }]
  } else if (card && afterAnswer) {
    const principle = card.principle[languageIndex]
    const distinction = card.distinction[languageIndex]
    const formats = {
      simple: [principle, `${principle} ${distinction}`],
      exam: [principle],
      'step-by-step': [distinction],
      code: [distinction, `${distinction} ${principle}`],
    }
    const prefix = mapped.some(concept => concept === card.concept)
      ? request.language === 'en' ? 'A common mix-up here: ' : 'Yahan ek common confusion hai: '
      : ''
    choices = formats[request.style].map(explanation => ({
      ...common, language: request.language, explanation: `${prefix}${explanation}`,
      reasoningSteps: request.style === 'step-by-step' ? [principle] : [],
    }))
  } else if (request.type === 'code' && lesson && request.language === 'en') {
    choices = [{ ...curated, explanation: lesson.takeaway }]
  }
  const context = request.type === 'hint' ? { topic: question?.topic, level: request.level }
    : afterAnswer ? {
      question: request.question.question, code: request.question.code, authoredExplanation: authored, style: request.style,
      correct: request.question.options.filter(option => request.question.correctOptionIds.includes(option.id)),
      selected: request.question.options.filter(option => request.selected.includes(option.id)),
      mappedMisconceptions: mapped,
    } : { lessonId, authoredExplanation: authored, code: lesson?.example }
  return {
    choices, curated,
    // Do not send answers, choices, source code or authored explanations for pre-answer hints.
    context: { ...context, objectives: request.type === 'hint' ? [] : lesson?.objectives
      .filter(objective => !card || objective.id === card.objective).map(objective => objective.text) ?? [] },
  }
}

export type PreparedAssistance = ReturnType<typeof prepareAssistance>

export function validateAssistance(raw: string, prepared: PreparedAssistance) {
  if (raw.length > 8_192) return undefined
  try {
    const parsed = modelSchema.safeParse(JSON.parse(raw))
    if (!parsed.success) return undefined
    const serialized = JSON.stringify(parsed.data)
    return prepared.choices.find(choice => JSON.stringify(modelSchema.parse(choice)) === serialized)
  } catch { return undefined }
}

export function selectSimilarQuestion(bank: Question[], question: Question, recentIds: ReadonlySet<string>) {
  const concepts = new Set(conceptsFor(question))
  // Unscored similar practice renders a single choice, so multi-select questions are excluded.
  return bank.filter(candidate => candidate.id !== question.id && candidate.topic === question.topic &&
    candidate.language === question.language && candidate.difficulty === question.difficulty && candidate.type !== 'multiple')
    .map(candidate => ({ candidate, overlap: conceptsFor(candidate).filter(concept => concepts.has(concept)).length }))
    .filter(item => item.overlap > 0)
    .sort((a, b) => Number(recentIds.has(a.candidate.id)) - Number(recentIds.has(b.candidate.id)) ||
      b.overlap - a.overlap || a.candidate.id.localeCompare(b.candidate.id, 'en'))[0]?.candidate
}

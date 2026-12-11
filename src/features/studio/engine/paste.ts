import type { Question } from '../../../data/schema'
import { buildQuestionDocument, type QuestionDocument } from './question'
import type { Catalog } from './content'

export interface PasteDefaults {
  language?: string
  topic?: string
  objective?: string
  lessonId?: string
  difficulty?: Question['difficulty']
  type?: Question['type'] | 'auto'
}

export interface ParsedPasteQuestion {
  index: number
  source: string
  question: string
  code: string | null
  options: { id: string; text: string }[]
  correctOptionIds: string[]
  difficulty: Question['difficulty']
  explanation: string
  hint?: string
  tags: string[]
  errors: string[]
  warnings: string[]
}

export interface PasteParseResult {
  questions: ParsedPasteQuestion[]
  error?: string
}

const difficulties: Question['difficulty'][] = ['beginner', 'intermediate', 'advanced']
export const pasteExample = `Q1. Which data type stores whole numbers in C?

A. int
B. float
C. char
D. double

Answer: A
Difficulty: Beginner
Explanation: The int data type stores whole numbers.

Q2. Which function prints output in C?

A. scanf()
B. printf()
C. main()
D. return

Answer: B
Difficulty: Beginner
Explanation: printf() displays formatted output.`
const questionStart = /^\s*(?:Q(?:uestion)?\s*)?(\d+)\s*[).:]\s*(.*)$/i
const optionStart = /^\s*(?:[-*]\s*)?(?:option\s+)?\(?([A-Fa-f])[).:]\s*(.*)$/
const answerLine = /^\s*(?:correct\s+answer|answer|ans|correct)\s*[:=-]\s*(.+)$/i
const difficultyLine = /^\s*difficulty\s*[:=-]\s*(.+)$/i
const explanationLine = /^\s*explanation\s*[:=-]\s*(.*)$/i
const hintLine = /^\s*hint\s*[:=-]\s*(.*)$/i
const tagsLine = /^\s*tags?\s*[:=-]\s*(.+)$/i
const correctMarker = /\s*(?:\*|✓|✔|\(correct\)|\[correct\])\s*$/i

interface Block {
  lines: string[]
  questionLines: string[]
  options: { id: string; text: string; marked: boolean }[]
  answer: string
  difficulty: string
  explanation: string
  hint: string
  tags: string
  codeLines: string[]
  code: string
  errors: string[]
  warnings: string[]
}

function emptyBlock(): Block {
  return {
    lines: [], questionLines: [], options: [], answer: '', difficulty: '', explanation: '',
    hint: '', tags: '', codeLines: [], code: '', errors: [], warnings: [],
  }
}

const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase()

function resolveAnswer(answer: string, options: { id: string; text: string }[]) {
  const resolved: string[] = []
  const unresolved: string[] = []
  const whole = options.find(option => normalize(option.text) === normalize(answer))
  if (whole) return { resolved: [whole.id], unresolved }
  for (const token of answer.split(/[,;|]|\s+and\s+/i).map(value => value.trim()).filter(Boolean)) {
    const letter = /^([a-f])$/i.exec(token)
    if (letter) {
      const option = options.find(item => item.id === letter[1].toLowerCase())
      if (option) { resolved.push(option.id); continue }
    }
    const number = /^([1-6])$/.exec(token)
    if (number) {
      const option = options[Number(number[1]) - 1]
      if (option) { resolved.push(option.id); continue }
    }
    const matches = options.filter(option => normalize(option.text) === normalize(token))
    if (matches.length === 1) { resolved.push(matches[0].id); continue }
    unresolved.push(token)
  }
  return { resolved: [...new Set(resolved)], unresolved }
}

function finalize(block: Block, index: number, defaults: PasteDefaults): ParsedPasteQuestion {
  const question = block.questionLines.join(' ').replace(/\s+/g, ' ').trim()
  const options = block.options.map(option => ({ id: option.id, text: option.text.trim() }))
  const marked = block.options.filter(option => option.marked).map(option => option.id)
  const errors = [...block.errors]
  const warnings = [...block.warnings]
  if (!question) errors.push('Enter the question text.')
  if (options.length < 2) errors.push('Add at least two answer options.')
  if (options.length > 6) errors.push('Use at most six answer options.')
  if (options.some(option => !option.text)) errors.push('Every answer option needs text.')
  if (new Set(options.map(option => normalize(option.text))).size !== options.length) errors.push('Two answer options are the same.')
  let correctOptionIds: string[] = []
  if (block.answer.trim()) {
    const answer = resolveAnswer(block.answer, options)
    correctOptionIds = answer.resolved
    if (answer.unresolved.length) errors.push(`Answer "${answer.unresolved.join(', ')}" does not match an option.`)
    if (marked.length) warnings.push('The answer line is used; marked options are ignored.')
  } else if (marked.length) {
    correctOptionIds = [...new Set(marked)]
  } else {
    errors.push('Choose the correct answer (for example "Answer: A").')
  }
  if (correctOptionIds.length > 1) warnings.push('More than one correct option was detected; this becomes a multiple-answer question.')
  let difficulty: Question['difficulty'] = defaults.difficulty ?? 'beginner'
  if (block.difficulty.trim()) {
    const value = block.difficulty.trim().toLowerCase() as Question['difficulty']
    if (difficulties.includes(value)) difficulty = value
    else warnings.push(`Unknown difficulty "${block.difficulty.trim()}"; using ${difficulty}.`)
  }
  const explanation = block.explanation.trim()
  if (!explanation) errors.push('Add an explanation.')
  else if (explanation.length < 20) warnings.push('The explanation is short; learners benefit from a fuller reason.')
  const tags = block.tags.split(/[,;|]/).map(value => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')).filter(Boolean)
  return {
    index, source: block.lines.join('\n'), question, code: block.code.trim() ? block.code.replace(/\s+$/, '') : null,
    options, correctOptionIds, difficulty, explanation, ...(block.hint.trim() ? { hint: block.hint.trim() } : {}),
    tags: [...new Set(tags)], errors: [...new Set(errors)], warnings: [...new Set(warnings)],
  }
}

/**
 * Deterministic parser for questions copied from an AI assistant, notes or a
 * document. It supports numbered questions, A–F options, explicit answers,
 * difficulty, hints, explanations and fenced code. It never invents a missing
 * answer: those rows are returned with an error for the administrator to fix.
 */
export function parsePastedQuestions(text: string, defaults: PasteDefaults = {}): PasteParseResult {
  const input = text.replace(/\r\n?/g, '\n').replace(/^\uFEFF/, '')
  if (!input.trim()) return { questions: [], error: 'Paste at least one question first.' }
  if (new TextEncoder().encode(input).length > 512_000) return { questions: [], error: 'Pasted content exceeds 512 KB.' }
  const lines = input.split('\n')
  const blocks: Block[] = []
  let block = emptyBlock()
  let mode: 'question' | 'option' | 'answer' | 'difficulty' | 'explanation' | 'hint' | 'tags' | 'code' | null = null
  let inFence = false
  let sawHeader = false
  function flush() {
    if (block.lines.some(line => line.trim())) blocks.push(block)
    block = emptyBlock()
    mode = null
  }
  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (!inFence) { inFence = true; mode = 'code'; block.codeLines = [] }
      else { inFence = false; block.code = block.codeLines.join('\n'); mode = null }
      continue
    }
    if (inFence) { block.codeLines.push(line); continue }
    const header = questionStart.exec(line)
    if (header && (block.questionLines.length || block.options.length || block.answer)) {
      flush()
      sawHeader = true
    } else if (header && !block.lines.length) {
      sawHeader = true
    }
    if (header && !block.questionLines.length && !block.options.length) {
      block.lines.push(line)
      block.questionLines.push(header[2])
      mode = 'question'
      continue
    }
    if (!line.trim()) {
      const keepMode: boolean = mode === 'explanation' || mode === 'hint'
      if (mode === 'explanation') block.explanation += '\n'
      else if (mode === 'hint') block.hint += '\n'
      else if (mode === 'question') block.questionLines.push('')
      mode = keepMode ? mode : null
      continue
    }
    const answer = answerLine.exec(line)
    if (answer) {
      if (block.answer) block.warnings.push('Only the first answer line is used.')
      else block.answer = answer[1].trim()
      block.lines.push(line); mode = 'answer'; continue
    }
    const difficulty = difficultyLine.exec(line)
    if (difficulty) { block.difficulty = difficulty[1]; block.lines.push(line); mode = 'difficulty'; continue }
    const explanation = explanationLine.exec(line)
    if (explanation) { block.explanation = explanation[1]; block.lines.push(line); mode = 'explanation'; continue }
    const hint = hintLine.exec(line)
    if (hint) { block.hint = hint[1]; block.lines.push(line); mode = 'hint'; continue }
    const tags = tagsLine.exec(line)
    if (tags) { block.tags = tags[1]; block.lines.push(line); mode = 'tags'; continue }
    const option = optionStart.exec(line)
    if (option) {
      const marked = correctMarker.test(option[2])
      block.options.push({ id: option[1].toLowerCase(), text: option[2].replace(correctMarker, ''), marked })
      block.lines.push(line); mode = 'option'; continue
    }
    if (mode === 'explanation') block.explanation += `\n${line}`
    else if (mode === 'hint') block.hint += `\n${line}`
    else if (mode === 'option' && block.options.length) block.options[block.options.length - 1].text += ` ${line.trim()}`
    else if (mode === 'answer') block.answer += ` ${line.trim()}`
    else if (mode === 'difficulty') block.difficulty += ` ${line.trim()}`
    else if (mode === 'tags') block.tags += ` ${line.trim()}`
    else if (block.options.length) block.options[block.options.length - 1].text += ` ${line.trim()}`
    else block.questionLines.push(line)
    block.lines.push(line)
  }
  flush()
  if (!blocks.length) return { questions: [], error: 'No questions were detected in the pasted content.' }
  const questions = blocks.map((item, index) => finalize(item, index + 1, defaults))
  if (!sawHeader && questions.length === 1) questions[0].warnings.push('No question number was found; the whole paste was read as one question.')
  const fingerprints = new Map<string, number>()
  for (const item of questions) {
    const key = `${normalize(item.question)}\n${(item.code ?? '').trim()}`
    const previous = fingerprints.get(key)
    if (previous && !item.errors.length) item.warnings.push(`Possible duplicate of question ${previous} in this paste.`)
    else fingerprints.set(key, item.index)
  }
  return { questions }
}

export interface PasteToDocumentsOptions extends PasteDefaults {
  language: string
  topic: string
  provenanceReference?: string
}

/** Converts reviewed paste rows into validated question documents. */
export function pasteQuestionDocuments(
  questions: readonly ParsedPasteQuestion[],
  context: PasteToDocumentsOptions,
  catalog: Catalog,
  takenIds: Iterable<string>,
) {
  const used = new Set(takenIds)
  return questions.map(item => {
    const type: Question['type'] = context.type && context.type !== 'auto'
      ? context.type
      : item.correctOptionIds.length > 1 ? 'multiple' : 'single_choice'
    const result = buildQuestionDocument({
      language: context.language,
      topic: context.topic,
      lessonId: context.lessonId,
      objective: context.objective,
      type,
      difficulty: item.difficulty,
      text: item.question,
      code: item.code,
      options: item.options,
      correctOptionIds: item.correctOptionIds,
      explanation: item.explanation,
      hint: item.hint,
      tags: item.tags,
      provenance: { source: 'import', reference: context.provenanceReference ?? 'Pasted questions' },
    }, catalog, used)
    used.add(result.id)
    return { ...result, source: item }
  })
}

export type PasteDocument = QuestionDocument

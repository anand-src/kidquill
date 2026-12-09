import type { Question } from '../../../data/schema'
import { identity, validateDocument, type Catalog, type Document } from './content'

export const csvColumns = [
  'id', 'language', 'topic', 'objective', 'difficulty', 'type', 'question', 'code',
  'option_a', 'option_b', 'option_c', 'option_d', 'option_e', 'option_f', 'correct',
  'explanation', 'hint', 'tags',
] as const
export const importLimits = { bytes: 512_000, rows: 100, columns: 32, code: 20_000 } as const
const difficulties = ['beginner', 'intermediate', 'advanced']
const types = ['single_choice', 'true_false', 'output', 'error', 'fill', 'multiple']
const formula = /^(?:[\t\r\n]|[\s\uFEFF]*[=+\-@＝＋－＠])/
const markup = /<(?:script|iframe|object|embed|style|img|svg|a)\b|on[a-z]+\s*=|javascript:/i
const normalize = (value: string) => value.trim().replace(/\s+/g, ' ')
const canonical = (value: unknown) => JSON.stringify(value, (_, item: unknown) =>
  item && typeof item === 'object' && !Array.isArray(item)
    ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => a.localeCompare(b, 'en')))
    : item)

export type ImportDisposition = 'addition' | 'new version' | 'unchanged'
export interface ImportRow {
  line: number
  id: string
  document?: Document
  disposition?: ImportDisposition
  errors: string[]
  warnings: string[]
}
export interface CsvImport { error?: string; rows: ImportRow[] }

/** RFC 4180 reader with bounded input. Quoted newlines are supported. */
export function parseCsv(text: string): { error?: string; rows: string[][] } {
  const input = text.replace(/^\uFEFF/, '')
  if (new TextEncoder().encode(input).length > importLimits.bytes) return { error: 'CSV exceeds 512 KB.', rows: [] }
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  let closedQuote = false
  for (let index = 0; index < input.length; index++) {
    const char = input[index]
    if (quoted) {
      if (char === '"') {
        if (input[index + 1] === '"') { field += '"'; index++ }
        else { quoted = false; closedQuote = true }
      } else field += char
      continue
    }
    if (char === '"' && field === '' && !closedQuote) { quoted = true; continue }
    if (char === '"' || (closedQuote && ![',','\n','\r'].includes(char))) {
      return { error: 'CSV has a malformed quoted field.', rows: [] }
    }
    if (char === ',') {
      if (row.length >= importLimits.columns - 1) return { error: 'CSV has too many columns.', rows: [] }
      row.push(field); field = ''; closedQuote = false
      continue
    }
    if (char === '\n' || char === '\r') {
      if (char === '\r' && input[index + 1] === '\n') index++
      row.push(field); rows.push(row); row = []; field = ''; closedQuote = false
      if (rows.length > importLimits.rows + 1) return { error: 'CSV has too many rows.', rows: [] }
      continue
    }
    field += char
  }
  if (quoted) return { error: 'CSV has an unterminated quoted field.', rows: [] }
  if (field !== '' || row.length || closedQuote) { row.push(field); rows.push(row) }
  if (rows.length > importLimits.rows + 1) return { error: 'CSV has too many rows.', rows: [] }
  return { rows }
}

function textCell(value: string, label: string, errors: string[]) {
  if (formula.test(value)) { errors.push(`${label} begins with a spreadsheet formula character.`); return '' }
  if (markup.test(value)) { errors.push(`${label} contains markup or active content.`); return '' }
  return value.trim()
}

export function parseQuestionCsv(text: string, catalog: Catalog, source = 'CSV import'): CsvImport {
  const parsed = parseCsv(text)
  if (parsed.error) return { error: parsed.error, rows: [] }
  if (!parsed.rows.length) return { error: 'The CSV file is empty.', rows: [] }
  const header = parsed.rows[0].map(value => value.trim().toLowerCase().replaceAll(' ', '_'))
  if (new Set(header).size !== header.length) return { error: 'The header row repeats a column name.', rows: [] }
  for (const required of ['id', 'language', 'topic', 'question', 'option_a', 'option_b', 'correct', 'explanation']) {
    if (!header.includes(required)) return { error: `Missing required column: ${required}.`, rows: [] }
  }
  const unknown = header.filter(column => !(csvColumns as readonly string[]).includes(column))
  if (unknown.length) return { error: `Unknown column${unknown.length > 1 ? 's' : ''}: ${unknown.join(', ')}.`, rows: [] }
  const seen = new Set<string>()
  const fingerprints = new Map<string, string>()
  const rows: ImportRow[] = parsed.rows.slice(1).flatMap((values, offset) => {
    if (values.every(value => !value.trim())) return []
    const line = offset + 2
    const cell = (name: string) => values[header.indexOf(name)] ?? ''
    const errors: string[] = []
    const warnings: string[] = []
    const id = cell('id').trim()
    const language = cell('language').trim()
    const topic = cell('topic').trim()
    const questionText = textCell(cell('question'), 'Question', errors)
    const explanation = textCell(cell('explanation'), 'Explanation', errors)
    const code = cell('code')
    const difficulty = cell('difficulty').trim() || 'beginner'
    const type = cell('type').trim() || 'single_choice'
    if (values.length !== header.length) errors.push('Column count differs from the header.')
    if (!/^[a-z0-9-]{1,128}$/.test(id)) errors.push('ID must use lowercase letters, digits and hyphens.')
    if (seen.has(id)) errors.push('This ID appears more than once in the file.')
    seen.add(id)
    if (!language) errors.push('Course is required.')
    if (!topic) errors.push('Topic is required.')
    if (!difficulties.includes(difficulty)) errors.push(`Difficulty must be one of ${difficulties.join(', ')}.`)
    if (!types.includes(type)) errors.push(`Type must be one of ${types.join(', ')}.`)
    if (code.length > importLimits.code) errors.push('Code exceeds 20,000 characters.')
    const options = 'abcdef'.split('').flatMap(letter => {
      const value = cell(`option_${letter}`)
      if (!value.trim()) return []
      const text = textCell(value, `Option ${letter.toUpperCase()}`, errors)
      return text ? [{ id: letter, text }] : []
    })
    const correctTokens = cell('correct').split(/[|;\s]+/).map(value => value.trim().toLowerCase()).filter(Boolean)
    const correctOptionIds = correctTokens.map(value => /^[1-6]$/.test(value) ? 'abcdef'[Number(value) - 1] : value)
    if (!correctOptionIds.length) errors.push('At least one correct option is required.')
    const tags = [...new Set(cell('tags').split(/[|;]+/).map(value => value.trim()).filter(Boolean))]
    const question: Question = {
      id, language, topic, level: 1, difficulty: difficulty as Question['difficulty'], type: type as Question['type'],
      question: questionText, code: code.trim() ? code : null, options, correctOptionIds,
      explanation, ...(cell('hint').trim() ? { hint: textCell(cell('hint'), 'Hint', errors) } : {}),
      tags, version: 1,
    }
    const topicEntry = catalog.find(item => item.kind === 'topic' && item.id === topic)
    const objectives = (topicEntry?.data as { objectives?: { id: string }[] } | undefined)?.objectives ?? []
    const objective = cell('objective').trim() || objectives[0]?.id || ''
    if (!objective) errors.push('Learning objective is required because this topic has no default objective.')
    const existing = catalog.find(item => item.kind === 'question' && item.id === id)
    const fingerprint = `${normalize(questionText)}\n${code.trim()}`
    const duplicate = fingerprints.get(fingerprint)
    if (duplicate && duplicate !== id) errors.push(`Same wording and code as ${duplicate}.`)
    else fingerprints.set(fingerprint, id)
    const document: Document = {
      id, title: questionText.slice(0, 200), kind: 'question',
      provenance: { source: 'import', reference: source },
      data: { question, objective, references: [], misconceptions: {} },
    }
    const validation = validateDocument(document, catalog)
    errors.push(...validation.errors)
    warnings.push(...validation.warnings)
    const previous = existing?.kind === 'question' ? existing : undefined
    const unchanged = previous && previous.data.objective === objective &&
      canonical({ ...previous.data.question, version: 1 }) === canonical(question)
    const disposition: ImportDisposition = unchanged ? 'unchanged' : previous ? 'new version' : 'addition'
    return [{ line, id, document: validation.document ?? document, disposition, errors: [...new Set(errors)], warnings: [...new Set(warnings)] }]
  })
  return { rows }
}

/** Spreadsheet formula injection is neutralised when authored content leaves the database. */
export function csvCell(value: string) {
  const safe = formula.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export function exportQuestionsCsv(documents: Document[]) {
  const rows = documents.flatMap(doc => {
    if (doc.kind !== 'question') return []
    const q = doc.data.question
    const answers = q.correctOptionIds.map(id => 'abcdef'[q.options.findIndex(option => option.id === id)])
    return [[
      q.id, q.language, q.topic, doc.data.objective, q.difficulty, q.type, q.question, q.code ?? '',
      ...Array.from({ length: 6 }, (_, index) => q.options[index]?.text ?? ''), answers.join('|'),
      q.explanation, q.hint ?? '', q.tags.join('|'),
    ].map(value => csvCell(String(value))).join(',')]
  })
  return [csvColumns.join(','), ...rows].join('\r\n')
}

export const questionCsvTemplate = [
  csvColumns.join(','),
  ['c-example-return-type', 'c', 'fundamentals', 'entry', 'beginner', 'single_choice',
    'In int main(void), which word gives the return type?', '', 'int', 'main',
    'void', '', '', '', 'a', 'The int before main is the return type. The void inside the parentheses means this form takes no arguments.',
    'Look at the word before the function name.', ''].map(csvCell).join(','),
].join('\r\n')

export const questionJsonTemplate = JSON.stringify({
  version: 1,
  documents: [{
    id: 'c-example-return-type', title: 'In int main(void), which word gives the return type?',
    kind: 'question', provenance: { source: 'import', reference: 'sample-question.json' },
    data: {
      question: {
        id: 'c-example-return-type', language: 'c', topic: 'fundamentals', level: 1, difficulty: 'beginner',
        type: 'single_choice', question: 'In int main(void), which word gives the return type?', code: null,
        options: [{ id: 'a', text: 'int' }, { id: 'b', text: 'main' }, { id: 'c', text: 'void' }],
        correctOptionIds: ['a'], explanation: 'The int before main is the return type. The void inside the parentheses means this form takes no arguments.',
        hint: 'Look at the word before the function name.', tags: [], version: 1,
      },
      objective: 'entry', references: [], misconceptions: {},
    },
  }],
}, null, 2)

export function summarizeImport(rows: ImportRow[]) {
  const accepted = rows.filter(row => row.document && row.errors.length === 0 && row.disposition !== 'unchanged')
  return {
    total: rows.length,
    accepted: accepted.length,
    rejected: rows.filter(row => row.errors.length > 0).length,
    unchanged: rows.filter(row => row.disposition === 'unchanged' && row.errors.length === 0).length,
    additions: accepted.filter(row => row.disposition === 'addition').length,
    versions: accepted.filter(row => row.disposition === 'new version').length,
    documents: accepted.map(row => row.document!),
    key: (row: ImportRow) => identity(row.document!),
  }
}

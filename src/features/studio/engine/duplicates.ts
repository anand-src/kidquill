import type { Catalog } from './content'

export interface QuestionLike {
  id?: string
  language?: string
  question: string
  code?: string | null
}

export interface DuplicateMatch {
  /** confirmed = identical after safe normalization; possible = similar wording. */
  kind: 'confirmed' | 'possible'
  id: string
  title: string
  score: number
}

/** Case and punctuation are safe to ignore in prose, but code is preserved. */
const normalizeText = (value: string) =>
  value.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().replace(/\s+/g, ' ')

const normalizeCode = (code?: string | null) =>
  (code ?? '').replace(/\r\n/g, '\n').split('\n').map(line => line.trimEnd()).join('\n').trim()

const tokens = (value: string) => new Set(normalizeText(value).split(' ').filter(Boolean))

export function questionFingerprint(input: QuestionLike) {
  return `${normalizeText(input.question)}\n${normalizeCode(input.code)}`
}

/**
 * Finds exact and near duplicates in the content catalog. It never mutates or
 * removes anything: an administrator decides what to do with each match.
 */
export function findQuestionDuplicates(candidate: QuestionLike, catalog: Catalog): DuplicateMatch[] {
  const fingerprint = questionFingerprint(candidate)
  const candidateTokens = tokens(candidate.question)
  const matches: DuplicateMatch[] = []
  for (const item of catalog) {
    if (item.kind !== 'question' || item.id === candidate.id) continue
    const other = item.data.question
    if (candidate.language && other.language !== candidate.language) continue
    if (questionFingerprint(other) === fingerprint) {
      matches.push({ kind: 'confirmed', id: other.id, title: other.question, score: 1 })
      continue
    }
    if (candidateTokens.size < 6) continue
    const otherTokens = tokens(other.question)
    const overlap = [...candidateTokens].filter(token => otherTokens.has(token)).length
    const score = overlap / (candidateTokens.size + otherTokens.size - overlap)
    if (score >= 0.82) matches.push({ kind: 'possible', id: other.id, title: other.question, score: Number(score.toFixed(2)) })
  }
  return matches.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
}

/** Groups confirmed duplicates in an existing catalog by their fingerprint. */
export function duplicateGroups(catalog: Catalog) {
  const groups = new Map<string, string[]>()
  for (const item of catalog) {
    if (item.kind !== 'question') continue
    const key = questionFingerprint(item.data.question)
    groups.set(key, [...(groups.get(key) ?? []), item.id])
  }
  return [...groups.values()].filter(ids => ids.length > 1)
}

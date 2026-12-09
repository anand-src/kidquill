import type { LearningEvidence } from './evidence'

const categories = {
  address: ['Address versus value', 'Use & to take an address and * to access the object through a valid pointer.', 'pointers'],
  format: ['Input format and destination type', 'For scanf, match the conversion to the pointer type, such as %d for int *.', 'input-output'],
  equality: ['Assignment versus equality', 'Use = to store a value and == to compare two values.', 'operators-booleans'],
  division: ['Integer division', 'Two integer operands give an integer quotient; convert an operand first to keep the fraction.', 'conversions-constants'],
  bounds: ['Array index or boundary', 'Start at zero and stop before the element count.', 'arrays'],
  loop: ['Loop boundary or update', 'Trace the condition and update before counting the final iteration.', 'loops'],
} as const
type Category = keyof typeof categories

// Keys name stable authored option IDs, never the shuffled display position.
export const mappedOptions: Record<string, Partial<Record<string, Category>>> = {
  'c-pointers-address': { a: 'address', b: 'address' },
  'c-pointers-write': { a: 'address' },
  'c-io-read': { a: 'address', c: 'address' },
  'c-io-practice-double-input': { b: 'format', c: 'format' },
  'c-operators-equal': { a: 'equality' },
  'c-operators-div': { b: 'division', c: 'division' },
  'c-arrays-index': { a: 'bounds' },
  'c-arrays-bounds': { a: 'bounds' },
  'c-loops-practice-inclusive': { b: 'loop', c: 'loop' },
}
const inferred: Record<string, Category> = {
  'array-bounds': 'bounds', 'loop-bounds': 'loop', 'formatted-input': 'format',
}

export function analyzeMisconceptions(evidence: LearningEvidence) {
  const signals = new Map<string, { id: Category; confidence: 'mapped option' | 'possible pattern'; count: number }>()
  for (const attempt of evidence.latest.values()) {
    if (attempt.correct || (attempt.version !== null && attempt.version !== attempt.question.version)) continue
    const mapped = attempt.wrongOptions.map(id => mappedOptions[attempt.questionId]?.[id]).filter(id => id !== undefined)
    for (const id of new Set(mapped.length ? mapped : attempt.concepts.map(concept => inferred[concept]).filter(Boolean))) {
      const confidence = mapped.length ? 'mapped option' : 'possible pattern'
      const key = `${id}/${confidence}`
      const existing = signals.get(key)
      if (existing) existing.count++
      else signals.set(key, { id, confidence, count: 1 })
    }
  }
  return [...signals.values()].sort((a, b) => Number(b.confidence === 'mapped option') - Number(a.confidence === 'mapped option') ||
    b.count - a.count || a.id.localeCompare(b.id, 'en')).map(signal => {
    const [title, explanation, lessonId] = categories[signal.id]
    return { ...signal, title, explanation, lessonId }
  })
}

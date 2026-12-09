import type { Question } from '../schema'
import { foundations } from './sets/foundations'
import { decisions } from './sets/decisions'
import { collections } from './sets/collections'
import { routines } from './sets/routines'

const sources = { ...foundations, ...decisions, ...collections, ...routines }

/** Each authored row has a stable slug, prompt, key, distractors, explanation and optional C snippet. */
export function expandedItems(topic: string) {
  const source = sources[topic as keyof typeof sources]
  if (!source) throw new Error(`Missing C practice sets for ${topic}`)
  return source.flatMap((block, index) => block.trim().split('\n').map(line => {
    const [slug, question, answer, first, second, explanation, code] = line.trim().split('§')
    if (!slug || !question || !answer || !first || !second || !explanation) throw new Error(`Malformed question: ${topic}/${slug}`)
    const difficulty: Question['difficulty'] = index === 0 ? 'beginner' : index === 1 ? 'intermediate' : 'advanced'
    const type: Question['type'] = code ? 'output' : 'single_choice'
    return { slug, question, difficulty, type, labels: [answer, first, second], explanation, code: code?.replaceAll('⏎', '\n') ?? null }
  }))
}

import type { Question } from '../../../data/schema'

function operands(seed: number) {
  const a = 11 + (seed >>> 0) % 71
  const b = 2 + (Math.imul(seed, 1664525) >>> 0) % 8
  return { a, b }
}

/** Bounded, authored C17 exercises. The seed selects numbers, never wording. */
export function generateExercise(source: Question, seed: number): Question | undefined {
  if (source.language !== 'c') return
  const { a, b } = operands(seed)
  const quotient = Math.trunc(a / b)
  const remainder = a % b
  const runs = Math.floor((a - 1) / b) + 1
  const templates = {
    initialization: {
      code: `int x = ${a};`, question: 'What is the initial value of x?', answer: a,
      explanation: `The initializer to the right of = gives x its starting value, ${a}.`,
      hint: 'Look to the right of the equals sign.',
    },
    cast: {
      code: `double x = (double)(${a} / ${b});`, question: 'What whole-number value does x hold?', answer: quotient,
      explanation: `The operands are integers, so division produces ${quotient} before the cast converts it to double.`,
      hint: 'Check the operand types before the cast.',
    },
    remainder: {
      code: `${a} % ${b}`, question: 'What is the value of this C expression?', answer: remainder,
      explanation: `${a} contains ${quotient} whole groups of ${b}, with ${remainder} left over. The remainder operator returns that leftover value.`,
      hint: 'Find what is left after removing all the whole groups.',
    },
    count: {
      code: `for (int i = ${b}; i < ${a}; ++i) { /* work */ }`,
      question: 'How many times does the loop body run?', answer: a - b,
      explanation: `The loop visits each value from ${b} through ${a - 1}, which gives ${a - b} iterations.`,
      hint: 'The strict inequality excludes the upper bound.',
    },
    stepped: {
      code: `for (int i = 1; i <= ${a}; i += ${b}) { /* work */ }`,
      question: 'How many times does the loop body run?', answer: runs,
      explanation: `The first iteration is at 1. Another ${runs - 1} steps of size ${b} fit before the upper bound is exceeded.`,
      hint: 'Count the first iteration and then the steps that still fit.',
    },
  }
  const key = source.topic === 'operators' ? 'remainder'
    : source.topic === 'loops' ? (source.difficulty === 'advanced' ? 'stepped' : 'count')
    : source.topic === 'variables' ? (source.difficulty === 'beginner' ? 'initialization' : 'cast') : undefined
  if (!key) return
  const { answer, ...authored } = templates[key]
  const distractors = answer === 0 ? [1, 2] : [answer - 1, answer + 1]
  return {
    ...authored, id: `c17-v1-${key}-${a}-${b}`, language: 'c', topic: source.topic, level: source.level,
    difficulty: source.difficulty, type: 'single_choice', version: 1,
    options: [answer, ...distractors].map((value, index) => ({ id: 'abc'[index], text: String(value) })),
    correctOptionIds: ['a'], tags: [], practice: true,
  }
}

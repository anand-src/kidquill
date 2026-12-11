import { beforeAll, describe, expect, it } from 'vitest'
import { bundledCatalog } from '../../src/features/studio/engine/catalog'
import { validateDocument, type Catalog } from '../../src/features/studio/engine/content'
import { pasteQuestionDocuments, parsePastedQuestions } from '../../src/features/studio/engine/paste'

let catalog: Catalog
let objective: string
const topicId = 'fundamentals'
beforeAll(async () => {
  catalog = await bundledCatalog()
  const topic = catalog.find(item => item.kind === 'topic' && item.id === topicId)
  objective = topic?.kind === 'topic' ? topic.data.objectives[0].id : ''
})

const example = `Q1. Which data type stores whole numbers in C?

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

describe('paste parsing', () => {
  it('reads the documented example into two valid questions', () => {
    const result = parsePastedQuestions(example)
    expect(result.error).toBeUndefined()
    expect(result.questions).toHaveLength(2)
    expect(result.questions[0]).toMatchObject({ question: 'Which data type stores whole numbers in C?', correctOptionIds: ['a'], difficulty: 'beginner' })
    expect(result.questions[1].correctOptionIds).toEqual(['b'])
    expect(result.questions.every(item => item.errors.length === 0)).toBe(true)
  })
  it('supports marked options, multiline explanations and fenced code', () => {
    const text = `1) What does this print?
A. 3 *
B. 4
Explanation: The sum is shown.
\`\`\`c
printf("%d", 1 + 2);
\`\`\``
    const [question] = parsePastedQuestions(text).questions
    expect(question.correctOptionIds).toEqual(['a'])
    expect(question.code).toContain('printf("%d", 1 + 2);')
    expect(question.explanation).toContain('The sum is shown.')
  })
  it('never guesses a missing answer and flags ambiguous ones', () => {
    const missing = parsePastedQuestions('Q1. Pick one\nA. int\nB. float\nExplanation: A long enough explanation for the question.').questions[0]
    expect(missing.correctOptionIds).toEqual([])
    expect(missing.errors).toContain('Choose the correct answer (for example "Answer: A").')
    const ambiguous = parsePastedQuestions('Q1. Pick one\nA. int\nB. int\nAnswer: int\nExplanation: A long enough explanation for the question.').questions[0]
    expect(ambiguous.errors.join(' ')).toMatch(/does not match an option|same/)
  })
  it('warns about duplicate questions inside one paste', () => {
    const text = `Q1. Which keyword declares a constant?
A. const
B. let
Answer: A
Explanation: const marks a value that cannot change.

Q2. Which keyword declares a constant?
A. const
B. let
Answer: A
Explanation: const marks a value that cannot change.`
    expect(parsePastedQuestions(text).questions[1].warnings.join(' ')).toMatch(/duplicate of question 1/i)
  })
  it('parses 10, 50 and 100 question batches deterministically', () => {
    for (const count of [10, 50, 100]) {
      const text = Array.from({ length: count }, (_, index) => `Q${index + 1}. Batch question number ${index + 1} about C data types?
A. int
B. float
C. text
D. none
Answer: A
Difficulty: Beginner
Explanation: This explanation is long enough for batch question ${index + 1}.`).join('\n\n')
      const parsed = parsePastedQuestions(text)
      expect(parsed.questions).toHaveLength(count)
      expect(parsed.questions.every(item => item.errors.length === 0)).toBe(true)
      const built = pasteQuestionDocuments(parsed.questions, { language: 'c', topic: topicId, objective }, catalog, catalog.map(item => item.id))
      expect(new Set(built.map(item => item.id)).size).toBe(count)
      expect(built.every(item => validateDocument(item.document, catalog).errors.length === 0)).toBe(true)
    }
  })
  it('rejects empty and oversized input', () => {
    expect(parsePastedQuestions('   ').error).toMatch(/at least one question/)
    expect(parsePastedQuestions('x'.repeat(512_001)).error).toMatch(/512 KB/)
  })
})

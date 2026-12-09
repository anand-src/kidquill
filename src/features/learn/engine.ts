import type { Question } from '../../data/schema'
import { sameQuestions } from '../../data/practice'
import type { AttemptHint, LessonProgress } from '../../services/database'
import type { Session } from '../quiz/engine'

const concepts: [concept: string, matches: RegExp][] = [
  ['build-process', /(?:compiler|linker|tools|compile|executable|source|extension)/],
  ['program-structure', /(?:entry|main|semicolon|braces|statement)/],
  ['source-comments', /comments?/],
  ['formatted-output', /(?:print|hello|format|newline|percent)/],
  ['objects-and-types', /(?:literal|float|double|integer|int$|char|signed|range|sizeof)/],
  ['initialization', /(?:init|assign|default-value)/],
  ['type-conversion', /(?:convert|conversion|cast|truncat|promotion|precision|(?:^|-)div(?:-|$))/],
  ['const-objects', /(?:const|immutable)/],
  ['boolean-logic', /(?:logic|truth|bool|short-circuit|equal|condition)/],
  ['array-bounds', /(?:bounds|one-past|index|offset|capacity)/],
  ['string-termination', /(?:terminator|terminate|null-char|strlen|string-size)/],
  ['string-comparison', /(?:strcmp|compare|string-equal)/],
  ['function-contracts', /(?:function|prototype|parameter|argument|return|void)/],
  ['pass-by-value', /(?:pass|copy|parameter|argument)/],
  ['pointer-lifetime', /(?:lifetime|null|dangling|one-past|use-after|local-address)/],
  ['addresses-and-indirection', /(?:address|dereference|pointer|offset)/],
  ['input-validation', /(?:validate|eof|buffer|input|fgets|scan)/],
  ['branching', /(?:else|branch|ternary|switch|case)/],
  ['loop-bounds', /(?:break|continue|off-by-one|nested|loop|while)/],
  ['dynamic-allocation', /(?:malloc|calloc|realloc|allocation)/],
  ['ownership', /(?:free|ownership|leak|dangling|use-after)/],
]

/** Supplemental tags derived from the stable authored slug, without editing the published bank. */
export function questionConcepts(question: Pick<Question, 'id' | 'topic'>) {
  const slug = question.id.slice(`c-${question.topic}-`.length).replace(/^practice-/, '')
  return [question.topic, ...concepts.filter(([, matches]) => matches.test(slug)).map(([concept]) => concept)]
}

export function matchesHintAttempt(hint: AttemptHint, attempt: Session['attempts'][number] | undefined) {
  return attempt?.questionId === hint.questionId && attempt.at === hint.at &&
    Array.isArray(hint.selected) && sameQuestions(attempt.selected, hint.selected)
}

/** Local, versioned evidence. Incorrect concepts are candidates for review, not diagnoses. */
export function buildStudyProfile(sessions: Session[], questions: Question[], lessons: LessonProgress[], hints: AttemptHint[]) {
  const byId = new Map(questions.map(question => [question.id, question]))
  const hintUsage = new Map(hints.map(hint => [JSON.stringify([hint.sessionId, hint.questionId]), hint]))
  const attempts = sessions.flatMap(session => session.attempts.flatMap(attempt => {
    const question = byId.get(attempt.questionId)
    if (!question) return []
    const concepts = questionConcepts(question)
    const hint = hintUsage.get(JSON.stringify([session.id, question.id]))
    return [{
      ...attempt, sessionId: session.id, topic: question.topic, difficulty: question.difficulty, concepts,
      misconceptions: attempt.correct ? [] : concepts,
      hintUsed: hint && matchesHintAttempt(hint, attempt) ? hint.used : null,
    }]
  }))
  const totals = new Map<string, { attempted: number; correct: number; lastPracticeAt: number }>()
  for (const attempt of attempts) {
    const topic = totals.get(attempt.topic) ?? { attempted: 0, correct: 0, lastPracticeAt: 0 }
    topic.attempted++
    topic.correct += Number(attempt.correct)
    topic.lastPracticeAt = Math.max(topic.lastPracticeAt, attempt.at)
    totals.set(attempt.topic, topic)
  }
  return {
    version: 1 as const,
    lessons,
    attempts,
    topics: [...totals].map(([topic, summary]) => ({ topic, ...summary, accuracy: summary.correct / summary.attempted })),
    lastPracticeAt: attempts.reduce<number | null>((latest, attempt) => Math.max(latest ?? 0, attempt.at), null),
  }
}

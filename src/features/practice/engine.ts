import type { Question } from '../../data/schema'
import { resolveCourse } from '../../data/curriculum'
import type { Session } from '../quiz/engine'
import { practiceLabels } from '../adaptive/modes'

export const modes = [
  { id: 'topic', title: 'Topic Practice', description: 'Focus on one topic and learn from each answer.' },
  { id: 'quick', title: 'Quick Quiz', description: 'Get straight into a five-question warm-up.' },
  { id: 'mixed', title: 'Personalized Practice', description: 'Work on weaker concepts and build on what you know.' },
  { id: 'mistakes', title: 'Mistake Review', description: 'Try the questions you answered incorrectly last time.' },
  { id: 'revision', title: 'Smart Revision', description: 'Revisit questions when they are due.' },
  { id: 'mock', title: 'Mock Test', description: 'Test yourself and review answers after submission.' },
] as const

export const questionFormats: Record<Question['type'], string> = {
  single_choice: 'Multiple choice', multiple: 'Multiple selection', true_false: 'True or false',
  output: 'Code output', error: 'Error identification', fill: 'Fill in the blank',
}
export const difficulties = ['beginner', 'intermediate', 'advanced'] as const

export function sessionLabel(session: Session) {
  return session.quiz?.title ?? (session.assessment ? 'Mock Test' : session.mode ? practiceLabels[session.mode] : 'Topic Practice')
}

export function topicPath(question: Pick<Question, 'language' | 'topic'>) {
  return `/practice/${question.language}/${question.topic}`
}

export function topicTitle(language: string, topic: string) {
  return resolveCourse(language).topics.find(item => item.id === topic)?.title
}

export function attemptHistory(sessions: Session[]) {
  const first = new Map<string, Session['attempts'][number]>()
  const latest = new Map(first)
  const correct = new Set<string>()
  const attempts = sessions.filter(s => !s.assessment || s.status === 'complete')
    .flatMap(s => s.attempts).sort((a, b) => a.at - b.at)
  for (const attempt of attempts) {
    if (!first.has(attempt.questionId)) first.set(attempt.questionId, attempt)
    latest.set(attempt.questionId, attempt)
    if (attempt.correct) correct.add(attempt.questionId)
  }
  return { first, latest, correct, attempts }
}

export function filterQuestions(bank: Question[], options: {
  topic: string; difficulty: string; format: string; status: string; saved: Set<string>
  latest: ReturnType<typeof attemptHistory>['latest']
}) {
  const { topic, difficulty, format, status, saved, latest } = options
  return [...new Map(bank.filter(q =>
    (!topic || q.topic === topic) &&
    (difficulty === 'mixed' || q.difficulty === difficulty) &&
    (format === 'all' || q.type === format) &&
    (status !== 'unattempted' || !latest.has(q.id)) &&
    (status !== 'incorrect' || latest.get(q.id)?.correct === false) &&
    (status !== 'bookmarked' || saved.has(q.id)),
  ).map(q => [q.id, q])).values()]
}

/** Preserve the caller's priority within each topic while widening short mixed quizzes. */
export function spreadTopics(questions: Question[], count: number) {
  const topics = new Map<string, Question[]>()
  for (const question of questions) {
    const group = topics.get(question.topic) ?? []
    group.push(question)
    topics.set(question.topic, group)
  }
  const selected: Question[] = []
  for (let index = 0; selected.length < Math.min(questions.length, count); index++) {
    for (const group of topics.values()) {
      if (group[index]) selected.push(group[index])
      if (selected.length === count) break
    }
  }
  return selected
}

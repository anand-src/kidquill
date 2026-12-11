import { useEffect, useRef, useState } from 'react'
import type { Question } from '../../data/schema'
import { QuestionScreen } from '../quiz/Quiz'
import type { Session } from '../quiz/engine'

export default function StudioQuizPreview({ questions, title }: { questions: Question[]; title: string }) {
  const [session, setSession] = useState<Session>()
  const completion = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (session?.status === 'complete') completion.current?.focus() }, [session?.status])
  function restart() {
    const first = questions[0]
    if (!first) return
    const now = Date.now()
    setSession({
      id: crypto.randomUUID(), language: first.language, topic: first.topic, kind: 'lesson',
      questionIds: questions.map(question => question.id), index: 0, attempts: [],
      startedAt: now, updatedAt: now, status: 'active',
    })
  }
  if (!session) return <div className="studio-actions">
    <button className="button secondary" type="button" disabled={!questions.length} onClick={restart}>Try as a learner</button>
    <p>Preview answers stay on this screen. No learner activity is recorded.</p>
  </div>
  if (session.status === 'complete') return <section className="card reading-card">
    <h3 ref={completion} tabIndex={-1}>Preview complete</h3>
    <p>{session.attempts.filter(answer => answer.correct).length} of {questions.length} correct in this preview.</p>
    <button type="button" className="button secondary" onClick={restart}>Restart preview</button>
  </section>
  return <QuestionScreen key={`${session.id}/${session.index}`} session={session} question={questions[session.index]}
    saved={false} finishesTopic={false} studioPreview
    local={{ label: title, commit: setSession, leave: () => setSession(undefined) }} />
}

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { gradePublishedAnswer, readQuizVersion, type PublishedQuiz } from '../../services/content'
import { finishPublishedQuiz, saveGradedQuizAnswer, workspaceDatabase } from '../../services/database'
import { workspaceScope } from '../../services/database/workspace'
import { QuestionScreen } from './Quiz'
import type { Session } from './engine'

function useTimeRemaining(deadline?: number) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!deadline) return
    const timer = window.setInterval(() => setNow(Date.now()), 1_000)
    return () => window.clearInterval(timer)
  }, [deadline])
  return deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : undefined
}

export default function PublishedQuizRun({ session }: { session: Session }) {
  const [loaded, setLoaded] = useState<{ quiz?: PublishedQuiz }>()
  const id = session.quiz?.id
  const version = session.quiz?.version
  const minutes = loaded?.quiz?.data.timeLimitMinutes
  const seconds = useTimeRemaining(minutes ? session.startedAt + minutes * 60_000 : undefined)
  useEffect(() => {
    let active = true
    if (id && version) void readQuizVersion(id, version)
      .then(quiz => { if (active) setLoaded({ quiz }) })
      .catch(() => { if (active) setLoaded({}) })
    return () => { active = false }
  }, [id, version])
  if (!loaded) return <p className="quiz-main" role="status">Loading quiz version…</p>
  const question = loaded.quiz?.data.questions[session.index]
  if (!question || question.id !== session.questionIds[session.index] ||
    question.version !== session.questionVersions?.[session.index]) {
    return <main className="quiz-main"><h1>Quiz version unavailable</h1><Link to="/library">Back to published library</Link></main>
  }
  const database = workspaceDatabase()
  return <QuestionScreen key={question.id} session={session} question={question} saved={false} finishesTopic={false}
    published={{ seconds, assessment: Boolean(minutes), finish: () => finishPublishedQuiz(session.id), grade: database.scope ? async ids => {
      const answer = await gradePublishedAnswer(session.id, question.id, ids)
      if (workspaceScope() !== database.scope) throw new Error('Workspace changed')
      return saveGradedQuizAnswer(session.id, question, answer, database)
    } : undefined }} />
}

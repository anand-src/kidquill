import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { assignPublishedQuiz, availableDailies, loadPublishedCatalogue, publishedQuizzes, type DailyAssignment, type PublishedCatalogue, type PublishedQuiz } from '../../services/content'
import { startQuizSession, workspaceDatabase } from '../../services/database'
import { workspaceScope } from '../../services/database/workspace'
import type { Session } from '../quiz/engine'
import { Modal } from '../../components/ui'

export default function PublishedLibrary({ sessions }: { sessions: Session[] }) {
  const [catalogue, setCatalogue] = useState<PublishedCatalogue>()
  const [refreshing, setRefreshing] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<{ quiz: PublishedQuiz; daily?: DailyAssignment }>()
  const request = useRef(false)
  const navigate = useNavigate()
  useEffect(() => {
    let active = true
    let generation = 0
    let timer: ReturnType<typeof setTimeout>
    function refresh() {
      clearTimeout(timer)
      const id = ++generation
      setRefreshing(true)
      void loadPublishedCatalogue().then(result => {
        if (!active || id !== generation) return
        setCatalogue(result)
        if (result.source === 'network') {
          const now = performance.now()
          const nextExpiry = Math.min(...Object.values(result.dailyDeadlines ?? {}))
          timer = setTimeout(refresh, Math.max(1000, Math.min(60_000, nextExpiry - now)))
        } else if (result.error) {
          timer = setTimeout(refresh, 60_000)
        }
      }).catch(() => {
        if (active && id === generation) setError('The published library could not be opened.')
      }).finally(() => {
        if (active && id === generation) setRefreshing(false)
      })
    }
    refresh()
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      clearTimeout(timer)
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  async function start(quiz: PublishedQuiz, daily?: DailyAssignment) {
    if (request.current) return
    request.current = true
    setBusy(true)
    setError('')
    const database = workspaceDatabase()
    try {
      if (daily) {
        const latest = await loadPublishedCatalogue()
        const eligible = availableDailies(latest).some(item => item.id === daily.id && item.version === daily.version &&
          item.quiz.id === quiz.id && item.quiz.version === quiz.version)
        if (!eligible) {
          setCatalogue(latest)
          setError('This daily assignment is no longer available to start. Reconnect or check the current schedule.')
          return
        }
        if (workspaceScope() !== database.scope) return
      }
      const session = await startQuizSession({ ...quiz.data, id: quiz.id, title: quiz.title, version: quiz.version }, database)
      if (database.scope) await assignPublishedQuiz(session.id, quiz)
      if (workspaceScope() === database.scope) navigate(`/quiz/${session.id}`)
    } catch {
      setError('Could not start this version of the quiz. Reconnect and try again.')
    } finally {
      request.current = false
      setBusy(false)
    }
  }
  const quizzes = catalogue ? publishedQuizzes(catalogue) : []
  const courseTitles = new Map(catalogue?.documents.flatMap(row => row.document.kind === 'language'
    ? [[row.id, row.document.title]] as const : []))
  const dailies = catalogue ? availableDailies(catalogue) : []
  const practice = (quiz: PublishedQuiz, daily?: DailyAssignment) => <button type="button" className="button primary" disabled={busy}
    onClick={() => { if (sessions.some(session => session.status === 'active')) setConfirm({ quiz, daily }); else void start(quiz, daily) }}>Start {quiz.title}</button>
  return <div className="roadmap">
    <header className="page-heading"><Link className="text-link" to="/practice">Back to Practice</Link>
      <h1>Quiz library</h1><p>Explore quizzes and assessments published by Kidquill Studio.</p>
    </header>
    {refreshing && <p role="status">Checking for published content…</p>}
    {catalogue?.source === 'cache' && <p role="status">Showing the last downloaded catalogue.</p>}
    {catalogue?.error && <p role="status">Could not refresh the published library.</p>}
    {error && <p role="alert">{error}</p>}
    <section className="card reading-card" aria-labelledby="daily-title">
      <h2 id="daily-title">Daily Quiz</h2>
      <div className="roadmap">
        {dailies.map(daily => <article key={daily.id} className="card reading-card">
          <h3>{daily.title}</h3>
          <p>{daily.date} · {daily.timezone}</p>
          <p>{courseTitles.get(daily.quiz.data.language) ?? (daily.quiz.data.language === 'python' ? 'Python' : daily.quiz.data.language.toUpperCase())} · {daily.quiz.data.questions.length} questions</p>
          {practice(daily.quiz, daily)}
        </article>)}
      </div>
      {!dailies.length && !refreshing && <p>{catalogue?.source === 'cache' || catalogue?.error
        ? 'Connect to check the current daily quiz.' : 'No daily quiz is available today.'}</p>}
    </section>
    <section className="card reading-card" aria-labelledby="runs-title">
      <h2 id="runs-title">Your published quiz attempts</h2>
      {sessions.some(session => session.kind === 'quiz') ? <ul className="reading-list">
        {sessions.filter(session => session.quiz).map(session => <li key={session.id}>
          <Link className="button quiet" to={`/${session.status === 'active' ? 'quiz' : 'results'}/${session.id}`}>
            {session.status === 'active' ? 'Resume' : 'Results:'} {session.quiz?.title} · v{session.quiz?.version}
          </Link>
        </li>)}
      </ul> : <p>No published quizzes attempted yet.</p>}
    </section>
    <section className="roadmap" aria-labelledby="published-quizzes">
      <h2 id="published-quizzes">Quizzes</h2>
      {quizzes.map(quiz => <article className="card reading-card" key={quiz.id}>
        <h3>{quiz.title}</h3>{courseTitles.has(quiz.data.language) && <p>{courseTitles.get(quiz.data.language)}</p>}
        <p>{quiz.data.description}</p>
        <p>{quiz.data.questions.length} {quiz.data.questions.length === 1 ? 'question' : 'questions'} · {quiz.data.difficulty}</p>{practice(quiz)}
      </article>)}
      {!quizzes.length && !refreshing && <p>No quizzes are currently published.</p>}
    </section>
    {confirm && <Modal title="Start another quiz?" close={() => setConfirm(undefined)}><p>Your unfinished quiz will stay saved.</p>
      <div className="dialog-actions"><button className="button secondary" onClick={() => setConfirm(undefined)}>Cancel</button>
        <button className="button primary" onClick={() => { setConfirm(undefined); void start(confirm.quiz, confirm.daily) }}>Start new quiz</button></div>
    </Modal>}
  </div>
}

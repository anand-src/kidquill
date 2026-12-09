import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { assignPublishedQuiz, loadPublishedCatalogue, publishedQuizzes, todayDaily, type PublishedCatalogue, type PublishedQuiz } from '../../services/content'
import { startQuizSession, workspaceDatabase } from '../../services/database'
import { workspaceScope } from '../../services/database/workspace'
import type { Session } from '../quiz/engine'
import { LessonBody } from './LessonBody'
import { LessonMarkdown } from './LessonMarkdown'
import { languages } from '../../data/curriculum'

export default function PublishedLibrary({ sessions }: { sessions: Session[] }) {
  const [catalogue, setCatalogue] = useState<PublishedCatalogue>()
  const [refreshing, setRefreshing] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reading, setReading] = useState('')
  const request = useRef(false)
  const navigate = useNavigate()
  useEffect(() => {
    let active = true
    let generation = 0
    function refresh() {
      const id = ++generation
      setRefreshing(true)
      void loadPublishedCatalogue().then(result => {
        if (active && id === generation) setCatalogue(result)
      }).catch(() => {
        if (active && id === generation) setError('The published library could not be opened.')
      }).finally(() => {
        if (active && id === generation) setRefreshing(false)
      })
    }
    refresh()
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    return () => {
      active = false
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
    }
  }, [])
  async function start(quiz: PublishedQuiz) {
    if (request.current) return
    request.current = true
    setBusy(true)
    setError('')
    const database = workspaceDatabase()
    try {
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
  const daily = catalogue && todayDaily(catalogue)
  const docs = catalogue?.documents.map(row => row.document) ?? []
  const courses = new Map(languages.map(item => [item.id, { id: item.id, title: item.name, description: item.description }]))
  const topics = new Map(languages.flatMap(item => item.topics.map(topic => [topic.id, { ...topic, language: item.id }] as const)))
  for (const doc of docs) {
    if (doc.kind === 'language') courses.set(doc.id, { id: doc.id, title: doc.title, description: doc.data.description })
    if (doc.kind === 'topic') topics.set(doc.id, { id: doc.id, title: doc.title, description: doc.data.description,
      language: doc.data.language, level: doc.data.order, questionCount: 0 })
  }
  const lessons = docs.filter(doc => doc.kind === 'lesson')
  const lesson = lessons.find(doc => doc.id === reading)
  const practice = (quiz: PublishedQuiz) => <button type="button" className="button primary" disabled={busy}
    onClick={() => void start(quiz)}>Start {quiz.title}</button>
  return <div className="roadmap">
    <header className="page-heading"><Link className="text-link" to="/learn">Back to Learn</Link>
      <h1>Published library</h1><p>Explore courses, lessons, and quizzes published by Kidquill Studio.</p>
    </header>
    {refreshing && <p role="status">Checking for published content…</p>}
    {catalogue?.source === 'cache' && <p role="status">Showing the last downloaded catalogue.</p>}
    {catalogue?.error && <p role="status">Could not refresh the published library.</p>}
    {error && <p role="alert">{error}</p>}
    <section className="card reading-card" aria-labelledby="daily-title">
      <h2 id="daily-title">Daily Quiz</h2>
      {daily ? <><p>{daily.date} · {daily.timezone}</p>{practice(daily.quiz)}</>
        : <p>No daily quiz is available today.</p>}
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
        <h3>{quiz.title}</h3><p>{quiz.data.description}</p>
        <p>{quiz.data.questions.length} {quiz.data.questions.length === 1 ? 'question' : 'questions'} · {quiz.data.difficulty}</p>{practice(quiz)}
      </article>)}
      {!quizzes.length && !refreshing && <p>No quizzes are currently published.</p>}
    </section>
    {[...courses.values()].filter(course => lessons.some(item => item.data.language === course.id) ||
      quizzes.some(quiz => quiz.data.language === course.id)).map(course => <section key={course.id} className="card reading-card">
      <h2>{course.title}</h2><p>{course.description}</p>
      {[...topics.values()].filter(topic => topic.language === course.id &&
        lessons.some(item => item.data.topic === topic.id)).map(topic => <div key={topic.id}>
        <h3>{topic.title}</h3><p>{topic.description}</p>
        {lessons.filter(item => item.data.topic === topic.id).map(item =>
          <button type="button" className="button secondary" key={item.id} onClick={() => setReading(item.id)}>Read {item.title}</button>)}
      </div>)}
    </section>)}
    {lesson && <article className="card reading-card reading">
      <h2>{lesson.title}</h2><p>{lesson.data.description}</p><p>{lesson.data.definition}</p>
      <h3>Learning objectives</h3>
      <ul className="reading-list">{lesson.data.objectives.map(item => <li key={item.id}>{item.text}</li>)}</ul>
      {lesson.data.markdown && <LessonMarkdown markdown={lesson.data.markdown} language={lesson.data.language} />}
      <LessonBody lesson={lesson.data} language={lesson.data.language} />
      {quizzes.filter(quiz => quiz.data.lessonId === lesson.id).map(quiz => <div key={quiz.id}>{practice(quiz)}</div>)}
    </article>}
  </div>
}

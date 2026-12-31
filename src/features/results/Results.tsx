import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Bookmark, Check, ListChecks, RotateCcw, X } from 'lucide-react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { CodeBlock } from '../../components/CodeBlock'
import { Illustration } from '../../components/Illustration'
import { Modal } from '../../components/ui'
import { resolveCourse } from '../../data/curriculum'
import type { Question } from '../../data/schema'
import { assignPublishedQuiz, readQuizVersion } from '../../services/content'
import { startMockTest, startQuizSession, toggleBookmark, workspaceDatabase } from '../../services/database'
import { startVerifiedAdaptiveSession, startVerifiedSession } from '../gamification/session'
import { ResultsGamification } from '../gamification/components/ResultsGamification'
import { answerText, Explanation } from '../quiz/Explanation'
import type { Session } from '../quiz/engine'
import { sessionLabel, topicTitle } from '../practice/engine'

export default function Results({ sessions, saved }: { sessions: Session[]; saved: Set<string> }) {
  const { sessionId } = useParams()
  const session = sessions.find(item => item.id === sessionId)
  if (!session) return <main className="quiz-main"><h1>Results unavailable</h1><Link to="/practice">Back to Practice</Link></main>
  if (session.status !== 'complete') return <Navigate to={`/quiz/${session.id}`} replace />
  return <ResultSummary key={session.id} session={session} saved={saved} active={sessions.find(item => item.status === 'active')} />
}

function ResultSummary({ session, saved, active }: { session: Session; saved: Set<string>; active?: Session }) {
  const navigate = useNavigate()
  const [bank, setBank] = useState<Question[] | null>()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [filter, setFilter] = useState<'all' | 'wrong'>('all')
  const [openReviews, setOpenReviews] = useState<Set<string>>(() => new Set())
  const [confirmation, setConfirmation] = useState<'retry' | 'mistakes'>()
  const writing = useRef(false)
  const language = resolveCourse(session.language)
  const topic = topicTitle(session.language, session.topic)
  const path = `/practice/${session.language}${topic ? `/${session.topic}` : ''}`
  useEffect(() => {
    let mounted = true
    const source = session.quiz ? readQuizVersion(session.quiz.id, session.quiz.version).then(quiz => quiz?.data.questions ?? null) : language.load()
    void source.then(questions => { if (mounted) setBank(questions) }).catch(() => { if (mounted) setBank(null) })
    return () => { mounted = false }
  }, [language, session.quiz])
  const correct = session.attempts.filter(attempt => attempt.correct).length
  const wrong = session.attempts.filter(attempt => !attempt.correct)
  const total = session.questionIds.length
  const unanswered = total - session.attempts.length
  const accuracy = session.attempts.length ? `${Math.round(100 * correct / session.attempts.length)}%` : '—'
  const elapsed = Math.floor((session.updatedAt - session.startedAt) / 1000)
  const questionMap = new Map(bank?.map(question => [question.id, question]))
  const attempts = new Map(session.attempts.map(attempt => [attempt.questionId, attempt]))
  const rows = session.questionIds.map((id, index) => ({ id, index, question: questionMap.get(id), attempt: attempts.get(id) }))
  const eligible = wrong.filter(attempt => questionMap.has(attempt.questionId))
  async function start(action: 'retry' | 'mistakes') {
    if (writing.current) return
    writing.current = true
    setPending(true)
    setError('')
    try {
      let next: Session
      if (action === 'mistakes') {
        const ids = eligible.map(attempt => attempt.questionId)
        next = topic ? await startVerifiedSession(session.language, session.topic, ids, 'review')
          : await startVerifiedAdaptiveSession(ids, 'mistakes', session.language)
      } else if (session.assessment) {
        next = await startMockTest(session.language, session.questionIds, session.assessment.minutes)
      } else if (session.quiz) {
        const database = workspaceDatabase()
        const version = await readQuizVersion(session.quiz.id, session.quiz.version)
        if (!version) throw new Error('Version unavailable')
        next = await startQuizSession({ ...version.data, id: version.id, version: version.version, title: version.title }, database)
        if (database.scope) await assignPublishedQuiz(next.id, version)
      } else if (session.mode) {
        next = await startVerifiedAdaptiveSession(session.questionIds, session.mode, session.language)
      } else {
        next = await startVerifiedSession(session.language, session.topic, session.questionIds, session.kind === 'lesson' ? 'lesson' : 'review')
      }
      navigate(`/quiz/${next.id}`)
    } catch { setError('Could not start this quiz. Please try again.') }
    finally { writing.current = false; setPending(false) }
  }
  function request(action: 'retry' | 'mistakes') {
    if (active) setConfirmation(action)
    else void start(action)
  }
  function breakdown(key: 'topic' | 'difficulty') {
    const groups = new Map<string, { correct: number; total: number }>()
    for (const { question, attempt } of rows) {
      if (!question || !attempt) continue
      const id = question[key]
      const tally = groups.get(id) ?? { correct: 0, total: 0 }
      tally.total++
      if (attempt.correct) tally.correct++
      groups.set(id, tally)
    }
    return [...groups].filter(([, tally]) => tally.total >= 3)
  }
  return <div className="quiz-first-shell quiz-results-shell">
    <main className="quiz-main quiz-results page-enter">
    <header className="page-heading"><div><p className="eyebrow accent-text">{language.name} · {topic ?? 'Mixed topics'}</p>
      <h1>Quiz results</h1><p>{sessionLabel(session)}{session.quiz && ` · v${session.quiz.version}`}</p></div>
      <Link className="button secondary" to="/practice">Return to Practice</Link></header>
    <section className="panel score-panel" aria-label="Session results">
      <div className="result-summary-main">
        <div className="result-score">
          <p className="eyebrow">Session score</p>
          <p className="score-number">{correct}<span>/{total}</span></p>
          <p className="result-accuracy">{accuracy} accuracy</p>
        </div>
        <div className="result-visual">
          <div className="result-bar" role="img" aria-label={`${correct} correct, ${wrong.length} incorrect and ${unanswered} unanswered out of ${total}`}>
            <span className="is-correct" style={{ flexGrow: correct }} />
            <span className="is-wrong" style={{ flexGrow: wrong.length }} />
            <span className="is-unanswered" style={{ flexGrow: unanswered }} />
          </div>
          <p>Correct · incorrect · unanswered</p>
        </div>
        <Illustration name="owl-celebration" size={72} className="results-owl" />
      </div>
      <dl className="result-metrics">
        <div><dt>Accuracy</dt><dd>{accuracy}</dd></div><div><dt>Correct</dt><dd>{correct}</dd></div>
        <div><dt>Incorrect</dt><dd>{wrong.length}</dd></div><div><dt>Unanswered</dt><dd>{unanswered}</dd></div>
        <div><dt>Elapsed</dt><dd>{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</dd></div>
      </dl>
    </section>
    {session.assessment ? <p className="muted">Personal mock test · no competitive XP.</p> : <ResultsGamification sessionId={session.id} />}
    <div className="panel-actions">
      <button className="button primary" type="button" onClick={() => document.getElementById('answer-review')?.focus()}><ListChecks size={17} /> Review Answers</button>
      {!session.quiz && eligible.length > 0 && <button className="button secondary" disabled={pending} onClick={() => request('mistakes')}>Practice Mistakes</button>}
      <button className="button secondary" disabled={pending || Boolean(session.quiz && !bank)} onClick={() => request('retry')}><RotateCcw size={17} /> Retry Quiz</button>
      <Link className="button secondary" to={path}>Start Related Quiz <ArrowRight size={16} /></Link>
      {!session.assessment && <Link className="button quiet" to="/leaderboard">View Leaderboard</Link>}
    </div>
    {error && <p role="alert" className="error-text">{error}</p>}
    <section className="panel">
      <h2>Performance breakdown</h2>
      {(['topic', 'difficulty'] as const).map(key => {
        const groups = breakdown(key)
        return <div key={key}><h3>By {key}</h3>
          {groups.length ? <ul className="topic-counts">{groups.map(([id, entry]) => <li key={id}>
            <span className="grow">{key === 'topic' ? topicTitle(session.language, id) ?? id : id}</span>
            <span>{entry.correct}/{entry.total} correct</span></li>)}</ul> :
            <p className="muted">At least three answers in a group are needed for a breakdown.</p>}</div>
      })}
    </section>
    <section className="panel" aria-labelledby="answer-review">
      <div className="panel-head"><h2 id="answer-review" tabIndex={-1}>Answer review</h2>
        <div className="segmented results-filter" role="group" aria-label="Filter review">
          <button aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>All {total}</button>
          <button aria-pressed={filter === 'wrong'} onClick={() => setFilter('wrong')}>Incorrect {wrong.length}</button>
        </div></div>
      {bank === undefined && <p role="status">Loading question details…</p>}
      {bank === null && <p role="status">The original question details are unavailable.</p>}
      {rows.filter(({ attempt }) => filter === 'all' || attempt?.correct === false).map(({ id, index, question, attempt }) =>
        <details className="answer-review-row" key={id} onToggle={event => {
          const open = event.currentTarget.open
          setOpenReviews(previous => {
            const next = new Set(previous)
            if (open) next.add(id)
            else next.delete(id)
            return next
          })
        }}>
          <summary><span>{index + 1}. {question?.question ?? id}</span>
            <span className={`status-badge ${attempt?.correct ? 'ok' : attempt ? 'bad' : ''}`}>
              {attempt?.correct ? <><Check size={15} /> Correct</> : attempt ? <><X size={15} /> Incorrect</> : 'Unanswered'}</span>
          </summary>
          {question && openReviews.has(id) && <div className="answer-review-content">
            {question.code && <CodeBlock code={question.code} language={question.language} />}
            <div className="review-answers">
              <span className="review-answer is-yours"><small>Your answer</small><strong>{attempt ? answerText(question, attempt.selected) : 'No answer submitted'}</strong></span>
              <span className="review-answer is-correct"><small>Correct answer</small><strong>{answerText(question, question.correctOptionIds)}</strong></span>
            </div>
            <Explanation question={question} />
            {!session.quiz && <button className="button secondary" aria-pressed={saved.has(id)}
              onClick={() => void toggleBookmark(id).catch(() => setError('Could not update saved questions.'))}>
              <Bookmark size={17} /> {saved.has(id) ? 'Saved' : 'Save question'}</button>}
          </div>}
        </details>)}
      {filter === 'wrong' && !wrong.length && <p className="muted">No incorrect answers in this quiz.</p>}
    </section>
    {confirmation && <Modal title="Start another quiz?" close={() => setConfirmation(undefined)}><p>Your unfinished quiz will stay saved.</p>
      <div className="dialog-actions"><button className="button secondary" onClick={() => setConfirmation(undefined)}>Cancel</button>
        <button className="button primary" onClick={() => { setConfirmation(undefined); void start(confirmation) }}>Start new quiz</button></div>
    </Modal>}
    </main>
  </div>
}

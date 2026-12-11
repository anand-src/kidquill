import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { ArrowRight, Check, Clock3, RotateCcw, Trophy, X } from 'lucide-react'
import { animate } from 'motion/mini'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { languages } from '../../data/curriculum'
import { play } from '../../services/audio'
import { startVerifiedAdaptiveSession, startVerifiedSession } from '../gamification/session'
import type { Session } from '../quiz/engine'
import type { Question } from '../../data/schema'
import { practiceLabels } from '../adaptive/modes'
import { GuestAccountPrompt } from '../account/GuestAccountPrompt'
import { ResultsGamification } from '../gamification/components/ResultsGamification'

export default function Results({ sessions }: { sessions: Session[] }) {
  const { sessionId } = useParams()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong'>('all')
  const [bank, setBank] = useState<Question[]>()
  const emblem = useRef<HTMLDivElement>(null)
  const session = sessions.find(s => s.id === sessionId)
  const language = languages.find(l => l.id === session?.language)
  const topic = language?.topics.find(t => t.id === session?.topic)
  useEffect(() => {
    const target = languages.find(item => item.id === session?.language)
    if (!target) return
    let active = true
    void target.load().then(questions => { if (active) setBank(questions) }).catch(() => {})
    return () => { active = false }
  }, [session?.language])
  useEffect(() => {
    if (!emblem.current || document.documentElement.dataset.motion === 'reduced') return
    const animation = animate(emblem.current, { opacity: [0.35, 1], transform: ['scale(.78)', 'scale(1)'] }, { duration: 0.28, ease: [0.2, 0.7, 0.3, 1.25] })
    return () => animation.stop()
  }, [sessionId])
  if (!session || (!session.quiz && (!language || (!topic && !session.mode)))) return <div className="quiz-main"><h1>Results unavailable</h1><Link to="/">Back to overview</Link></div>
  if (session.status !== 'complete') return <Navigate to={`/quiz/${session.id}`} replace />
  const correct = session.attempts.filter(a => a.correct).length
  const wrong = session.attempts.filter(a => !a.correct)
  const accuracy = session.attempts.length ? Math.round(correct / session.attempts.length * 100) : 0
  const elapsed = Math.floor((session.updatedAt - session.startedAt) / 1000)
  const reviewRows = session.attempts.map((attempt, index) => {
    const question = bank?.find(item => item.id === attempt.questionId)
    return { attempt, question, index }
  })
  const topicCounts = new Map<string, { correct: number; total: number }>()
  for (const { attempt, question } of reviewRows) {
    const key = question?.topic ?? 'unavailable'
    const entry = topicCounts.get(key) ?? { correct: 0, total: 0 }
    entry.total += 1
    if (attempt.correct) entry.correct += 1
    topicCounts.set(key, entry)
  }
  const shownReview = reviewRows.filter(({ attempt }) => reviewFilter === 'all' || !attempt.correct)
  const next = topic && language?.topics.find(t => t.level === topic.level + 1)
  async function review() {
    if (!session || pending) return
    play('click')
    setPending(true)
    try {
      const ids = wrong.map(a => a.questionId)
      const result = session.mode ? await startVerifiedAdaptiveSession(ids, 'mistakes', session.language) : await startVerifiedSession(session.language, session.topic, ids, 'review')
      navigate(`/quiz/${result.id}`)
    } catch { setError('Could not start review. Please try again.') }
    finally { setPending(false) }
  }
  return <main className="quiz-main results page-enter">
    <div ref={emblem} className="result-emblem" style={{ '--score': accuracy } as CSSProperties}><Trophy size={32} /></div>
    <span className="eyebrow accent-text">{session.quiz ? 'QUIZ COMPLETE' : session.mode === 'revision' ? 'REVISION COMPLETE' : session.kind !== 'lesson' ? 'REVIEW COMPLETE' : 'LESSON COMPLETE'}</span>
    <h1>{correct === session.attempts.length ? 'Perfect practice.' : 'Great work!'}</h1>
    <p>{session.quiz ? `${session.quiz.title} · v${session.quiz.version}` : `${topic?.title ?? (session.mode && practiceLabels[session.mode])} · ${language?.name}`}</p>
    <div className="stats-grid result-stats" aria-label="Session results">
      <div className="stat"><span className="stat-icon green"><Check size={20} /></span><div><strong><span className="accessible-text">{correct}</span><span className="result-count" aria-hidden="true" style={{ '--total-count': correct } as CSSProperties} /></strong><small>Correct</small></div></div>
      <div className="stat"><span className="stat-icon red"><X size={20} /></span><div><strong><span className="accessible-text">{wrong.length}</span><span className="result-count" aria-hidden="true" style={{ '--total-count': wrong.length } as CSSProperties} /></strong><small>Incorrect</small></div></div>
      <div className="stat"><span className="stat-icon violet"><Clock3 size={20} /></span><div><strong>{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</strong><small>Elapsed</small></div></div>
    </div>
    <p>{accuracy}% accuracy · {correct} of {session.attempts.length} correct</p>
    <ResultsGamification sessionId={session.id} />
    <div className="result-actions">
      {session.quiz ? <Link className="button primary" to="/library">Back to published library <ArrowRight size={18} /></Link> :
        session.mode ? <Link className="button primary" to={`/adaptive?mode=${session.mode}`}>Back to personalized practice <ArrowRight size={18} /></Link> :
        next ? <Link className="button primary" to={`/learn/${session.language}/${next.id}`} onClick={() => play('click')}>Continue to next level <ArrowRight size={18} /></Link> :
        <Link className="button primary" to={`/learn/${session.language}`}>Back to roadmap <ArrowRight size={18} /></Link>}
      {!session.quiz && wrong.length > 0 && <button className="button secondary" disabled={pending} onClick={() => void review()}><RotateCcw size={17} /> Review mistakes</button>}
      {!session.quiz && topic && <Link className="button secondary" to={`/learn/${session.language}/${topic.id}`} onClick={() => play('click')}>More practice in this topic</Link>}
      <Link className="button quiet" to="/">Back to overview</Link>
    </div>
    <GuestAccountPrompt />
    {!session.quiz && <div className="results-columns">
      <section className="panel results-review" aria-labelledby="review-title">
        <div className="panel-head">
          <h2 id="review-title">Question review</h2>
          <div className="segmented results-filter" role="group" aria-label="Filter review">
            <button type="button" aria-pressed={reviewFilter === 'all'} onClick={() => setReviewFilter('all')}>All {session.attempts.length}</button>
            <button type="button" aria-pressed={reviewFilter === 'wrong'} onClick={() => setReviewFilter('wrong')}>Incorrect {wrong.length}</button>
          </div>
        </div>
        {!bank ? <p className="muted" role="status">Loading question details…</p> : <div className="table-scroll">
          <table className="quiet-table">
            <thead><tr><th scope="col">#</th><th scope="col">Question</th><th scope="col">Topic</th><th scope="col">Result</th></tr></thead>
            <tbody>{shownReview.map(({ attempt, question, index }) => <tr key={`${attempt.questionId}/${index}`}>
              <td className="mono-figure">{index + 1}</td>
              <th scope="row">{question?.question ?? attempt.questionId}</th>
              <td>{question ? language?.topics.find(item => item.id === question.topic)?.title ?? question.topic : 'Unavailable'}</td>
              <td><span className={`status-badge ${attempt.correct ? 'ok' : 'bad'}`}>{attempt.correct ? 'Correct' : 'Incorrect'}</span></td>
            </tr>)}</tbody>
          </table>
        </div>}
      </section>
      <aside className="panel results-topics" aria-labelledby="topics-title">
        <div className="panel-head"><h2 id="topics-title">By topic</h2></div>
        {topicCounts.size ? <ul className="topic-counts">{ [...topicCounts].map(([id, entry]) => <li key={id}>
          <span className="grow">{language?.topics.find(item => item.id === id)?.title ?? id}</span>
          <span className="mono-figure">{entry.correct}/{entry.total}</span>
          <div className="progress-inline"><span style={{ width: `${entry.correct / entry.total * 100}%` }} /></div>
        </li>) }</ul> : <p className="muted">Topic details appear once the question bank is available.</p>}
        <h2>Next step</h2>
        <p className="muted">Review the misses or read the related lesson before starting the next set.</p>
        {wrong.length > 0 && <button className="button secondary results-next" disabled={pending} onClick={() => void review()}><RotateCcw size={16} /> Retry incorrect</button>}
      </aside>
    </div>}
    {error && <p role="alert">{error}</p>}
  </main>
}

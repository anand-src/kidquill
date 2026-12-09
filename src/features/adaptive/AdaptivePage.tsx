import { ArrowRight, CalendarClock } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { lessonPath } from '../../data/lesson-index'
import { play } from '../../services/audio'
import { postponeRevision, startAdaptiveSession } from '../../services/database'
import { dayMs, revisionDate, utcDay, type RevisionItem } from './engine/revision'
import { selectPractice } from './engine/practice'
import { difficultyLevels, recommendDifficulty } from './engine/difficulty'
import { languages } from '../../data/curriculum'
import { practiceLabels, practiceModes, practiceSizes, type PracticeMode } from './modes'
import { useLearningModel, type LearningProps } from './use-learning-model'

const explanations: Record<PracticeMode, string> = {
  diagnostic: 'Start with beginner questions from the early C topics.',
  weak: 'Practice topics and concepts where recent first answers suggest a gap.',
  mistakes: 'Retry questions whose latest saved answer was incorrect.',
  lessons: 'Practice topics connected to completed reading objectives.',
  mixed: 'Mix weak concepts, due revision, and challenges you are ready for.',
  challenge: 'Try suitable intermediate or advanced practice based on independent success.',
  revision: 'Revisit due questions. Independent correct answers can extend the interval.',
}

export default function AdaptivePage(props: LearningProps) {
  const { model, failed } = useLearningModel(props)
  const [params, setParams] = useSearchParams()
  const requested = params.get('mode')
  const mode = practiceModes.find(item => item === requested) ?? model?.recommendation.mode ?? 'diagnostic'
  const [size, setSize] = useState<number>(5)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const working = useRef(false)
  const navigate = useNavigate()
  const plan = useMemo(() => model && selectPractice({ ...model, mode, size }), [model, mode, size])
  const active = props.sessions.find(session => session.mode === (plan?.mode ?? mode) && session.status === 'active')
  const focusTopic = model?.recommendation.weak[0]?.id ?? plan?.questions[0]?.topic
  const suggested = model && focusTopic ? recommendDifficulty(model.evidence, focusTopic) : undefined
  async function start() {
    if (!plan?.questions.length || working.current) return
    working.current = true
    setBusy(true)
    setError('')
    try {
      const session = await startAdaptiveSession(plan.questions.map(question => question.id), plan.mode)
      play('click')
      navigate(`/quiz/${session.id}`)
    } catch { setError('Could not start practice. Please try again.') }
    finally { working.current = false; setBusy(false) }
  }
  async function postpone(item: RevisionItem) {
    if (working.current) return
    working.current = true
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const until = (Math.max(utcDay(Date.now()), utcDay(item.dueAt)) + 1) * dayMs
      await postponeRevision({ questionId: item.id, sessionId: item.latest.sessionId, attemptAt: item.latest.at, until })
      setMessage(`Revision postponed until ${revisionDate(until)} UTC.`)
    } catch { setError('Could not postpone this question. Please try again.') }
    finally { working.current = false; setBusy(false) }
  }
  return <div className="page-enter">
    <header className="page-heading"><span className="eyebrow accent-text">LEARNING PLAN</span><h1>Personalized practice</h1><p>Choose a short quiz based on your saved learning activity.</p></header>
    {failed ? <p role="alert">Learning evidence could not be opened. Try reloading the page.</p> :
      !model || !plan ? <p role="status">Preparing practice…</p> : <>
        <section className="card reading-card" aria-labelledby="practice-options">
          <h2 id="practice-options">Plan your session</h2>
          <p>{model.recommendation.reason}</p>
          <div className="adaptive-controls">
            <div><label htmlFor="practice-mode">Practice mode</label><select id="practice-mode" value={mode} onChange={event => { setParams({ mode: event.target.value }); setMessage('') }}>
              {practiceModes.map(item => <option key={item} value={item}>{practiceLabels[item]}</option>)}
            </select></div>
            <div><label htmlFor="practice-size">Questions</label><select id="practice-size" value={size} onChange={event => setSize(Number(event.target.value))}>
              {practiceSizes.map(count => <option key={count}>{count}</option>)}
            </select></div>
          </div>
          <p>{explanations[mode]}</p>
          <p role="status">{plan.mode !== mode && 'There is not enough evidence yet. This session uses the beginner diagnostic. '}
            {plan.questions.length ? `${plan.questions.length} of ${size} requested questions are available.` : 'No suitable questions yet. Try the beginner diagnostic, or return after finishing a lesson or practice set.'}</p>
          {plan.questions.length > 0 && <p>{difficultyLevels.map(level => {
            const count = plan.questions.filter(question => question.difficulty === level).length
            return count ? `${count} ${level}` : null
          }).filter(Boolean).join(' · ')}</p>}
          {suggested && <p><strong>{languages[0].topics.find(topic => topic.id === focusTopic)?.title}: {suggested.level} suggested.</strong> {suggested.reason}</p>}
          <div className="topic-readings adaptive-actions">
            <button className="button primary" type="button" disabled={busy || !plan.questions.length} onClick={() => void start()}>
              Start personalized quiz <ArrowRight size={17} aria-hidden="true" />
            </button>
            {active && <Link className="button secondary" to={`/quiz/${active.id}`}>Resume {practiceLabels[active.mode!].toLowerCase()}</Link>}
            {model.recommendation.lessonId && <Link className="button secondary" to={lessonPath(model.recommendation.lessonId)}>Read the recommended lesson</Link>}
          </div>
        </section>
        <section className="dashboard-section" id="revision" aria-labelledby="revision-title">
          <h2 id="revision-title"><CalendarClock size={19} aria-hidden="true" /> Smart revision</h2>
          <p>Revision days follow UTC. Choose Smart revision above to practice due questions.</p>
          {mode !== 'revision' && <button className="button secondary" type="button" onClick={() => setParams({ mode: 'revision' })}>Choose smart revision</button>}
          {(['overdue', 'today', 'upcoming'] as const).map(status => {
            const items = model.revision.filter(item => item.status === status)
            return <details key={status} className="card reading-card revision-group" open={status !== 'upcoming' || undefined}>
              <summary>{status === 'today' ? 'Due today' : status === 'overdue' ? 'Overdue' : 'Upcoming revision'} · {items.length}</summary>
              {items.length ? <ul className="reading-practice">{items.map(item => <li key={item.id} className="revision-row">
                <span>{item.latest.question.question}<small>{revisionDate(item.dueAt)} UTC
                  {item.lastRevisionAt !== null && ` · Last revised ${revisionDate(item.lastRevisionAt)}`}
                  {!item.latest.correct && <>{' · Last answer incorrect. '}<Link to={`/learn/c/${item.latest.question.topic}`}>Practice this topic</Link></>}
                </small></span>
                {item.status !== 'upcoming' && <button type="button" className="button secondary" disabled={busy}
                  aria-label={`Postpone revision: ${item.latest.question.question}`} onClick={() => void postpone(item)}>Postpone one day</button>}
              </li>)}</ul> : <p>No questions in this group.</p>}
            </details>
          })}
          {message && <p role="status">{message}</p>}
        </section>
      </>}
    {error && <p className="error-text" role="alert">{error}</p>}
  </div>
}

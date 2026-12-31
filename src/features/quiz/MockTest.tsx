import { useEffect, useRef, useState } from 'react'
import { Bookmark, Check, Clock3, Flag } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { CodeBlock } from '../../components/CodeBlock'
import { Modal, ProgressBar } from '../../components/ui'
import type { Question } from '../../data/schema'
import { resolveCourse } from '../../data/curriculum'
import { toggleBookmark, updateMockTest } from '../../services/database'
import { shuffleOptions, type Session } from './engine'

export default function MockTest({ session, bank, question, saved }: {
  session: Session & { assessment: NonNullable<Session['assessment']> }; bank: Question[]; question: Question; saved: boolean
}) {
  const navigate = useNavigate()
  const [now, setNow] = useState(Date.now)
  const [dialog, setDialog] = useState<'exit' | 'submit'>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const writing = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const { assessment } = session
  const { picks, flagged, minutes } = assessment
  const selected = picks[question.id] ?? []
  const answered = Object.keys(picks).length
  const total = session.questionIds.length
  const seconds = minutes ? Math.max(0, Math.ceil((session.startedAt + minutes * 60_000 - now) / 1000)) : undefined
  const expired = seconds === 0
  const multiple = question.type === 'multiple'
  useEffect(() => {
    if (!minutes) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [minutes])
  useEffect(() => { heading.current?.focus() }, [question.id])
  async function perform(action: Parameters<typeof updateMockTest>[1]) {
    if (writing.current) return
    writing.current = true
    setBusy(true)
    setError('')
    try {
      await updateMockTest(session.id, action)
      if ('submit' in action) navigate(`/results/${session.id}`, { replace: true })
    } catch { setError('Could not save your changes. Please try again.') }
    finally { writing.current = false; setBusy(false) }
  }
  return <main className="quiz-main mock-screen">
    <header className="panel practice-resume"><div><strong>{resolveCourse(session.language).name} · Mock Test</strong>
      <p>Question {session.index + 1} of {total} · {answered} answered · {total - answered} unanswered</p>
      <ProgressBar value={Math.round(100 * answered / total)} label="Questions answered" /></div>
      <button className="button secondary" onClick={() => setDialog('exit')}>Pause / exit</button>
    </header>
    <p className="muted">Practice only · answers and explanations are revealed after submission.</p>
    {seconds !== undefined && <p className="mock-clock"><Clock3 size={17} /> {expired ? 'Time is up. Submit your saved answers.' :
      `Time remaining: ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}</p>}
    <section className="quiz-question" aria-labelledby="mock-question">
      <span className="difficulty-chip">{question.difficulty}</span>
      <h1 className="question-title" id="mock-question" tabIndex={-1} ref={heading}>{question.question}</h1>
      <p className="question-instruction">{multiple ? 'Select every answer that applies.' : 'Select one answer. You can change it before submission.'}</p>
      {question.code && <CodeBlock code={question.code} language={question.language} />}
      <div className="option-list" role="group" aria-label="Answer choices">
        {shuffleOptions(question, session.id).map((option, index) => {
          const picked = selected.includes(option.id)
          return <button key={option.id} className="answer" aria-pressed={picked} disabled={busy || expired}
            onClick={() => void perform({ question, optionId: option.id })}>
            <span className="answer-key" aria-hidden="true">{String.fromCharCode(65 + index)}</span><span>{option.text}</span>
          </button>
        })}
      </div>
      <div className="panel-actions">
        <button className="button secondary" disabled={busy || expired} aria-pressed={flagged.includes(question.id)}
          onClick={() => void perform({ flag: question.id })}><Flag size={16} /> {flagged.includes(question.id) ? 'Unmark review' : 'Mark for review'}</button>
        <button className="button secondary" aria-pressed={saved}
          onClick={() => void toggleBookmark(question.id).catch(() => setError('Could not update saved questions.'))}><Bookmark size={16} /> {saved ? 'Saved' : 'Save'}</button>
      </div>
    </section>
    <section className="panel mock-map" aria-labelledby="mock-map">
      <h2 id="mock-map">Question map</h2>
      <div className="panel-actions">{session.questionIds.map((id, index) =>
        <button className={`button ${index === session.index ? 'primary' : 'secondary'}`} key={id} disabled={busy || expired}
          aria-current={index === session.index ? 'step' : undefined}
          aria-label={`Question ${index + 1}, ${picks[id] ? 'answered' : 'unanswered'}${flagged.includes(id) ? ', marked for review' : ''}`}
          onClick={() => void perform({ index })}>{index + 1}{picks[id] && <Check size={14} aria-hidden="true" />}{flagged.includes(id) && <Flag size={14} aria-hidden="true" />}</button>)}</div>
    </section>
    {error && <p role="alert" className="error-text">{error}</p>}
    <div className="panel-actions">
      {session.index + 1 < total && <button className="button secondary" disabled={busy || expired}
        onClick={() => void perform({ index: session.index + 1 })}>Next question</button>}
      <button className="button primary" disabled={busy} onClick={() => setDialog('submit')}>Submit Mock Test</button>
    </div>
    {dialog && <Modal title={dialog === 'exit' ? 'Pause this test?' : 'Submit this test?'} close={() => setDialog(undefined)}>
      <p>{dialog === 'exit' ? `Your answers and review flags are saved.${minutes ? ' The timer keeps running.' : ''}` :
        `${total - answered} unanswered · ${flagged.length} marked for review. You cannot change answers after submission.`}</p>
      <div className="dialog-actions"><button className="button secondary" onClick={() => setDialog(undefined)}>Return to test</button>
        {dialog === 'exit' ? <Link className="button primary" to="/practice">Save and exit</Link> :
          <button disabled={busy} className="button primary" onClick={() => { setDialog(undefined); void perform({ submit: bank }) }}>Submit test</button>}</div>
    </Modal>}
  </main>
}

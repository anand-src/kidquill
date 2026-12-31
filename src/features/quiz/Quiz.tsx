import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ArrowRight, Bookmark, Check, ChevronDown, CircleHelp, CircleX, Lightbulb, X } from 'lucide-react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { Modal, ProgressBar, SoundButton } from '../../components/ui'
import { languages } from '../../data/curriculum'
import type { Question } from '../../data/schema'
import { coursePracticeSets } from '../../data/practice'
import { sameQuestions } from '../../lib/questions'
import { lessonsFor } from '../../data/lesson-index'
import { play } from '../../services/audio'
import { nextQuestion, recordHintOpened, saveAnswer, toggleBookmark } from '../../services/database'
import { advance, type Session, shuffleOptions, submit } from './engine'
import { CodeBlock } from '../../components/CodeBlock'
import { practiceLabels } from '../adaptive/modes'
import { evidenceEnabled } from '../../services/database/evidence'
import { AnswerReward } from '../gamification/components/AnswerReward'
import { Explanation } from './Explanation'
import { topicPath } from '../practice/engine'
import { useAccount } from '../../services/cloud/account'

const QuestionReport = lazy(() => import('./QuestionReport'))
const AssistancePanel = lazy(() => import('../assistance/AssistancePanel').catch(() => ({ default: () => <></> })))
const PublishedQuizRun = lazy(() => import('./PublishedQuizRun'))
const MockTest = lazy(() => import('./MockTest'))

export function useBank(languageId: string | undefined) {
  const [result, setResult] = useState<{ languageId: string; bank?: Question[]; error?: boolean }>()
  useEffect(() => {
    if (!languageId) return
    let active = true
    const language = languages.find(l => l.id === languageId)
    void (language?.load() ?? Promise.reject()).then(bank => { if (active) setResult({ languageId, bank }) })
      .catch(() => { if (active) setResult({ languageId, error: true }) })
    return () => { active = false }
  }, [languageId])
  return result?.languageId === languageId ? result : undefined
}

export default function Quiz({ sessions, saved }: { sessions: Session[]; saved: Set<string> }) {
  const { sessionId } = useParams()
  const session = sessions.find(s => s.id === sessionId)
  const content = useBank(session?.kind === 'quiz' ? undefined : session?.language)
  if (!session) return <main className="quiz-main"><section className="card empty">
    <CircleHelp size={26} aria-hidden="true" /><h1 className="question-title">Session unavailable</h1>
    <p>This session may belong to a different browser or may have been removed.</p>
    <Link className="button primary" to="/practice">Back to Practice <ArrowRight size={17} aria-hidden="true" /></Link>
  </section></main>
  if (session.status === 'complete') return <Navigate to={`/results/${session.id}`} replace />
  if (session.quiz) return <Suspense fallback={<p role="status">Loading quiz version…</p>}>
    <PublishedQuizRun key={session.id} session={session} />
  </Suspense>
  if (content?.error) return <div className="quiz-main" role="alert">Could not load the question bank. <button className="button secondary" onClick={() => location.reload()}>Reload</button></div>
  if (!content?.bank) return <p className="quiz-main" role="status">Loading questions…</p>
  const question = content.bank.find(q => q.id === session.questionIds[session.index])
  if (!question) return <div className="quiz-main"><h1>Question unavailable</h1><Link to="/practice">Back to Practice</Link></div>
  if (session.assessment) return <Suspense fallback={<p role="status">Opening mock test…</p>}>
    <MockTest key={session.id} session={{ ...session, assessment: session.assessment }} bank={content.bank} question={question} saved={saved.has(question.id)} />
  </Suspense>
  const finalQuestion = session.index + 1 === session.questionIds.length
  const completed = sessions.filter(s => s.language === session.language && s.topic === session.topic && s.kind === 'lesson' && s.status === 'complete')
  const remaining = finalQuestion && session.kind === 'lesson'
    ? coursePracticeSets(session.language, session.topic, content.bank, lessonsFor(session.language)).filter(set => !completed.some(s => sameQuestions(s.questionIds, set.ids)))
    : []
  const finishesTopic = remaining.length === 1 && sameQuestions(remaining[0].ids, session.questionIds)
  return <QuestionScreen key={`${session.id}/${question.id}`} session={session} question={question} saved={saved.has(question.id)} finishesTopic={finishesTopic}
    recent={sessions.flatMap(item => item.attempts.map(attempt => attempt.questionId))} />
}

export function QuestionScreen({ session, question, saved, finishesTopic, local, recent, published, studioPreview = false }: {
  session: Session; question: Question; saved: boolean; finishesTopic: boolean
  local?: { label: string; commit: (session: Session) => void; leave: () => void }
  recent?: string[]
  published?: { grade?: (ids: string[]) => Promise<Session>; seconds?: number; assessment?: boolean; finish?: () => Promise<Session> }
  studioPreview?: boolean
}) {
  const navigate = useNavigate()
  const signedIn = useAccount(state => Boolean(state.user))
  const [selected, setSelected] = useState<string[]>([])
  const [preview, setPreview] = useState<Session['attempts'][number]>()
  const [hint, setHint] = useState(false)
  const hintUsed = useRef(false)
  const [exit, setExit] = useState(false)
  const [finish, setFinish] = useState(false)
  const [report, setReport] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const [bookmarkBusy, setBookmarkBusy] = useState(false)
  const [bookmarkNotice, setBookmarkNotice] = useState('')
  const writing = useRef(false)
  const bookmarking = useRef(false)
  const title = useRef<HTMLHeadingElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  useEffect(() => { title.current?.focus() }, [])
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.metaKey || event.ctrlKey || event.altKey || exit || finish || report) return
      const target = event.target as HTMLElement
      if (studioPreview && !screen.current?.contains(target)) return
      if (target.closest('input, textarea, select, [contenteditable="true"]')) return
      if (event.key === 'Enter') {
        if (target.closest('button, a, summary')) return
        if (expired && published?.finish) { event.preventDefault(); setFinish(true) }
        else if (attempt) { event.preventDefault(); void continueQuiz() }
        else if (selected.length) { event.preventDefault(); void answer(selected) }
        return
      }
      if (attempt || pending || expired || target.closest('a, summary')) return
      const index = Number(event.key) - 1
      if (/^[1-4]$/.test(event.key) && options[index]) {
        event.preventDefault()
        choose(options[index].id)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const attempt = session.attempts[session.index] ?? preview
  const options = shuffleOptions(question, session.id)
  const multiple = question.type === 'multiple'
  const language = languages.find(l => l.id === session.language)
  const topic = language?.topics.find(t => t.id === question.topic)
  const last = session.index + 1 === session.questionIds.length
  const timeLeft = published?.seconds
  const expired = timeLeft === 0
  useEffect(() => { if (timeLeft !== undefined) setMapOpen(true) }, [timeLeft])
  function choose(id: string) {
    if (!local) play('select')
    setSelected(previous => !multiple ? [id] : previous.includes(id) ? previous.filter(item => item !== id) : [...previous, id])
  }

  async function answer(ids: string[]) {
    if (attempt || expired || writing.current || ids.length === 0) return
    writing.current = true
    setPending(true)
    setError('')
    try {
      let committed: Session
      if (published?.grade) {
        committed = await published.grade(ids)
        play(published.assessment ? 'click' : committed.attempts[session.index]?.correct ? 'correct' : 'wrong')
      } else {
        const answered = submit(session, question, ids)
        const optimistic = answered.attempts[session.index]
        setPreview(optimistic)
        if (!local) play(published?.assessment ? 'click' : optimistic.correct ? 'correct' : 'wrong')
        committed = local ? answered : await saveAnswer(session.id, question, ids, hintUsed.current)
      }
      local?.commit(committed)
      setPreview(committed.attempts[session.index])
    } catch {
      setPreview(undefined)
      setError(published?.grade ? 'Your answer could not be verified. Reconnect and try again.' : 'Your answer could not be saved. Please try again.')
    } finally {
      writing.current = false
      setPending(false)
    }
  }
  async function continueQuiz() {
    if (writing.current || !attempt) return
    if (local) {
      local.commit(advance(session, question.id))
      return
    }
    writing.current = true
    setPending(true)
    setError('')
    try {
      const next = await nextQuestion(session.id, question.id)
      if (next !== session && (next.status === 'complete' || next.index !== session.index)) {
        play(next.status === 'complete' ? (finishesTopic ? 'level' : 'complete') : 'continue')
      }
      if (next.status === 'complete') navigate(`/results/${session.id}`, { replace: true })
    } catch { setError('Could not continue. Your saved answer is still available.') }
    finally { writing.current = false; setPending(false) }
  }
  async function submitAssessment() {
    if (writing.current || !published?.finish) return
    writing.current = true
    setPending(true)
    setError('')
    try {
      await published.finish()
      navigate(`/results/${session.id}`, { replace: true })
    } catch { setError('Could not submit this quiz. Your answers are still saved.') }
    finally { writing.current = false; setPending(false); setFinish(false) }
  }
  async function bookmark() {
    if (bookmarking.current) return
    bookmarking.current = true
    setBookmarkBusy(true)
    setBookmarkNotice('')
    play('click')
    try {
      await toggleBookmark(question.id)
      // Only announce success after the write actually completed.
      setBookmarkNotice(saved ? 'Removed from saved questions.' : 'Saved for later.')
    } catch { setError('Could not update saved questions.') }
    finally { bookmarking.current = false; setBookmarkBusy(false) }
  }
  const QuestionLayout = studioPreview ? 'div' : 'main'
  return <div className="focused" ref={screen}>
    <header className="quiz-top"><div className="quiz-top-inner">
      <button className="icon-button" aria-label="Exit quiz" onClick={() => { if (!local) play('click'); setExit(true) }}><X size={22} aria-hidden="true" /></button>
      <div className="quiz-meter"><ProgressBar value={Math.round((session.index + Number(Boolean(attempt))) / session.questionIds.length * 100)} label="Quiz completion" /><span>Question {session.index + 1} of {session.questionIds.length}</span></div>
      {!local && <SoundButton />}
    </div></header>
    <QuestionLayout className="quiz-main quiz-main-with-map">
      <section className="quiz-question" aria-labelledby="question-title">
        <div className="question-meta"><span className="eyebrow accent-text">{language?.name ?? session.language} · {session.quiz?.title ?? local?.label ?? (session.mode ? practiceLabels[session.mode] : topic?.title ?? 'Topic Practice')}</span><span className="difficulty-chip">{question.difficulty}</span></div>
        {timeLeft !== undefined && <p>{expired ? 'Time is up. Your answers are saved.' :
          `Time remaining: ${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, '0')}`}</p>}
        <h1 className="question-title" id="question-title" ref={title} tabIndex={-1}>{question.question}</h1>
        <p className="question-instruction">{multiple ? 'Select all answers that apply, then check your answer.' : 'Choose one answer.'}
          {!attempt && <span className="quiz-shortcuts">1–4 select · Enter {published?.assessment ? 'saves' : 'checks'}</span>}
        </p>
        {question.code && <CodeBlock code={question.code} language={question.language} />}
        <div className="option-list" role="group" aria-label="Answer choices">
          {options.map((option, index) => {
            const picked = (attempt?.selected ?? selected).includes(option.id)
            const right = attempt && !published?.assessment && question.correctOptionIds.includes(option.id)
            const wrong = attempt && !published?.assessment && picked && !right
            return <button key={option.id} type="button" className={`answer ${right ? 'answer-right' : ''} ${wrong ? 'answer-wrong' : ''}`}
              aria-disabled={Boolean(attempt) || pending || expired} aria-pressed={picked}
              onClick={() => {
                if (attempt || pending || expired) return
                choose(option.id)
              }}><span aria-hidden="true" className="answer-key">{String.fromCharCode(65 + index)}</span><span>{option.text}</span>
              {right ? <span className="answer-state" role="img" aria-label="Correct option"><Check size={16} aria-hidden="true" /></span> : wrong ? <span className="answer-state" role="img" aria-label="Incorrect option"><X size={16} aria-hidden="true" /></span> : picked ? <span className="answer-state" aria-hidden="true"><Check size={16} /></span> : null}
            </button>
          })}
        </div>
        <div className="feedback-slot" aria-live="polite" aria-atomic="true">
          {attempt && published?.assessment && <p>Answer saved. Review answers after submission.</p>}
          {attempt && !published?.assessment && <section className={`feedback ${attempt.correct ? 'correct' : 'incorrect'}`}>
            <h2>{attempt.correct ? <Check size={19} aria-hidden="true" /> : <CircleX size={19} aria-hidden="true" />}{attempt.correct ? 'Correct!' : 'Not quite'}</h2>
            <Explanation question={question} />
            {!studioPreview && <AnswerReward sessionId={session.id} attempt={attempt} />}
            {!local && !published && <Link className="text-link" to={topicPath(question)}>More practice in this topic</Link>}
          </section>}
          {hint && !attempt && <p className="hint-box">{question.hint}</p>}
        </div>
        {error && <p className="error-text" role="alert">{error}</p>}
        {!local && !published && evidenceEnabled && signedIn && <button className="button quiet" type="button" onClick={() => setReport(true)}>Report question</button>}
        <div className="quiz-actions">
          <div className="toolbar">
            {question.hint && !attempt && !published && <button className="button quiet" aria-expanded={hint} onClick={() => {
              if (!local) play('click')
              if (!local && !published && !hintUsed.current) {
                hintUsed.current = true
                void recordHintOpened(session.id, question.id).catch(() => {})
              }
              setHint(!hint)
            }}><Lightbulb size={17} aria-hidden="true" /> Hint</button>}
            {!local && !published && <button className="button quiet" aria-pressed={saved} aria-busy={bookmarkBusy} disabled={bookmarkBusy} onClick={() => void bookmark()}><Bookmark size={17} aria-hidden="true" fill={saved ? 'currentColor' : 'none'} /> {bookmarkBusy ? 'Saving…' : saved ? 'Saved' : 'Save'}</button>}
            <span className="accessible-text" role="status">{bookmarkNotice}</span>
          </div>
          <button className="button primary" disabled={pending || (!attempt && !selected.length && !(expired && published?.finish))}
            onClick={() => { if (expired && published?.finish) setFinish(true); else void (attempt ? continueQuiz() : answer(selected)) }}>
            {pending ? 'Saving…' : expired && published?.finish ? 'Submit assessment' : !attempt ? published?.assessment ? 'Save answer' : 'Check answer' : last ? 'See results' : 'Continue'} <ArrowRight size={18} aria-hidden="true" />
          </button>
        </div>
        {published?.assessment && !expired && <button className="button quiet" disabled={pending} onClick={() => setFinish(true)}>Submit assessment early</button>}
        {!local && !published && question.language === 'c' && <Suspense fallback={null}><AssistancePanel question={question} attempt={attempt}
          seen={recent ?? []} onHint={() => {
            if (hintUsed.current) return
            hintUsed.current = true
            void recordHintOpened(session.id, question.id).catch(() => {})
          }} /></Suspense>}
      </section>
      <aside className="quiz-map" aria-label="Question map">
        <button className="quiz-map-toggle" type="button" aria-expanded={mapOpen} aria-controls="question-map" onClick={() => setMapOpen(value => !value)}>
          Question map <span className="mono-figure">{session.index + 1}/{session.questionIds.length}</span>
          <ChevronDown size={15} className={mapOpen ? 'is-flipped' : ''} aria-hidden="true" />
        </button>
        <div id="question-map" hidden={!mapOpen}>
          <ol>{session.questionIds.map((id, index) => {
            const answered = session.attempts[index]
            const current = index === session.index
             const state = current ? 'is-current' : answered && !published?.assessment ? (answered.correct ? 'is-correct' : 'is-wrong') : ''
             return <li key={`${id}/${index}`}><span className={`map-cell ${state}`} aria-current={current ? 'step' : undefined}
               aria-label={`Question ${index + 1}${current ? ', current' : answered ? published?.assessment ? ', answered' : answered.correct ? ', correct' : ', incorrect' : ', not answered'}`}>{index + 1}{answered && published?.assessment && <Check size={14} aria-hidden="true" />}</span></li>
          })}</ol>
          <ul className="quiz-map-legend">
            <li><span className="is-current" /> Current</li>
             {published?.assessment ? <li><Check size={14} aria-hidden="true" /> Answered</li> : <><li><span className="is-correct" /> Correct</li><li><span className="is-wrong" /> Incorrect</li></>}
            <li><span /> Not answered</li>
          </ul>
          <p>{timeLeft !== undefined ? 'This quiz is timed. Answers are locked once submitted.' : 'Questions stay in order. Exit to save and resume later.'}</p>
        </div>
      </aside>
    </QuestionLayout>
    {exit && <Modal title={studioPreview ? 'Exit preview?' : 'Leave this quiz?'} close={() => setExit(false)}><p>{studioPreview ? 'Preview answers are temporary.' : 'Your saved answers are here when you return.'}</p><div className="dialog-actions"><button className="button secondary" onClick={() => setExit(false)}>Keep practicing</button>{local
      ? <button className="button primary" onClick={local.leave}>{studioPreview ? 'Exit preview' : 'Save and exit'}</button>
       : <Link className="button primary" to={published ? '/library' : '/practice'} onClick={() => play('click')}>Save and exit</Link>}</div></Modal>}
    {report && <Suspense fallback={<p role="status">Opening report…</p>}><QuestionReport id={question.id} version={question.version} close={() => setReport(false)} /></Suspense>}
    {finish && <Modal title="Submit assessment?" close={() => setFinish(false)}><p>{session.questionIds.length - session.attempts.length} unanswered questions. You cannot change your answers after submission.</p>
      <div className="dialog-actions"><button className="button secondary" onClick={() => setFinish(false)}>Return to assessment</button>
        <button className="button primary" disabled={pending} onClick={() => void submitAssessment()}>Submit assessment</button></div>
    </Modal>}
  </div>
}

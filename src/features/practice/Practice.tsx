import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CheckCircle2, Clock3 } from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Modal } from '../../components/ui'
import { hasCourse, languages, resolveCourse } from '../../data/curriculum'
import { lessonsFor } from '../../data/lesson-index'
import { courseFinalAssessment, coursePracticeSets, courseRevisionSets } from '../../data/practice'
import { useCourse } from '../../stores/course'
import { selectPractice } from '../adaptive/engine/practice'
import { calculateMastery } from '../adaptive/engine/mastery'
import { dayMs, revisionDate, utcDay } from '../adaptive/engine/revision'
import { useLearningModel, type LearningProps } from '../adaptive/use-learning-model'
import { startVerifiedAdaptiveSession, startVerifiedSession } from '../gamification/session'
import { istDate } from '../gamification/engine/time'
import { postponeRevision, startMockTest } from '../../services/database'
import { evidenceEnabled } from '../../services/database/evidence'
import { attemptHistory, difficulties, filterQuestions, modes, questionFormats, sessionLabel, spreadTopics, topicTitle } from './engine'
import { useQuestionInventory } from '../shared/use-question-inventory'

export default function Practice(props: LearningProps & { saved: Set<string> }) {
  const { language, topic } = useParams()
  const [params] = useSearchParams()
  const selected = useCourse(state => state.course)
  const select = useCourse(state => state.select)
  const course = resolveCourse(language ?? selected)
  useEffect(() => { if (language && hasCourse(language)) select(language) }, [language, select])
  const scope = course.topics.some(item => item.id === topic) ? topic! : ''
  const requested = params.get('mode')
  const mode = requested === 'daily' ? 'daily' : modes.find(item => item.id === requested)?.id ?? 'topic'
  return <PracticePlanner key={`${course.id}/${scope}/${mode}/${params.get('status')}`} {...props} language={course.id}
    scope={scope} mode={mode} initialStatus={params.get('status') === 'bookmarked' ? 'bookmarked' : 'all'}
    archived={params.has('archived')} />
}

function PracticePlanner({ sessions, lessons, language, saved, scope, mode, initialStatus, archived }: LearningProps & {
  saved: Set<string>; scope: string; mode: typeof modes[number]['id'] | 'daily'; initialStatus: string; archived: boolean
}) {
  const navigate = useNavigate()
  const select = useCourse(state => state.select)
  const { course, bank, model, failed } = useLearningModel({ sessions, lessons, language })
  const [size, setSize] = useState(mode === 'daily' || mode === 'quick' ? 5 : 10)
  const [difficulty, setDifficulty] = useState('mixed')
  const [format, setFormat] = useState('all')
  const [status, setStatus] = useState(initialStatus)
  const [minutes, setMinutes] = useState<10 | 20 | 30 | null>(null)
  const [confirm, setConfirm] = useState<(() => void)>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const working = useRef(false)
  const inventory = useQuestionInventory()
  const history = useMemo(() => attemptHistory(sessions), [sessions])
  const available = useMemo(() => filterQuestions(bank ?? [], { topic: scope, difficulty, format, status, saved, latest: history.latest }),
    [bank, scope, difficulty, format, status, saved, history])
  const firstEvidence = model && calculateMastery(model.evidence, course.topics.map(topic => topic.id), 'topic')
  const unfinished = sessions.filter(session => session.status === 'active')
  const active = unfinished[0]
  const due = mode === 'revision' ? model?.revision.filter(item => item.status !== 'upcoming') ?? [] : []
  const adaptive = mode === 'mixed' || mode === 'revision' || mode === 'mistakes'
  const plan = adaptive && model ? selectPractice({ ...model, mode, bank: available, size, quizFirst: true }) : undefined
  const today = istDate()
  const ordered = [...available].sort((a, b) => {
    if (mode === 'daily') {
      const tried = (id: string) => istDate(history.latest.get(id)?.at ?? 0) === today
      const delta = Number(tried(a.id)) - Number(tried(b.id))
      if (delta) return delta
    }
    return Number(history.latest.has(a.id)) - Number(history.latest.has(b.id))
  })
  const planned = adaptive ? plan?.questions ?? [] : !scope && mode !== 'daily' ? spreadTopics(ordered, size) : ordered.slice(0, size)
  const path = (nextLanguage = course.id, nextTopic = scope, nextMode = mode) =>
    `/practice/${nextLanguage}${nextTopic ? `/${nextTopic}` : ''}${nextMode === 'topic' ? '' : `?mode=${nextMode}`}`
  async function run(job: () => Promise<{ id: string }>) {
    if (working.current) return
    working.current = true
    setBusy(true)
    setError('')
    try { navigate(`/quiz/${(await job()).id}`) }
    catch { setError('Could not start this quiz. Please try again.') }
    finally { working.current = false; setBusy(false) }
  }
  function start(job: () => Promise<{ id: string }>) {
    if (active) setConfirm(() => () => void run(job))
    else void run(job)
  }
  function startPlan() {
    const ids = planned.map(question => question.id)
    if (mode === 'mock') return start(() => startMockTest(course.id, ids, minutes))
    if (plan) return start(() => startVerifiedAdaptiveSession(ids, plan.mode, course.id))
    const sameTopic = planned.every(question => question.topic === planned[0]?.topic)
    if (sameTopic) return start(() => startVerifiedSession(course.id, planned[0].topic, ids, 'review'))
    start(() => startVerifiedAdaptiveSession(ids, 'mixed', course.id))
  }
  const sets = bank ? coursePracticeSets(course.id, scope, bank, lessonsFor(course.id)) : []
  const revisionSets = courseRevisionSets(course.id)
  const assessment = courseFinalAssessment(course.id)
  const formatPool = bank?.filter(question => !scope || question.topic === scope) ?? []
  const supportedFormats = Object.entries(questionFormats).filter(([type]) => formatPool.some(question => question.type === type))
  const quickEntry = mode === 'quick' || mode === 'daily'
  const fields = <div className="practice-fields">
    <label>Practice mode<select value={mode} onChange={event => navigate(path(course.id, scope, event.target.value as typeof mode))}>
      {modes.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}<option value="daily">Daily Challenge</option>
    </select></label>
    <label>Topic<select value={scope} onChange={event => navigate(path(course.id, event.target.value))}>
      <option value="">All topics</option>{course.topics.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
    </select></label>
    {mode !== 'daily' && <label>Questions<select value={size} onChange={event => setSize(Number(event.target.value))}>
      {[5, 10, 15, 20].map(count => <option key={count} value={count}>{count}</option>)}
    </select></label>}
    <label>Difficulty<select value={difficulty} onChange={event => setDifficulty(event.target.value)}>
      <option value="mixed">Mixed</option>{difficulties.filter(level => formatPool.some(question => question.difficulty === level))
        .map(level => <option key={level} value={level}>{level[0].toUpperCase() + level.slice(1)}</option>)}
    </select></label>
    <label>Question format<select value={format} onChange={event => setFormat(event.target.value)}>
      <option value="all">All formats</option>{supportedFormats.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
    </select></label>
    <label>Practice status<select value={status} onChange={event => setStatus(event.target.value)}>
      <option value="all">All questions</option><option value="unattempted">Unattempted</option>
      <option value="incorrect">Previously incorrect</option><option value="bookmarked">Bookmarked</option>
    </select></label>
    {mode === 'mock' && <label>Time limit<select value={minutes ?? ''} onChange={event => setMinutes(Number(event.target.value) as typeof minutes || null)}>
      <option value="">Untimed</option>{[10, 20, 30].map(value => <option key={value} value={value}>{value} minutes</option>)}
    </select></label>}
  </div>
  return <div className="practice-page page-enter">
    <header className="page-heading"><div><h1>Practice</h1><p>Choose what to work on, or jump into a short quiz.</p></div>
      <Link className="button secondary" to="/library">Published quizzes <ArrowRight size={16} /></Link></header>
    {archived && <p className="panel" role="status">That lesson has been archived. Choose a language or topic to practice below.</p>}
    <nav className="course-filter" aria-label="Programming language">
      {languages.map(item => <Link className="button secondary" aria-current={item.id === course.id ? 'page' : undefined}
        key={item.id} to={path(item.id, '')} onClick={() => select(item.id)}>{item.name}</Link>)}
    </nav>
    {active && <div className="panel practice-resume"><div><strong>Unfinished quiz</strong><p>{resolveCourse(active.language).name} · {sessionLabel(active)} · {active.assessment ? Object.keys(active.assessment.picks).length : active.attempts.length}/{active.questionIds.length} answered</p></div>
      <Link className="button secondary" to={`/quiz/${active.id}`}>Resume Quiz</Link></div>}
    {unfinished.length > 1 && <details className="panel"><summary>Other unfinished quizzes ({unfinished.length - 1})</summary>
      <ul className="data-list">{unfinished.slice(1).map(session => <li key={session.id}>
        <span className="grow">{resolveCourse(session.language).name} · {topicTitle(session.language, session.topic) ?? sessionLabel(session)}</span>
        <Link className="button secondary" to={`/quiz/${session.id}`}>Resume</Link>
      </li>)}</ul></details>}
    <section className="panel practice-config" aria-labelledby="quiz-config">
      <div><h2 id="quiz-config">{mode === 'daily' ? 'Daily Challenge' : modes.find(item => item.id === mode)?.title}</h2>
        <p>{mode === 'daily' ? 'Attempt five distinct questions and get at least one right. Verified activity counts toward your existing daily goal.' : modes.find(item => item.id === mode)?.description}</p></div>
      {!quickEntry && fields}
      <p role="status">{failed ? 'Practice history could not be loaded.' : !bank || (adaptive && !model) ? 'Loading questions…' :
        mode === 'revision' && !due.length ? 'No revision is due. The next due questions will appear here.' :
          `${adaptive ? planned.length : available.length} available · ${planned.length} of ${size} requested questions in this quiz.`}</p>
      {mode === 'mock' ? <p className="muted">Practice only · no verified XP. A timer keeps running if you leave.</p> :
        <p className="muted">Practice works offline. Competitive XP requires a server-issued session{!evidenceEnabled ? '; extended evidence sync is unavailable in this build' : ''}.</p>}
      <div><button className="button primary" disabled={busy || !planned.length} onClick={startPlan}>
        {busy ? 'Opening quiz…' : mode === 'daily' ? 'Start Challenge' : mode === 'mock' ? 'Start Mock Test' : 'Start Practice'} <ArrowRight size={17} />
      </button></div>
      {quickEntry && <details className="quick-configuration"><summary>Customize quiz</summary>{fields}</details>}
    </section>
    {mode === 'revision' && Boolean(model?.revision.length) && <section className="panel">
      <h2>Revision schedule</h2><p>Due dates use UTC.</p>
      <ul className="reading-practice">{model?.revision.map(item => <li className="revision-row" key={item.id}>
        <span>{item.latest.question.question}<small>{revisionDate(item.dueAt)} UTC · {item.status}</small></span>
        {item.status !== 'upcoming' && <button className="button secondary" onClick={() => {
          const until = (Math.max(utcDay(Date.now()), utcDay(item.dueAt)) + 1) * dayMs
          void postponeRevision({ questionId: item.id, sessionId: item.latest.sessionId, attemptAt: item.latest.at, until })
            .catch(() => setError('Could not postpone the question.'))
        }}>Postpone one day</button>}
      </li>)}</ul>
    </section>}
    {bank && <section aria-labelledby="topics-heading"><h2 id="topics-heading">Topics in {course.name}</h2>
      <div className="practice-grid">{course.topics.map(item => {
        const questions = bank.filter(question => question.topic === item.id)
        const attempted = questions.filter(question => history.first.has(question.id))
        const correct = attempted.filter(question => history.first.get(question.id)?.correct).length
        const mastery = firstEvidence?.find(entry => entry.id === item.id)?.score
        const inQuizzes = inventory?.published.byTopic[`${course.id}:${item.id}`] ?? 0
        return <article className="panel topic-practice-card" key={item.id}>
          <h3>{item.title}</h3><p>{item.description}</p>
          <p className="mono-figure">{questions.length} practice questions{inQuizzes ? ` · ${inQuizzes} in published quizzes` : ''} · {attempted.length} attempted</p>
          <p className="muted">{difficulties.map(level => `${questions.filter(q => q.difficulty === level).length} ${level}`).join(' · ')}</p>
          <p className="muted">{attempted.length ? `${Math.round(100 * correct / attempted.length)}% first-answer accuracy` : 'No answers yet'}
            {mastery != null && ` · ${Math.floor(100 * mastery)}% estimated mastery`}</p>
          <Link className="button secondary" to={path(course.id, item.id, 'topic')} onClick={() => window.scrollTo(0, 0)}>
            Practice {item.title} <ArrowRight size={15} /></Link>
        </article>
      })}</div>
    </section>}
    {(sets.length > 0 || revisionSets.length > 0 || assessment) && <details className="panel">
      <summary>{topicTitle(course.id, scope) ? 'Curated sets & assessments' : 'Revision sets & assessments'}</summary>
      <div className="panel-actions">
        {sets.map((set, index) => <button className="button secondary" key={set.key ?? `${set.difficulty}/${index}`} disabled={busy}
          onClick={() => start(() => startVerifiedSession(course.id, scope, set.ids))}>{set.title === 'Core lesson' ? 'Core questions' : set.title} · {set.ids.length}</button>)}
        {revisionSets.map(set => <button className="button secondary" key={set.key} disabled={busy}
          onClick={() => start(() => startVerifiedAdaptiveSession(set.ids, 'revision', course.id))}>{set.title} · {set.ids.length}</button>)}
        {assessment && <><button className="button secondary" disabled={busy}
          onClick={() => start(() => startVerifiedAdaptiveSession(assessment.ids, 'mixed', course.id))}><CheckCircle2 size={16} /> {assessment.title} practice · {assessment.ids.length}</button>
          <button className="button secondary" disabled={busy} onClick={() => start(() => startMockTest(course.id, assessment.ids, minutes))}>
            <Clock3 size={16} /> {assessment.title} mock · {assessment.ids.length}</button></>}
      </div>
    </details>}
    {error && <p role="alert" className="error-text">{error}</p>}
    {confirm && <Modal title="Start another quiz?" close={() => setConfirm(undefined)}>
      <p>Your unfinished quiz will stay saved. You can resume it from Practice or Progress.</p>
      <div className="dialog-actions"><button className="button secondary" onClick={() => setConfirm(undefined)}>Cancel</button>
        <button className="button primary" onClick={() => { setConfirm(undefined); confirm() }}>Start new quiz</button></div>
    </Modal>}
  </div>
}

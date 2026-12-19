import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CalendarDays, BookOpen, History, Library } from 'lucide-react'
import {
  assignPublishedQuiz, availableDailies, loadPublishedCatalogue, publishedQuizzes,
  type DailyAssignment, type PublishedCatalogue, type PublishedQuiz,
} from '../../services/content'
import { startQuizSession, workspaceDatabase } from '../../services/database'
import { workspaceScope } from '../../services/database/workspace'
import { resolveCourse } from '../../data/curriculum'
import type { Session } from '../quiz/engine'
import { Modal } from '../../components/ui'
import { Illustration } from '../../components/Illustration'
import './library.css'

const INITIAL_VISIBLE = 8
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const zoneAliases: Record<string, string> = { 'Asia/Kolkata': 'IST', 'Asia/Calcutta': 'IST' }

const quizKey = (quiz: { id: string; version: number }) => `${quiz.id}@${quiz.version}`
const courseName = (language: string) => resolveCourse(language).name
/** Studio titles can repeat the section name and carry version noise. */
const displayTitle = (title: string) => title
  .replace(/^daily\s*quiz[\s:·-]+/i, '')
  .replace(/\s*[·-]\s*v\d+$/i, '')
  .trim() || title
/** Lesson titles sometimes carry their own number; the picker already adds one. */
const lessonTitle = (title: string) => title.replace(/^\d{1,2}\s*[·.:-]\s*/, '').trim() || title

/** The server date is already local to its timezone: never convert or shift it. */
function friendlyDate(date: string, timezone: string) {
  const [year, month, day] = date.split('-').map(Number)
  if (!year || !month || !day) return `${date} · ${timezone}`
  let zone = zoneAliases[timezone] ?? timezone
  try {
    if (!zoneAliases[timezone]) {
      const parts = new Intl.DateTimeFormat('en', { timeZone: timezone, timeZoneName: 'short' })
        .formatToParts(new Date(Date.UTC(year, month - 1, day, 12)))
      const short = parts.find(part => part.type === 'timeZoneName')?.value
      if (short) zone = short
    }
  } catch { /* keep the IANA name when the runtime does not know the zone */ }
  return `${day} ${months[month - 1]} ${year} · ${zone}`
}

interface CatalogLesson {
  id: string
  title: string
  data: { language: string; topic: string; explanation: string; example: string; output: string; syntax: string; takeaway: string }
}

export default function PublishedLibrary({ sessions }: { sessions: Session[] }) {
  const [catalogue, setCatalogue] = useState<PublishedCatalogue>()
  const [refreshing, setRefreshing] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<{ quiz: PublishedQuiz; daily?: DailyAssignment }>()
  const [expandedLesson, setExpandedLesson] = useState('')
  const [params, setParams] = useSearchParams()
  const request = useRef(false)
  const navigate = useNavigate()
  const dailyRef = useRef<HTMLElement>(null)
  const courseRef = useRef<HTMLElement>(null)
  const quizzesRef = useRef<HTMLElement>(null)
  const attemptsRef = useRef<HTMLElement>(null)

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

  // One pass over the local sessions builds the resume and completion indexes.
  const attempts = useMemo(() => {
    const active = new Map<string, Session>()
    const completed = new Map<string, Session>()
    for (const session of sessions) {
      if (!session.quiz) continue
      const key = quizKey(session.quiz)
      if (session.status === 'active') active.set(key, session)
      else if (session.status === 'complete') completed.set(key, session)
    }
    return { active, completed }
  }, [sessions])

  const all = catalogue ? publishedQuizzes(catalogue) : []
  const courseTitles = new Map((catalogue?.documents ?? []).flatMap(row => row.document.kind === 'language'
    ? [[row.id, row.document.title] as const] : []))
  /** Registry name, unless Studio published a display title for the course. */
  const courseLabel = (language: string) => courseTitles.get(language) ?? courseName(language)
  const lessons = useMemo<CatalogLesson[]>(() => (catalogue?.documents ?? []).flatMap(({ document }) =>
    document.kind === 'lesson' && document.id.startsWith('java-lesson-') && document.data.language === 'java'
      ? [{ id: document.id, title: document.title, data: document.data as CatalogLesson['data'] }] : [])
    .sort((a, b) => a.id.localeCompare(b.id)), [catalogue])
  const requested = params.get('lesson') ?? ''
  const lesson = lessons.find(item => item.id === requested) ?? lessons[0]
  const lessonIndex = lesson ? lessons.indexOf(lesson) : -1

  // Reconcile the URL only after the catalogue is loaded; a requested lesson is
  // never overwritten while loading.
  useEffect(() => {
    if (!lessons.length) return
    if (requested && lessons.some(item => item.id === requested)) return
    setParams(current => {
      const next = new URLSearchParams(current)
      next.set('lesson', lessons[0].id)
      return next
    }, { replace: true })
  }, [lessons, requested, setParams])

  const javaQuizzes = all.filter(quiz => quiz.id.startsWith('java-start-'))
  const lessonQuizzes = javaQuizzes
    .filter(quiz => quiz.data.lessonId === lesson?.id)
    .sort((a, b) => a.id.localeCompare(b.id))
  const otherQuizzes = all.filter(quiz => !quiz.id.startsWith('java-start-') || !lessons.some(item => item.id === quiz.data.lessonId))
  const dailies = catalogue ? availableDailies(catalogue) : []
  const dailyKeys = new Set(dailies.map(daily => quizKey(daily.quiz)))
  const regular = otherQuizzes.filter(quiz => !dailyKeys.has(quizKey(quiz)))
  const dailyGroups = (() => {
    const groups = new Map<string, { date: string; timezone: string; items: DailyAssignment[] }>()
    for (const daily of dailies) {
      const key = `${daily.date}/${daily.timezone}`
      const group = groups.get(key) ?? { date: daily.date, timezone: daily.timezone, items: [] }
      group.items.push(daily)
      groups.set(key, group)
    }
    return [...groups.values()]
  })()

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

  function launch(quiz: PublishedQuiz, daily?: DailyAssignment) {
    const active = attempts.active.get(quizKey(quiz))
    if (active) { navigate(`/quiz/${active.id}`); return }
    if (sessions.some(session => session.status === 'active')) setConfirm({ quiz, daily })
    else void start(quiz, daily)
  }

  function jump(target: HTMLElement | null) {
    target?.scrollIntoView({ block: 'start', behavior: 'smooth' })
    target?.focus({ preventScroll: true })
  }

  function selectLesson(id: string) {
    setExpandedLesson('')
    setParams(current => {
      const next = new URLSearchParams(current)
      next.set('lesson', id)
      return next
    })
  }

  const activeSession = [...attempts.active.values()][0]
  const expanded = expandedLesson === lesson?.id
  const visibleQuizzes = expanded ? lessonQuizzes : lessonQuizzes.slice(0, INITIAL_VISIBLE)
  const completedInLesson = lessonQuizzes.filter(quiz => attempts.completed.has(quizKey(quiz))).length
  const resumeQuiz = lessonQuizzes.map(quiz => attempts.active.get(quizKey(quiz))).find(Boolean)
  const nextQuiz = lessonQuizzes.find(quiz => !attempts.completed.has(quizKey(quiz)) && !attempts.active.has(quizKey(quiz)))
  const gridId = lesson ? `lesson-quizzes-${lesson.id}` : 'lesson-quizzes'

  const dailyAction = (daily: DailyAssignment) => {
    const active = attempts.active.get(quizKey(daily.quiz))
    const completed = attempts.completed.get(quizKey(daily.quiz))
    const name = displayTitle(daily.quiz.title)
    return <div className="daily-actions">
      <span className={`library-state ${active ? 'is-active' : completed ? 'is-complete' : 'is-new'}`}>
        {active ? 'In progress' : completed ? 'Completed' : 'New'}
      </span>
      {active ? <Link className="button primary" to={`/quiz/${active.id}`} aria-label={`Resume ${name}`}>Resume</Link>
        : completed ? <>
          <Link className="button primary" to={`/results/${completed.id}`} aria-label={`View results for ${name}`}>Review results</Link>
          <button type="button" className="button secondary" disabled={busy} onClick={() => launch(daily.quiz, daily)} aria-label={`Retry ${name}`}>Retry</button>
        </>
          : <button type="button" className="button primary" disabled={busy} onClick={() => launch(daily.quiz, daily)} aria-label={`Start ${name}`}>Start</button>}
    </div>
  }

  return <div className="roadmap library-page">
    <header className="page-heading with-art">
      <div><Link className="text-link" to="/practice">Back to Practice</Link>
        <h1>Quiz library</h1><p>Daily quizzes, Java exercises and every practice set in one place.</p></div>
      <Illustration name="books" size={96} className="library-art" />
    </header>

    <nav className="library-jump" aria-label="Library sections">
      <button type="button" className="mode-chip" onClick={() => jump(dailyRef.current)}><CalendarDays size={15} aria-hidden="true" /> Daily quiz</button>
      <button type="button" className="mode-chip" onClick={() => jump(courseRef.current)}><BookOpen size={15} aria-hidden="true" /> Course practice</button>
      <button type="button" className="mode-chip" onClick={() => jump(quizzesRef.current)}><Library size={15} aria-hidden="true" /> Other quizzes</button>
      <button type="button" className="mode-chip" onClick={() => jump(attemptsRef.current)}><History size={15} aria-hidden="true" /> My attempts</button>
    </nav>

    {activeSession && <section className="library-resume" aria-label="Quiz in progress">
      <div><span className="eyebrow">In progress</span><strong>{displayTitle(activeSession.quiz?.title ?? 'Quiz')}</strong>
        <small>{activeSession.attempts.length} of {activeSession.questionIds.length} answered</small></div>
      <Link className="button primary" to={`/quiz/${activeSession.id}`}>Resume</Link>
    </section>}

    {/* Reserved status line: background refreshes must not shift the content. */}
    <div className="library-status" role="status" aria-live="polite">
      {refreshing ? 'Checking for published content…'
        : catalogue?.source === 'cache' ? 'Showing the last downloaded catalogue.'
          : catalogue?.error ? 'Could not refresh the published library. Showing what is saved.' : ''}
    </div>
    {error && <p role="alert" className="error-text">{error}</p>}

    <section ref={dailyRef} id="library-daily" className="library-section" tabIndex={-1} aria-labelledby="daily-title">
      <div className="library-section-head"><h2 id="daily-title">Daily Quiz</h2>
        {dailies.length > 0 && <span className="library-count">{dailies.length} available</span>}</div>
      <p className="muted section-subtitle">One quiz per course, released on its scheduled date.</p>
      {dailyGroups.map(group => <div key={`${group.date}/${group.timezone}`} className="daily-group">
        <p className="daily-date">{friendlyDate(group.date, group.timezone)}</p>
        <div className="daily-grid">{group.items.map(daily => <article key={daily.id} className="daily-card">
          <span className="course-label">{courseLabel(daily.quiz.data.language)}</span>
          <h3>{displayTitle(daily.title)}</h3>
          <p className="daily-meta">{daily.quiz.data.questions.length} questions · {daily.quiz.data.difficulty}</p>
          {dailyAction(daily)}
        </article>)}</div>
      </div>)}
      {!dailies.length && (catalogue || !refreshing) && <p className="muted">{catalogue?.source === 'cache' || catalogue?.error
        ? 'Connect to check the current daily quiz.'
        : 'No daily quiz is available today.'}</p>}
    </section>

    {!dailies.length && !lesson && !regular.length && !javaQuizzes.length && (catalogue || !refreshing) && <p className="muted">No quizzes are currently published.</p>}

    {lesson && <section ref={courseRef} id="library-course" className="library-section" tabIndex={-1} aria-labelledby="java-title">
      <div className="library-section-head">
        <div><h2 id="java-title">{courseLabel('java')}</h2>
          <p className="muted">Starter course · {lessons.length} lessons · {javaQuizzes.length} exercises</p></div>
      </div>
      <div className="lesson-picker-row">
        <div className="lesson-picker">
          <label htmlFor="lesson-select">Choose a lesson</label>
          <select id="lesson-select" value={lesson.id} onChange={event => selectLesson(event.target.value)}>
            {lessons.map((item, index) => <option key={item.id} value={item.id}>
              {`Lesson ${String(index + 1).padStart(2, '0')} · ${lessonTitle(item.title)}`}
            </option>)}
          </select>
        </div>
        <div className="lesson-stepper" role="group" aria-label="Lesson navigation">
          <button type="button" className="icon-button" aria-label="Previous lesson" disabled={lessonIndex <= 0}
            onClick={() => selectLesson(lessons[lessonIndex - 1].id)}><ChevronLeft size={18} aria-hidden="true" /></button>
          <span className="muted">{lessonIndex + 1} / {lessons.length}</span>
          <button type="button" className="icon-button" aria-label="Next lesson" disabled={lessonIndex >= lessons.length - 1}
            onClick={() => selectLesson(lessons[lessonIndex + 1].id)}><ChevronRight size={18} aria-hidden="true" /></button>
        </div>
      </div>
      <h3 className="lesson-title">{lessonTitle(lesson.title)}</h3>
      <p className="lesson-explanation">{lesson.data.explanation}</p>
      <details className="worked-example">
        <summary>Worked example</summary>
        <pre className="example-code" tabIndex={0} aria-label="Example Java code">{lesson.data.example}</pre>
        <div className="example-output">
          <h4>Output</h4>
          <pre tabIndex={0} aria-label="Example output">{lesson.data.output}</pre>
        </div>
      </details>
      <div className="lesson-practice-head">
        <h3>Practice</h3>
        <span className="library-count">{completedInLesson} of {lessonQuizzes.length} completed</span>
      </div>
      {lessonQuizzes.length > 0 ? <>
        <div className="lesson-actions">
          {resumeQuiz ? <Link className="button primary" to={`/quiz/${resumeQuiz.id}`}>Resume quiz</Link>
            : nextQuiz ? <button type="button" className="button primary" disabled={busy} onClick={() => launch(nextQuiz)}>Next quiz</button>
              : <button type="button" className="button secondary" disabled={busy} onClick={() => launch(lessonQuizzes[0])}>Practice again</button>}
        </div>
        <div id={gridId} className="lesson-quiz-grid">
          {visibleQuizzes.map(quiz => {
            const key = quizKey(quiz)
            const active = attempts.active.get(key)
            const done = attempts.completed.get(key)
            const number = lessonQuizzes.indexOf(quiz) + 1
            return <button type="button" key={quiz.id}
              className={`lesson-quiz${done ? ' is-done' : active ? ' is-active' : ''}`}
              disabled={busy}
              aria-label={`Quiz ${String(number).padStart(2, '0')} of ${lessonQuizzes.length}: ${done ? 'completed, review or retry' : active ? 'resume' : 'start'}`}
              onClick={() => active ? navigate(`/quiz/${active.id}`) : launch(quiz)}>
              <span>Quiz {String(number).padStart(2, '0')}</span>
              {done ? <span className="quiz-state"><Check size={13} aria-hidden="true" /> Done</span> : active ? <span className="quiz-state">Resume</span> : null}
            </button>
          })}
        </div>
        {lessonQuizzes.length > INITIAL_VISIBLE && <button type="button" className="button quiet show-all" aria-expanded={expanded} aria-controls={gridId}
          onClick={() => setExpandedLesson(expanded ? '' : lesson.id)}>
          {expanded ? <>Show fewer <ChevronUp size={16} aria-hidden="true" /></> : <>Show all ({lessonQuizzes.length}) <ChevronDown size={16} aria-hidden="true" /></>}
        </button>}
      </> : <p className="muted">No exercises are available for this lesson yet.</p>}
    </section>}

    {regular.length > 0 && <section ref={quizzesRef} id="library-quizzes" className="library-section" tabIndex={-1} aria-labelledby="published-quizzes">
      <div className="library-section-head"><h2 id="published-quizzes">Other quizzes</h2><span className="library-count">{regular.length}</span></div>
      <div className="quiz-list">{regular.map(quiz => {
        const active = attempts.active.get(quizKey(quiz))
        const done = attempts.completed.get(quizKey(quiz))
        return <article className="card reading-card library-quiz" key={quiz.id}>
          <div className="library-quiz-meta">
            <span className="course-label">{courseLabel(quiz.data.language)}</span>
            <span className="difficulty-chip">{quiz.data.difficulty}</span>
            <span className="muted">{quiz.data.questions.length} {quiz.data.questions.length === 1 ? 'question' : 'questions'}</span>
            <span className={`library-state ${active ? 'is-active' : done ? 'is-complete' : 'is-new'}`}>{active ? 'In progress' : done ? 'Completed' : 'New'}</span>
          </div>
          <h3>{displayTitle(quiz.title)}</h3>
          <p className="muted">{quiz.data.description}</p>
          <div className="library-quiz-actions">
            {active ? <Link className="button primary" to={`/quiz/${active.id}`} aria-label={`Resume ${displayTitle(quiz.title)}`}>Resume</Link>
              : done ? <Link className="button primary" to={`/results/${done.id}`} aria-label={`View results for ${displayTitle(quiz.title)}`}>Review results</Link>
                : <button type="button" className="button primary" disabled={busy} onClick={() => launch(quiz)} aria-label={`Start ${displayTitle(quiz.title)}`}>Start</button>}
            {done && !active && <button type="button" className="button secondary" disabled={busy} onClick={() => launch(quiz)} aria-label={`Retry ${displayTitle(quiz.title)}`}>Retry</button>}
          </div>
        </article>
      })}</div>
    </section>}

    <section ref={attemptsRef} id="library-attempts" className="library-section" tabIndex={-1} aria-labelledby="runs-title">
      <div className="library-section-head"><h2 id="runs-title">My attempts</h2></div>
      {sessions.some(session => session.kind === 'quiz') ? <ul className="attempt-list">
        {sessions.filter(session => session.quiz).map(session => <li key={session.id}>
          <span className="attempt-title">{displayTitle(session.quiz?.title ?? 'Quiz')}</span>
          <span className={`status-badge ${session.status === 'complete' ? 'ok' : 'accent'}`}>{session.status === 'active' ? 'In progress' : 'Completed'}</span>
          <Link className="text-link" to={`/${session.status === 'active' ? 'quiz' : 'results'}/${session.id}`}
            aria-label={`${session.status === 'active' ? 'Your attempt' : 'Your results'}: ${displayTitle(session.quiz?.title ?? 'Quiz')}`}>
            {session.status === 'active' ? 'Resume' : 'View results'}
          </Link>
        </li>)}
      </ul> : <p className="muted">No published quizzes attempted yet.</p>}
    </section>

    {confirm && <Modal title="Start another quiz?" close={() => setConfirm(undefined)}><p>Your unfinished quiz will stay saved.</p>
      <div className="dialog-actions"><button className="button secondary" onClick={() => setConfirm(undefined)}>Cancel</button>
        <button className="button primary" onClick={() => { setConfirm(undefined); void start(confirm.quiz, confirm.daily) }}>Start new quiz</button></div>
    </Modal>}
  </div>
}

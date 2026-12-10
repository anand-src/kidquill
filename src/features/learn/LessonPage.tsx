import { ArrowLeft, ArrowRight, BookOpen, Check } from 'lucide-react'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { LessonBody } from './LessonBody'
import { ProgressBar } from '../../components/ui'
import { languages } from '../../data/curriculum'
import { cLessons, lessonPath, type LessonId } from '../../data/lesson-index'
import { practiceSets } from '../../data/practice'
import type { Question } from '../../data/schema'
import { play } from '../../services/audio'
import { recordLessonVisit, setLessonObjective, type LessonProgress } from '../../services/database'
import { lessons } from './content/c'

const AssistancePanel = lazy(() => import('../assistance/AssistancePanel'))

export default function LessonPage({ progress }: { progress: LessonProgress[] }) {
  const { lessonId } = useParams()
  const position = cLessons.findIndex(lesson => lesson.id === lessonId)
  if (position < 0) return <section className="card empty"><h1>Lesson unavailable</h1><Link className="button secondary" to="/learn/c">Back to roadmap</Link></section>
  const entry = cLessons[position]
  return <Reading key={entry.id} id={entry.id} position={position} progress={progress.find(item => item.lessonId === entry.id)} all={progress} />
}

function Reading({ id, position, progress, all }: { id: LessonId; position: number; progress?: LessonProgress; all: LessonProgress[] }) {
  const entry = cLessons[position]
  const lesson = lessons[id]
  const heading = useRef<HTMLHeadingElement>(null)
  const [bank, setBank] = useState<Question[]>()
  const [bankError, setBankError] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const objectiveIds = new Set(progress?.objectiveIds)
  const done = new Set(all.filter(item => item.completedAt !== null).map(item => item.lessonId))
  const previous = cLessons[position - 1]
  const next = cLessons[position + 1]
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    let mounted = true
    void recordLessonVisit(id).catch(() => { if (mounted) setError('Could not save your reading history on this device.') })
    void languages[0].load().then(questions => { if (mounted) setBank(questions) })
      .catch(() => { if (mounted) setBankError(true) })
    return () => { mounted = false }
  }, [id])

  async function toggleObjective(objectiveId: string, checked: boolean) {
    setSaving(true)
    setError('')
    try {
      await setLessonObjective(id, objectiveId, checked, lesson.objectives.length)
      play('select')
    } catch { setError('Could not save your objectives. Please try again.') }
    finally { setSaving(false) }
  }

  const [panels, setPanels] = useState(() => {
    try { return window.localStorage.getItem('kidquill.lesson-panels') !== 'hidden' } catch { return true }
  })
  function togglePanels() {
    setPanels(value => {
      try { window.localStorage.setItem('kidquill.lesson-panels', value ? 'hidden' : 'shown') } catch { /* local preference only */ }
      return !value
    })
  }
  return <div className={`lesson-workspace page-enter${panels ? '' : ' panels-hidden'}`}>
    <nav className="lesson-index" aria-label="Lesson index" hidden={!panels}>
      <h2>Lessons</h2>
      <ol>{cLessons.map((item, index) => <li key={item.id} className={item.id === id ? 'is-current' : done.has(item.id) ? 'is-done' : ''}>
        <Link to={lessonPath(item.id)} aria-current={item.id === id ? 'page' : undefined}><span className="mono-figure">{String(index + 1).padStart(2, '0')}</span><span>{item.title}</span>{done.has(item.id) && <Check size={13} aria-label="Complete" />}</Link>
      </li>)}</ol>
    </nav>
    <article className="reading lesson-article">
      <div className="lesson-toolbar">
        <Link className="text-link" to="/learn/c"><ArrowLeft size={17} aria-hidden="true" /> C roadmap</Link>
        <button className="button quiet panel-toggle" type="button" aria-pressed={panels} onClick={togglePanels}>
          {panels ? 'Hide side panels' : 'Show side panels'}
        </button>
      </div>
      <header className="page-heading reading-heading">
        <span className="meta-line">C programming · Lesson {position + 1} of {cLessons.length} · about {entry.minutes} min</span>
        <h1 ref={heading} tabIndex={-1} data-route-focus>{entry.title}</h1>
        <p>{lesson.definition}</p>
      </header>
      <section className="card reading-card" aria-labelledby="lesson-objectives">
        <h2 id="lesson-objectives">Learning objectives</h2>
        <p className="reading-muted">Check an objective when you can explain it in your own words.</p>
        <ul className="objective-list">
          {lesson.objectives.map(objective => <li key={objective.id}>
            <label><input type="checkbox" checked={objectiveIds.has(objective.id)} disabled={saving}
              onChange={event => void toggleObjective(objective.id, event.target.checked)} /> {objective.text}</label>
          </li>)}
        </ul>
        <div className="reading-progress"><ProgressBar label="Lesson objectives" value={objectiveIds.size / lesson.objectives.length * 100} />
          <span>{progress?.completedAt != null ? <><Check size={16} aria-hidden="true" /> Lesson complete</> : `${objectiveIds.size} of ${lesson.objectives.length} checked`}</span>
        </div>
        {error && <p role="alert" className="error-text">{error}</p>}
      </section>
      <LessonBody lesson={lesson} />
      {AssistancePanel && <Suspense fallback={null}><AssistancePanel lessonId={id} /></Suspense>}
      <section className="reading-section" aria-labelledby="lesson-practice">
        <h2 id="lesson-practice">Related practice</h2>
        <p>Open a practice set containing a related question.</p>
        {id === 'structures-files' && <div className="topic-readings">
          <Link className="button primary" to="/learn/c/structures">Practice structures</Link>
          <Link className="button secondary" to="/learn/c/files">Practice file handling</Link>
        </div>}
        {!bank && (bankError ? <p role="alert">Practice questions could not be loaded.</p> : <p role="status">Loading related questions…</p>)}
        <ul className="reading-practice">
          {bank && lesson.questions.map(questionId => {
            const question = bank.find(question => question.id === questionId)
            if (!question) return null
            const set = practiceSets(bank.filter(item => item.topic === question.topic)).find(item => item.ids.includes(questionId))
            if (!set) return null
            return <li key={question.id}><Link className="card list-row" to={`/learn/c/${question.topic}?set=${set.ids[0]}`}>
              <span>{question.question}<small>{set.difficulty} · {set.title}</small></span><ArrowRight size={16} aria-hidden="true" />
            </Link></li>
          })}
        </ul>
      </section>
      <section className="reading-section" aria-labelledby="lesson-sources">
        <h2 id="lesson-sources">References</h2>
        <ul className="reading-list">{lesson.references.map(([title, page]) => <li key={page}><a className="text-link" href={`https://www.w3schools.com/c/${page}`} target="_blank" rel="noreferrer">{title} (W3Schools)</a></li>)}</ul>
      </section>
      <nav aria-label="Lesson navigation" className="reading-nav">
        {previous ? <Link className="button secondary" to={lessonPath(previous.id)}><ArrowLeft size={17} aria-hidden="true" /> Previous: {previous.title}</Link> : <Link className="button secondary" to="/learn/c"><ArrowLeft size={17} aria-hidden="true" /> C roadmap</Link>}
        {next && <Link className="button primary" to={lessonPath(next.id)}>Next: {next.title} <ArrowRight size={17} aria-hidden="true" /></Link>}
      </nav>
    </article>
    <aside className="lesson-tools" aria-label="Lesson tools" hidden={!panels}>
      <section>
        <h2>This lesson</h2>
        <dl className="lesson-tools-list">
          <div><dt>Position</dt><dd>{position + 1} of {cLessons.length}</dd></div>
          <div><dt>Reading time</dt><dd>{entry.minutes} min</dd></div>
          <div><dt>Objectives</dt><dd>{objectiveIds.size} of {lesson.objectives.length}</dd></div>
          <div><dt>Status</dt><dd>{progress?.completedAt != null ? 'Complete' : 'In progress'}</dd></div>
        </dl>
      </section>
      <section>
        <h2>Keep learning</h2>
        <Link className="aside-link" to={`/learn/c/${entry.topic}`}><ArrowRight size={15} aria-hidden="true" /><span className="grow"><strong>Practice this topic</strong><span className="muted">Open the question sets</span></span></Link>
        <Link className="aside-link" to="/learn/c"><BookOpen size={15} aria-hidden="true" /><span className="grow"><strong>Course roadmap</strong><span className="muted">All 14 lessons</span></span></Link>
      </section>
    </aside>
  </div>
}

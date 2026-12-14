import { ArrowRight, ListChecks } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useState } from 'react'
import { summarize } from './metrics'
import { ProgressBar } from '../../components/ui'
import { Illustration } from '../../components/Illustration'
import { useLearningModel, type LearningProps } from '../adaptive/use-learning-model'
import { GuestAccountPrompt } from '../account/GuestAccountPrompt'
import { useCourse } from '../../stores/course'
import { languages, resolveCourse } from '../../data/curriculum'
import { CourseMark } from '../../components/CourseMark'
import { attemptHistory, sessionLabel } from '../practice/engine'
import { useGamification } from '../../stores/gamification'
import { useAccount } from '../../services/cloud/account'

type Lessons = LearningProps['lessons']

export default function Progress({ sessions, lessons }: LearningProps) {
  const selected = useCourse(state => state.course)
  const select = useCourse(state => state.select)
  const course = resolveCourse(selected)
  const [overall, setOverall] = useState(true)
  const user = useAccount(state => state.user)
  const summary = useGamification(state => state.scope === user?.scope ? state.summary : null)
  const courseSessions = overall ? sessions : sessions.filter(session => session.language === course.id)
  const stats = summarize(courseSessions)
  const history = attemptHistory(courseSessions)
  const first = [...history.first.values()]
  const accuracy = first.length ? `${Math.round(100 * first.filter(item => item.correct).length / first.length)}%` : '—'
  const recent = courseSessions.filter(s => s.attempts.length > 0 || s.status === 'active').slice(0, 8)
  const scopedLanguages = overall ? languages : [course]
  return <div className="page-enter">
    <header className="page-heading with-art"><div><h1>Your progress</h1><p>See what you've practiced and where to focus next.</p></div>
      <Illustration name="owl-laptop" size={104} /></header>
    <GuestAccountPrompt />
    {languages.length > 1 && <div className="course-filter" role="group" aria-label="Language filter">
      <button type="button" aria-pressed={overall} onClick={() => setOverall(true)}>Overall</button>
      {languages.map(item => <button key={item.id} type="button" aria-pressed={!overall && item.id === course.id} onClick={() => { select(item.id); setOverall(false) }}>
        <span className={`course-mark mark-${item.id}`} aria-hidden="true"><CourseMark id={item.id} size={16} /></span>{item.name}
      </button>)}
    </div>}
    <div className="stats-grid progress-stats">
      {[
        ['Quizzes completed', courseSessions.filter(session => session.status === 'complete').length],
        ['Unique questions attempted', history.first.size], ['Unique questions answered correctly', history.correct.size],
        ['Overall accuracy', stats.accuracy === null ? '—' : `${stats.accuracy}%`], ['First-attempt accuracy', accuracy], ['Personal practice XP', stats.xp],
      ].map(([label, value]) => <div className="stat" key={label}><div><strong>{value}</strong><small>{label}</small></div></div>)}
    </div>
    {summary && <section className="panel"><h2>Account rewards · all languages</h2>
      <p>{summary.xp} verified lifetime XP · Level {summary.level} · {summary.streak.current}-day current streak · {summary.streak.longest}-day longest streak</p>
      <Link className="button secondary" to="/achievements">Achievements · {summary.achievements.unlocked} unlocked</Link></section>}
    {!recent.length && <section className="card empty"><ListChecks size={26} /><h2>No practice yet</h2><p>Answer your first question to start tracking your progress.</p><Link className="button primary" to="/practice">Start Practice <ArrowRight size={17} /></Link></section>}
    {/* A single next action for the active course; mastery, revision and
        concepts below are scoped per course so Overall stays consistent. */}
    <CourseInsights language={course.id} sessions={sessions} lessons={lessons} />
    <section className="dashboard-section" aria-labelledby="mastery-heading">
      <div className="section-heading"><h2 id="mastery-heading">Estimated topic mastery</h2>
        <p>Uses up to 20 distinct first answers per topic. Five are needed for an estimate. Hint use changes the score; repeated answers do not.</p></div>
      {scopedLanguages.map(item => <CourseMastery key={`mastery-${item.id}`} language={item.id} sessions={sessions} lessons={lessons} />)}
    </section>
    {scopedLanguages.map(item => <CourseConcepts key={`concepts-${item.id}`} language={item.id} sessions={sessions} lessons={lessons} />)}
    {recent.length > 0 && <>
        <section className="dashboard-section"><div className="section-heading"><h2>Recent sessions</h2></div>
          <div className="roadmap">{recent.map(s => <Link className="card topic-row" key={s.id} to={`/${s.status === 'complete' ? 'results' : 'quiz'}/${s.id}`}><span className="topic-copy"><strong>{sessionLabel(s)}</strong><small>{resolveCourse(s.language).name} · {new Date(s.updatedAt).toLocaleDateString()}{s.status === 'complete' && ` · ${s.attempts.filter(a => a.correct).length}/${s.questionIds.length} correct`}</small></span><span className="topic-status">{s.status === 'complete' ? 'Completed' : 'Resume'}</span><ArrowRight size={17} /></Link>)}</div>
        </section>
      </>}
  </div>
}

function useCourseModel(language: string, sessions: LearningProps['sessions'], lessons: Lessons) {
  const course = resolveCourse(language)
  const { model, failed } = useLearningModel({ sessions, lessons, language })
  return { course, model, failed }
}

/** Next actions and weak concepts for one course. */
function CourseInsights({ language, sessions, lessons }: { language: string; sessions: LearningProps['sessions']; lessons: Lessons }) {
  const { course, model, failed } = useCourseModel(language, sessions, lessons)
  if (failed) return <p role="alert">Learning estimates for {course.name} could not be loaded.</p>
  if (!model) return <p role="status">Reading {course.name} learning evidence…</p>
  return <section className="card reading-card adaptive-summary" aria-label={`${course.name} next actions`}>
    <div><h2>Recommended next action · {course.name}</h2><p>Use your first answers to decide where to practice next.</p><Link className="text-link" to={`/practice/${course.id}?mode=mixed`}>Personalized Practice</Link></div>
  </section>
}

/** Topic mastery rows for one course. */
function CourseMastery({ language, sessions, lessons }: { language: string; sessions: LearningProps['sessions']; lessons: Lessons }) {
  const { course, model, failed } = useCourseModel(language, sessions, lessons)
  if (failed || !model) return null
  const topics = course.topics
  const rows = model.topics.filter(item => item.distinct > 0)
  if (!rows.length) return <p className="muted">{course.name}: answer questions to start an estimate.</p>
  return <div className="mastery-group">
    <h3>{course.name}</h3>
    <p className="muted mastery-revision">Revision due · {model.recommendation.due} questions · <Link className="text-link" to={`/practice/${course.id}?mode=revision`}>Open revision</Link></p>
    <div className="roadmap">{rows.map(item => {
      const title = topics.find(topic => topic.id === item.id)?.title
      const score = item.score === null ? null : Math.floor(item.score * 100 + 1e-9)
      return <Link className="card topic-row mastery-row" key={item.id} to={`/practice/${course.id}/${item.id}`}>
        <div className="topic-copy"><strong>{title}</strong><small>{item.sample} first {item.sample === 1 ? 'answer' : 'answers'} in estimate · {item.distinct} distinct</small>
          {score !== null && <><small>{score}% estimated{item.unknown > 0 && ` · ${item.unknown} with unknown hint use`}</small>
            <ProgressBar value={score} label={`${title} estimated mastery`} /></>}
        </div><span className="topic-status">{item.category}</span><ArrowRight size={17} aria-hidden="true" />
      </Link>
    })}</div>
  </div>
}

/** Weak topics, strong concepts and recent mistake patterns for one course. */
function CourseConcepts({ language, sessions, lessons }: { language: string; sessions: LearningProps['sessions']; lessons: Lessons }) {
  const { course, model, failed } = useCourseModel(language, sessions, lessons)
  if (failed || !model) return null
  const topics = course.topics
  const weak = model.topics.filter(item => item.score !== null && item.score < 0.7).sort((a, b) => a.score! - b.score!).slice(0, 5)
  const strong = model.concepts.filter(item => item.category === 'Strong understanding').slice(0, 5)
  return <section className="dashboard-section card reading-card" aria-label={`${course.name} concepts to revisit`}>
    <h2>Topics to revisit · {course.name}</h2>
    <p>{weak.length ? weak.map(item => topics.find(topic => topic.id === item.id)?.title ?? item.id).join(' · ') : 'No weak topics have enough first-answer evidence yet.'}</p>
    <h2>Strong concepts</h2><p>{strong.length ? strong.map(item => item.id.replaceAll('-', ' ')).join(' · ') : 'No strong concepts have enough first-answer evidence yet.'}</p>
    {model.misconceptions.length > 0 && <><h2>Patterns in recent mistakes</h2><p>A selected option can suggest what to revisit; it does not establish why it was chosen.</p>
      <ul className="reading-practice">{model.misconceptions.slice(0, 6).map(signal => <li key={`${signal.id}/${signal.confidence}`}>
        <strong>{signal.title}</strong><small>{signal.confidence} · {signal.count} {signal.count === 1 ? 'question' : 'questions'}</small>
        <p>{signal.explanation}</p>
      </li>)}</ul></>}
  </section>
}

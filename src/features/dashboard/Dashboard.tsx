import { ArrowRight, CheckCircle2, ChevronRight, CircleAlert, Target, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { languages } from '../../data/curriculum'
import { summarize } from '../progress/metrics'
import type { Session } from '../quiz/engine'
import type { LessonProgress } from '../../services/database'
import { cLessons, lessonPath } from '../../data/lesson-index'
import { play } from '../../services/audio'
import { GuestAccountPrompt } from '../account/GuestAccountPrompt'
import { lazy, Suspense } from 'react'

const DashboardRecommendations = lazy(() => import('../adaptive/DashboardRecommendations'))

const sections = [
  { title: 'Getting started', note: 'Programs, output and your first variables', lessons: cLessons.slice(0, 3) },
  { title: 'Working with data', note: 'Types, conversions and expressions', lessons: cLessons.slice(3, 6) },
  { title: 'Control flow', note: 'Branching and repetition', lessons: cLessons.slice(6, 9) },
  { title: 'Working with memory', note: 'Arrays, strings, functions and addresses', lessons: cLessons.slice(9, 12) },
  { title: 'Going further', note: 'Aggregates, files and ownership', lessons: cLessons.slice(12, 14) },
]

export function Dashboard({ sessions, lessons }: { sessions: Session[]; lessons: LessonProgress[] }) {
  const stats = summarize(sessions)
  const active = sessions.find(s => s.status === 'active' && s.kind === 'lesson' && s.attempts.length > 0) ??
    sessions.find(s => s.status === 'active' && s.kind === 'adaptive') ??
    sessions.find(s => s.status === 'active' && s.kind === 'lesson')
  const language = languages.find(l => l.id === active?.language) ?? languages[0]
  const next = language.topics.find(topic => !sessions.some(s => s.language === language.id && s.topic === topic.id && s.kind === 'lesson' && s.status === 'complete'))
  const topic = language.topics.find(t => t.id === active?.topic) ?? next ?? language.topics[0]
  const lastRead = lessons[0]
  const hasDone = new Set(lessons.filter(lesson => lesson.completedAt !== null).map(lesson => lesson.lessonId))
  const nextReading = lastRead && (lastRead.completedAt === null ? cLessons.find(lesson => lesson.id === lastRead.lessonId)
    : cLessons.find(lesson => !hasDone.has(lesson.id)))
  const currentLesson = nextReading ?? cLessons.find(lesson => !hasDone.has(lesson.id)) ?? cLessons[0]
  const action = active ? { label: 'Continue quiz', to: `/quiz/${active.id}` }
    : nextReading ? { label: 'Continue learning', to: lessonPath(nextReading.id) }
      : { label: 'Start learning', to: `/learn/${language.id}/${topic.id}` }
  const attempts = sessions.reduce((total, session) => total + session.attempts.length, 0)
  const missed = sessions.reduce((total, session) => total + session.attempts.filter(attempt => !attempt.correct).length, 0)
  const recent = [
    ...lessons.slice(0, 3).map(lesson => ({ title: cLessons.find(item => item.id === lesson.lessonId)?.title, url: lessonPath(lesson.lessonId), at: lesson.viewedAt, kind: 'Lesson' })),
    ...sessions.filter(session => session.attempts.length).slice(0, 3).map(session => ({
      title: language.topics.find(t => t.id === session.topic)?.title ?? 'Practice session',
      url: `/${session.status === 'complete' ? 'results' : 'quiz'}/${session.id}`, at: session.updatedAt, kind: 'Practice',
    })),
  ].filter(item => item.title).sort((a, b) => b.at - a.at).slice(0, 4)
  return <div className="dashboard page-enter">
    <header className="page-heading overview-head">
      <div><h1>Overview</h1><p>Continue your C course, or review what you practised recently.</p></div>
    </header>
    <div className="overview-grid">
      <GuestAccountPrompt />
      <section className="panel next-up" aria-labelledby="next-title">
        <div className="panel-head"><h2 id="next-title">Next up</h2><span className="mono-figure">{hasDone.size} of {cLessons.length} lessons</span></div>
        <div className="next-up-body">
          <span className="meta-line">{active ? 'In progress' : 'Continue where you left off'}</span>
          <strong className="next-up-title">{active ? (language.topics.find(t => t.id === active.topic)?.title ?? 'Practice session') : currentLesson.title}</strong>
          <span className="muted next-up-meta">{active ? `${active.attempts.length} of ${active.questionIds.length} answered` : `${language.name} · ${currentLesson.minutes} min read`}</span>
          <div className="progress-inline" role="progressbar" aria-label="Course progress" aria-valuenow={Math.round(hasDone.size / cLessons.length * 100)} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${Math.round(hasDone.size / cLessons.length * 100)}%` }} />
          </div>
          <div className="next-up-foot">
            <span className="meta-line"><Zap size={14} aria-hidden="true" /> {stats.xp} XP · <Target size={14} aria-hidden="true" /> {stats.accuracy === null ? 'No accuracy yet' : `${stats.accuracy}% accuracy`} · {attempts} answers</span>
            <Link className="button primary" to={action.to} onClick={() => play('click')}>{action.label} <ArrowRight size={16} /></Link>
          </div>
        </div>
      </section>
      <section className="panel" aria-labelledby="today-title">
        <div className="panel-head"><h2 id="today-title">Today’s practice</h2></div>
        <p className="muted">Short practice in <strong>{topic.title}</strong>, built from this topic’s question sets.</p>
        <div className="panel-actions">
          <Link className="button secondary" to={`/learn/${language.id}/${topic.id}`} onClick={() => play('click')}>Open practice sets <ArrowRight size={15} /></Link>
        </div>
      </section>
      <section className="panel" aria-labelledby="progress-title">
        <div className="panel-head"><h2 id="progress-title">Course progress</h2><Link className="row-link" to="/learn/c">Roadmap <ChevronRight size={13} /></Link></div>
        <ul className="section-progress">
          {sections.map(section => {
            const complete = section.lessons.filter(lesson => hasDone.has(lesson.id)).length
            const current = section.lessons.some(lesson => lesson.id === currentLesson.id)
            return <li key={section.title} className={current ? 'is-current' : ''}>
              <Link to={`/learn/c?section=${encodeURIComponent(section.title)}`} className="section-progress-link">
                <span>{section.title}</span><span className="muted">{complete} of {section.lessons.length} lessons</span>
              </Link>
              {complete === section.lessons.length ? <CheckCircle2 size={16} className="ok" aria-label="Section complete" /> : current ? <span className="current-label">Current</span> : null}
            </li>
          })}
        </ul>
      </section>
      <section className="panel" aria-labelledby="attention-title">
        <div className="panel-head"><h2 id="attention-title">Needs attention</h2></div>
        {missed > 0 ? <>
          <p className="muted">{missed} {missed === 1 ? 'answer was' : 'answers were'} incorrect. Retry them instead of restarting a whole set.</p>
          <div className="panel-actions"><Link className="button secondary" to="/adaptive?mode=mistakes" onClick={() => play('click')}>Review mistakes <ArrowRight size={15} /></Link></div>
        </> : <p className="muted"><CircleAlert size={15} aria-hidden="true" /> No incorrect answers are waiting. Finish a practice set to see recommendations here.</p>}
      </section>
      {attempts > 0 && <Suspense fallback={null}><DashboardRecommendations sessions={sessions} lessons={lessons} /></Suspense>}
      {recent.length > 0 && <section className="panel" aria-labelledby="recent-title">
        <div className="panel-head"><h2 id="recent-title">Recent activity</h2></div>
        <ul className="data-list">{recent.map(item => <li key={item.url}>
          <span className={`status-dot ${item.kind === 'Lesson' ? 'complete' : 'active'}`} aria-hidden="true" />
          <span className="grow"><strong>{item.title}</strong><span className="muted">{item.kind} · {new Date(item.at).toLocaleDateString()}</span></span>
          <Link className="row-link" to={item.url}>Open <ChevronRight size={13} /></Link>
        </li>)}</ul>
      </section>}
    </div>
  </div>
}

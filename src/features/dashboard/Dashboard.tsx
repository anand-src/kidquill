import { ArrowRight, CheckCircle2, ChevronRight, CircleAlert, Target, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { resolveCourse } from '../../data/curriculum'
import { summarize } from '../progress/metrics'
import type { Session } from '../quiz/engine'
import type { LessonProgress } from '../../services/database'
import { lessonPath, lessonsFor } from '../../data/lesson-index'
import { sectionsFor } from '../../data/course-sections'
import { useCourse } from '../../stores/course'
import { play } from '../../services/audio'
import { GuestAccountPrompt } from '../account/GuestAccountPrompt'
import { DashboardGamification } from '../gamification/components/DashboardGamification'
import { lazy, Suspense } from 'react'

const DashboardRecommendations = lazy(() => import('../adaptive/DashboardRecommendations'))

export function Dashboard({ sessions, lessons }: { sessions: Session[]; lessons: LessonProgress[] }) {
  const selected = useCourse(state => state.course)
  const language = resolveCourse(selected)
  const courseSessions = sessions.filter(session => session.language === language.id)
  const stats = summarize(sessions)
  const active = courseSessions.find(s => s.status === 'active' && s.kind === 'lesson' && s.attempts.length > 0) ??
    courseSessions.find(s => s.status === 'active' && s.kind === 'adaptive') ??
    courseSessions.find(s => s.status === 'active' && s.kind === 'lesson')
  const next = language.topics.find(topic => !courseSessions.some(s => s.topic === topic.id && s.kind === 'lesson' && s.status === 'complete'))
  const topic = language.topics.find(t => t.id === active?.topic) ?? next ?? language.topics[0]
  const lastRead = lessons[0]
  const hasDone = new Set(lessons.filter(lesson => lesson.completedAt !== null).map(lesson => lesson.lessonId))
  const entries = lessonsFor(language.id)
  const sections = sectionsFor(language.id, entries)
  const nextReading = lastRead && (lastRead.completedAt === null ? entries.find(lesson => lesson.id === lastRead.lessonId)
    : entries.find(lesson => !hasDone.has(lesson.id)))
  const currentLesson = nextReading ?? entries.find(lesson => !hasDone.has(lesson.id)) ?? entries[0]
  const action = active ? { label: 'Continue quiz', to: `/quiz/${active.id}` }
    : nextReading ? { label: 'Continue learning', to: lessonPath(nextReading.id, language.id) }
      : { label: 'Start learning', to: `/learn/${language.id}/${topic.id}` }
  const attempts = courseSessions.reduce((total, session) => total + session.attempts.length, 0)
  const missed = courseSessions.reduce((total, session) => total + session.attempts.filter(attempt => !attempt.correct).length, 0)
  const recent = [
    ...lessons.slice(0, 3).map(lesson => ({ title: entries.find(item => item.id === lesson.lessonId)?.title, url: lessonPath(lesson.lessonId, language.id), at: lesson.viewedAt, kind: 'Lesson' })),
    ...courseSessions.filter(session => session.attempts.length).slice(0, 3).map(session => ({
      title: language.topics.find(t => t.id === session.topic)?.title ?? 'Practice session',
      url: `/${session.status === 'complete' ? 'results' : 'quiz'}/${session.id}`, at: session.updatedAt, kind: 'Practice',
    })),
  ].filter(item => item.title).sort((a, b) => b.at - a.at).slice(0, 4)
  return <div className="dashboard page-enter">
    <header className="page-heading overview-head">
      <div><h1>Overview</h1><p>Continue your {language.name} course, or review what you practised recently.</p></div>
    </header>
    <div className="overview-grid">
      <GuestAccountPrompt />
      <DashboardGamification />
      <section className="panel next-up" aria-labelledby="next-title">
        <div className="panel-head"><h2 id="next-title">Next up</h2><span className="mono-figure">{hasDone.size} of {entries.length} lessons</span></div>
        <div className="next-up-body">
          <span className="meta-line">{active ? 'In progress' : 'Continue where you left off'}</span>
          <strong className="next-up-title">{active ? (language.topics.find(t => t.id === active.topic)?.title ?? 'Practice session') : currentLesson.title}</strong>
          <span className="muted next-up-meta">{active ? `${active.attempts.length} of ${active.questionIds.length} answered` : `${language.name} · ${currentLesson.minutes} min read`}</span>
          <div className="progress-inline" role="progressbar" aria-label="Course progress" aria-valuenow={entries.length ? Math.round(hasDone.size / entries.length * 100) : 0} aria-valuemin={0} aria-valuemax={100}>
            <span style={{ width: `${entries.length ? Math.round(hasDone.size / entries.length * 100) : 0}%` }} />
          </div>
          <div className="next-up-foot">
            <span className="meta-line"><Zap size={14} aria-hidden="true" /> Practice XP: {stats.xp} · <Target size={14} aria-hidden="true" /> {stats.accuracy === null ? 'No accuracy yet' : `${stats.accuracy}% accuracy`} · {attempts} answers in this course</span>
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
        <div className="panel-head"><h2 id="progress-title">Course progress</h2><Link className="row-link" to={`/learn/${language.id}`}>Roadmap <ChevronRight size={13} /></Link></div>
        <ul className="section-progress">
          {sections.map(section => {
            const complete = section.lessons.filter(lesson => hasDone.has(lesson.id)).length
            const current = section.lessons.some(lesson => lesson.id === currentLesson.id)
            return <li key={section.title} className={current ? 'is-current' : ''}>
              <Link to={`/learn/${language.id}?section=${encodeURIComponent(section.title)}`} className="section-progress-link">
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

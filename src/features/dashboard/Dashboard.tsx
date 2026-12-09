import { ArrowRight, BookOpen, ChevronRight, Flame, Target, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { languages } from '../../data/curriculum'
import { ProgressBar } from '../../components/ui'
import { summarize } from '../progress/metrics'
import type { Session } from '../quiz/engine'
import type { LessonProgress } from '../../services/database'
import { cLessons, lessonPath } from '../../data/lesson-index'
import { play } from '../../services/audio'
import { lazy, Suspense } from 'react'

const DashboardRecommendations = lazy(() => import('../adaptive/DashboardRecommendations'))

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
  const heading = active || nextReading ? 'Pick up where you left off' : 'Build your coding skills.'
  const recent = [
    ...lessons.slice(0, 3).map(lesson => ({ title: cLessons.find(item => item.id === lesson.lessonId)?.title, url: lessonPath(lesson.lessonId), at: lesson.viewedAt, kind: 'Lesson' })),
    ...sessions.filter(session => session.attempts.length).slice(0, 3).map(session => ({
      title: language.topics.find(t => t.id === session.topic)?.title ?? 'Practice session',
      url: `/${session.status === 'complete' ? 'results' : 'quiz'}/${session.id}`, at: session.updatedAt, kind: 'Practice',
    })),
  ].filter(item => item.title).sort((a, b) => b.at - a.at).slice(0, 3)
  return <div className="dashboard">
    <header className="page-heading">
      <span className="eyebrow accent-text"><span className="eyebrow-line" /> LEARN. CODE. GROW.</span>
      <h1>{heading}</h1>
      <p>Small lessons. Better understanding. One question at a time.</p>
    </header>
    <section className="hero page-enter" aria-labelledby="hero-title">
      <div className="hero-content">
        <span className="hero-tag"><BookOpen size={15} /> {active || nextReading ? 'CONTINUE LEARNING' : 'START HERE'}</span>
        <h2 id="hero-title">{language.name}</h2>
        <p>{active?.mode ? 'Personalized practice' : !active && nextReading ? nextReading.title : `Level ${topic.level} · ${topic.title}`}</p>
        {active && <div className="hero-progress"><span>{active.attempts.length}/{active.questionIds.length} answered</span><ProgressBar value={Math.round(active.attempts.length / active.questionIds.length * 100)} label="Session completion" /></div>}
        <Link className="button hero-button" to={active ? `/quiz/${active.id}` : nextReading ? lessonPath(nextReading.id) : `/learn/${language.id}/${topic.id}`} onClick={() => play('click')}>{active ? 'Continue quiz' : nextReading ? 'Continue learning' : 'Start learning'} <ArrowRight size={17} /></Link>
      </div>
      <div className="hero-art" aria-hidden="true">
        <div className="terminal">
          <div className="terminal-bar"><i /><i /><i /><span>hello.c</span></div>
          <div className="terminal-body">
            <div><em>1</em><b>#include</b> <strong>&lt;stdio.h&gt;</strong></div>
            <div><em>2</em></div>
            <div><em>3</em><b>int</b> <span>main</span>(<b>void</b>) {'{'}</div>
            <div><em>4</em>  <span>printf</span>(<strong>"Hello, world!"</strong>);</div>
            <div><em>5</em>  <b>return</b> 0;</div>
            <div><em>6</em>{'}'}</div>
          </div>
        </div>
      </div>
    </section>
    {stats.attempted > 0 ? <Suspense fallback={null}><DashboardRecommendations sessions={sessions} lessons={lessons} /></Suspense> :
      <section className="card reading-card adaptive-summary">
        <div><h2>Recommended practice</h2><p>Find your starting point with five beginner questions.</p><Link className="text-link" to="/adaptive">Take the beginner diagnostic</Link></div>
        <div><h2>Smart revision</h2><p>Your saved answers build a revision queue.</p><Link className="text-link" to="/adaptive?mode=revision">Open revision</Link></div>
      </section>}
    <section className="stats-grid" aria-label="Quick learning statistics">
      {[
        { icon: Zap, tone: 'violet', label: 'Total XP', value: stats.xp },
        { icon: Target, tone: 'green', label: 'Accuracy', value: stats.accuracy === null ? '—' : `${stats.accuracy}%` },
        { icon: Flame, tone: 'amber', label: 'Day streak', value: stats.streak },
      ].map(({ icon: Icon, tone, label, value }) => <div className="stat" key={label}><span className={`stat-icon ${tone}`}><Icon size={20} /></span><div><strong>{value}</strong><small>{label}</small></div></div>)}
    </section>
    <section className="dashboard-section">
      <div className="between section-heading"><div><h2>Explore the C course</h2><p>Short readings and practice sets, from first steps to deeper concepts.</p></div><Link className="text-link" to="/learn/c">View roadmap <ArrowRight size={16} /></Link></div>
      {languages.map(item => <Link className="language-card card" to={`/learn/${item.id}`} key={item.id} onClick={() => play('click')}>
        <span className="language-mark">{item.mark}</span>
        <span className="language-copy"><strong>{item.name}</strong><small>{item.topics.length} topics <span>·</span> {item.topics.reduce((total, t) => total + t.questionCount, 0)} questions</small></span>
        <span className="language-status">Beginner friendly</span>
        <ChevronRight size={20} className="language-arrow" />
      </Link>)}
    </section>
    {recent.length > 0 && <section className="dashboard-section"><h2>Recently studied</h2>
      <div className="recent-list">{recent.map(item => <Link className="card list-row" key={item.url} to={item.url}><span>{item.title}<small className="activity-kind">{item.kind}</small></span><ChevronRight size={18} /></Link>)}</div>
    </section>}
  </div>
}

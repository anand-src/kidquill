import { ArrowRight, BookOpen, Target, CheckCircle2, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { summarize } from './metrics'
import { ProgressBar } from '../../components/ui'
import { lessonPath, lessonsFor } from '../../data/lesson-index'
import { practiceLabels } from '../adaptive/modes'
import { useLearningModel, type LearningProps } from '../adaptive/use-learning-model'
import { GuestAccountPrompt } from '../account/GuestAccountPrompt'
import { useCourse } from '../../stores/course'
import { languages, resolveCourse } from '../../data/curriculum'
import { CourseMark } from '../../components/CourseMark'

export default function Progress({ sessions, lessons }: LearningProps) {
  const selected = useCourse(state => state.course)
  const select = useCourse(state => state.select)
  const course = resolveCourse(selected)
  const lessonIds = new Set(lessonsFor(course.id).map(lesson => lesson.id))
  const courseSessions = sessions.filter(session => session.language === course.id)
  const courseLessons = lessons.filter(lesson => lessonIds.has(lesson.lessonId))
  const stats = summarize(courseSessions)
  const account = summarize(sessions)
  const { model, failed } = useLearningModel({ sessions: courseSessions, lessons: courseLessons, language: course.id })
  const first = model?.evidence.first
  const accuracy = first?.length ? `${Math.round(100 * first.filter(item => item.correct).length / first.length)}%` : '—'
  const recent = courseSessions.filter(s => s.attempts.length > 0).slice(0, 8)
  const topics = course.topics
  const weak = model?.concepts.filter(item => item.score !== null && item.score < 0.7).sort((a, b) => a.score! - b.score!).slice(0, 5)
  const strong = model?.concepts.filter(item => item.category === 'Strong understanding').slice(0, 5)
  return <div className="page-enter">
    <header className="page-heading"><h1>Your progress</h1><p>See what you’ve practiced and where to focus next.</p></header>
    <GuestAccountPrompt />
    {languages.length > 1 && <div className="course-filter" role="group" aria-label="Course filter">
      {languages.map(item => <button key={item.id} type="button" aria-pressed={item.id === course.id} onClick={() => select(item.id)}>
        <span className={`course-mark mark-${item.id}`} aria-hidden="true"><CourseMark id={item.id} size={16} /></span>{item.name}
      </button>)}
    </div>}
    <p className="account-total">{course.name} shown below · all courses: <strong>{account.xp} practice XP</strong> · {account.attempted} questions attempted</p>
    <div className="stats-grid progress-stats">
      {[
        { label: 'Distinct questions attempted', value: first?.length ?? '—', icon: BookOpen, tone: 'violet' },
        { label: 'First-attempt accuracy', value: accuracy, icon: Target, tone: 'green' },
        { label: 'Lessons completed', value: courseLessons.filter(lesson => lesson.completedAt !== null).length, icon: CheckCircle2, tone: 'green' },
        { label: 'Practice XP', value: stats.xp, icon: Zap, tone: 'amber' },
      ].map(({ label, value, icon: Icon, tone }) => <div className="stat" key={label}><span className={`stat-icon ${tone}`}><Icon size={20} /></span><div><strong>{value}</strong><small>{label}</small></div></div>)}
    </div>
    {failed && <p role="alert">Learning estimates could not be loaded.</p>}
    {!failed && !model && <p role="status">Reading learning evidence…</p>}
    {!recent.length && <section className="card empty"><BookOpen size={26} /><h2>No practice yet</h2><p>Answer your first question to start tracking your progress.</p><Link className="button primary" to="/adaptive">Take the beginner diagnostic <ArrowRight size={17} /></Link></section>}
    {model && recent.length > 0 && <>
      <section className="card reading-card adaptive-summary">
        <div><h2>Recommended next action</h2><p>{model.recommendation.reason}</p><Link className="text-link" to={`/adaptive?mode=${model.recommendation.mode}`}>{practiceLabels[model.recommendation.mode]}</Link></div>
        <div><h2>Revision due</h2><p>{model.recommendation.due} questions ready</p><Link className="text-link" to="/adaptive?mode=revision">Open revision</Link></div>
      </section>
      <section className="dashboard-section"><div className="section-heading"><h2>Estimated topic mastery</h2><p>Uses up to 20 distinct first answers per topic. Five are needed for an estimate. Hint use changes the score; repeats and reading completion do not.</p></div>
        <div className="roadmap">{model.topics.filter(item => item.distinct > 0).map(item => {
          const title = topics.find(topic => topic.id === item.id)?.title
          const score = item.score === null ? null : Math.floor(item.score * 100 + 1e-9)
          return <Link className="card topic-row mastery-row" key={item.id} to={`/learn/${course.id}/${item.id}`}>
            <div className="topic-copy"><strong>{title}</strong><small>{item.sample} first {item.sample === 1 ? 'answer' : 'answers'} in estimate · {item.distinct} distinct</small>
              {score !== null && <><small>{score}% estimated{item.unknown > 0 && ` · ${item.unknown} with unknown hint use`}</small>
                <ProgressBar value={score} label={`${title} estimated mastery`} /></>}
            </div><span className="topic-status">{item.category}</span><ArrowRight size={17} aria-hidden="true" />
          </Link>
        })}</div>
      </section>
      <section className="dashboard-section card reading-card"><h2>Concepts to revisit</h2>
        <p>{weak?.length ? weak.map(item => item.id.replaceAll('-', ' ')).join(' · ') : 'No weak concepts have enough first-answer evidence yet.'}</p>
        <h2>Strong concepts</h2><p>{strong?.length ? strong.map(item => item.id.replaceAll('-', ' ')).join(' · ') : 'No strong concepts have enough first-answer evidence yet.'}</p>
        {model.misconceptions.length > 0 && <><h2>Patterns in recent mistakes</h2><p>A selected option can suggest what to revisit; it does not establish why it was chosen.</p>
          <ul className="reading-practice">{model.misconceptions.slice(0, 6).map(signal => <li key={`${signal.id}/${signal.confidence}`}>
            <strong>{signal.title}</strong><small>{signal.confidence} · {signal.count} {signal.count === 1 ? 'question' : 'questions'}</small>
            <p>{signal.explanation}</p><Link className="text-link" to={lessonPath(signal.lessonId, course.id)}>Read the related lesson</Link>
          </li>)}</ul></>}
      </section>
    </>}
    {recent.length > 0 && <>
        <section className="dashboard-section"><div className="section-heading"><h2>Recent sessions</h2></div>
          <div className="roadmap">{recent.map(s => <Link className="card topic-row" key={s.id} to={`/${s.status === 'complete' ? 'results' : 'quiz'}/${s.id}`}><span className="topic-copy"><strong>{s.mode ? practiceLabels[s.mode] : topics.find(t => t.id === s.topic)?.title}</strong><small>{new Date(s.updatedAt).toLocaleDateString()} · {s.attempts.filter(a => a.correct).length}/{s.attempts.length} correct</small></span><span className="topic-status">{s.status === 'complete' ? 'Completed' : 'Resume'}</span><ArrowRight size={17} /></Link>)}</div>
        </section>
      </>}
  </div>
}

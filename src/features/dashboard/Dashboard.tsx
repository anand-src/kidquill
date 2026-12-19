import { lazy, memo, Suspense, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CircleAlert, ListChecks, SlidersHorizontal, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CourseMark } from '../../components/CourseMark'
import { Illustration } from '../../components/Illustration'
import { PageSkeleton, ProgressBar } from '../../components/ui'
import { languages, resolveCourse } from '../../data/curriculum'
import { useCourse } from '../../stores/course'
import { useGamification } from '../../stores/gamification'
import { useAccount } from '../../services/cloud/account-state'
import { cloudConfig } from '../../services/cloud/config'
import { BONUS_XP } from '../gamification/engine/rewards'
import { istDate, istMidnight } from '../gamification/engine/time'
import { useQuestionInventory } from '../shared/use-question-inventory'
import { modes, sessionLabel, topicTitle } from '../practice/engine'
import { activityStats, dailyQuestions } from './engine/activity'
import type { Session } from '../quiz/engine'

const WeeklyPreview = lazy(() => import('./WeeklyPreview'))
const icons = [ListChecks, Zap, SlidersHorizontal, CircleAlert]
const courses = languages.map(({ id, name, topics }) => {
  const available = topics.filter(topic => topic.questionCount > 0)
  return {
    id, name, total: topics.reduce((sum, topic) => sum + topic.questionCount, 0),
    topics: available.length,
    preview: available.slice(0, 4).map(topic => topic.title).join(' · ') + (available.length > 4 ? ' · and more' : ''),
  }
})

export function Dashboard({ sessions, pending = false }: { sessions: Session[]; pending?: boolean }) {
  const select = useCourse(state => state.select)
  const firstName = useAccount(state => state.user?.displayName?.trim().split(/\s+/)[0])
  const inventory = useQuestionInventory()
  // First answer per question, grouped by language. Derived from stored
  // sessions so Home never needs to load a question bank for its counts.
  const accuracy = useMemo(() => {
    const grouped = new Map<string, { seen: Set<string>; correct: number }>()
    for (const session of sessions) {
      const first = grouped.get(session.language) ?? { seen: new Set<string>(), correct: 0 }
      grouped.set(session.language, first)
      for (const attempt of session.attempts) {
        if (first.seen.has(attempt.questionId)) continue
        first.seen.add(attempt.questionId)
        if (attempt.correct) first.correct++
      }
    }
    return new Map(Array.from(grouped, ([id, { seen, correct }]) =>
      [id, seen.size >= 5 ? `${Math.round(100 * correct / seen.size)}% first-answer accuracy` : undefined]))
  }, [sessions])
  const active = sessions.find(session => session.status === 'active')
  const count = (course: typeof courses[number]) => inventory?.byLanguage[course.id] ?? course.total
  const totalCount = inventory && courses.every(course => inventory.byLanguage[course.id] !== undefined)
    ? inventory.total : courses.reduce((sum, course) => sum + count(course), 0)
  const countList = courses.map(course => `${course.name} (${count(course)})`)
  const countSummary = countList.length > 1 ? `${countList.slice(0, -1).join(', ')} and ${countList.at(-1)}` : countList[0]
  const greeting = firstName ? `Hi, ${firstName}` : 'Welcome to Kidquill'
  return <div className="dashboard quiz-home">
    <header className="home-intro">
      <div className="home-greeting">
        <h1>{greeting}</h1>
        <p>{totalCount} unique questions across {countSummary}.</p>
      </div>
    </header>

    {pending ? <PageSkeleton label="Opening learning data" /> : <>
    <Hero sessions={sessions} active={active} />
    <section aria-labelledby="home-languages">
      <div className="section-title"><h2 id="home-languages">Question banks</h2><Link to="/practice">All topics <ArrowRight size={14} /></Link></div>
      <div className="home-language-grid">{courses.map(course => {
        const resume = active?.language === course.id
        return <article className="panel home-language" key={course.id}>
          <div className="home-language-title"><span className={`course-mark mark-${course.id}`}><CourseMark id={course.id} size={24} /></span>
            <h3>{course.name}</h3></div>
          <div className="home-language-meta">
            <p>{count(course)} questions · {course.topics} topics</p>
            <p className="muted home-language-topics">{course.preview}</p>
            <p className="muted home-language-accuracy">{accuracy.get(course.id) ?? '\u00a0'}</p>
          </div>
          <Link className="button secondary" to={resume ? `/quiz/${active.id}` : `/practice/${course.id}`} onClick={() => select(course.id)}>
            {resume ? 'Continue Practice' : `Practice ${course.name.replace(' Programming', '')}`} <ArrowRight size={16} /></Link>
        </article>
      })}</div>
    </section>
    <DeferredActivity sessions={sessions} />
    </>}
  </div>
}

const Hero = memo(function Hero({ sessions, active }: { sessions: Session[]; active?: Session }) {
  const selected = useCourse(state => state.course)
  const scope = useAccount(state => state.user?.scope)
  const summary = useGamification(state => state.scope === scope ? state.summary : null)
  const answered = active?.assessment ? Object.keys(active.assessment.picks).length : active?.attempts.length ?? 0
  const coursePath = `/practice/${selected}`
  const dailyPath = `${coursePath}?mode=daily`
  const today = istDate()
  const verified = summary?.streak.distinct
  const distinct = useMemo(() => verified ?? dailyQuestions(sessions, istMidnight(today)), [sessions, today, verified])
  const target = summary?.streak.target ?? 5
  return <div className="home-hero-row">
      <section className="home-hero" aria-labelledby="home-resume">
        <div className="home-hero-copy">
          <p className="eyebrow">{active ? 'Continue where you left off' : 'Ready when you are'}</p>
          <h2 id="home-resume">{active ? `Resume your ${resolveCourse(active.language).name.replace(' Programming', '')} quiz` : 'Start your first quiz'}</h2>
          <p>{active
            ? `${topicTitle(active.language, active.topic) ?? 'Mixed topics'} · ${sessionLabel(active)} · ${answered} of ${active.questionIds.length} answered`
            : `Pick a course and a mode. ${target} quick questions is a good warm-up.`}</p>
          {active && <ProgressBar value={Math.round(100 * answered / active.questionIds.length)} label="Unfinished quiz progress" />}
          <div className="panel-actions">
            <Link className="button primary" to={active ? `/quiz/${active.id}` : coursePath}>{active ? 'Resume Quiz' : 'Start practice'} <ArrowRight size={17} /></Link>
            <Link className="button secondary" to="/practice">New quiz</Link>
          </div>
        </div>
        <Illustration name="owl-laptop" size={168} className="home-hero-art" />
      </section>

      <section className="panel home-goal-card" aria-labelledby="home-daily">
        <div className="home-card-head">
          <h2 id="home-daily"><Illustration name="target" size={36} /> Daily goal</h2>
          <span className="mono-figure">{distinct}/{target}</span>
        </div>
        <p>Answer {target} distinct questions with at least one correct answer.</p>
        <ProgressBar value={Math.min(100, Math.round(100 * distinct / target))} label="Daily question goal" />
        <p>{summary ? `${summary.streak.current}-day streak · ${summary.streak.correct} correct today` : 'Progress is saved on this device.'}</p>
        <p className="muted">{summary?.streak.goalCompleted ? `Verified complete · +${BONUS_XP.dailyGoal} XP earned` :
          summary ? `In progress · +${BONUS_XP.dailyGoal} XP on verified completion` :
            `Local activity · a verified goal earns ${BONUS_XP.dailyGoal} XP`}</p>
        <Link className="button secondary" to={dailyPath}>Start Challenge <ArrowRight size={16} /></Link>
      </section>
    </div>
})

// Yield to the initial practice controls without waiting for a scroll or a timer.
function DeferredActivity({ sessions }: { sessions: Session[] }) {
  const ready = useDeferredValue(true, false)
  return ready ? <Activity sessions={sessions} /> : null
}

const Activity = memo(function Activity({ sessions }: { sessions: Session[] }) {
  const coursePath = `/practice/${useCourse(state => state.course)}`
  const user = useAccount(state => state.user)
  const summary = useGamification(state => state.scope === user?.scope ? state.summary : null)
  const profile = useGamification(state => state.scope === user?.scope ? state.profile : null)
  const weeklyRank = summary?.ranks.weekly ? `#${summary.ranks.weekly}` : 'Unranked'
  const { completed, accuracy, recent } = useMemo(() => activityStats(sessions), [sessions])
  return <>
    <section aria-labelledby="home-modes">
      <div className="section-title"><h2 id="home-modes">Practice modes</h2><Link to="/practice">All modes <ArrowRight size={14} /></Link></div>
      <div className="practice-grid">{modes.slice(0, 4).map(({ id, title, description }, index) => {
        const Icon = icons[index]
        return <Link className="panel home-mode" key={id} to={`${coursePath}?mode=${id}`}>
          <Icon size={19} aria-hidden="true" /><div><h3>{title}</h3><p>{description}</p></div><ArrowRight size={16} aria-hidden="true" />
        </Link>
      })}</div>
    </section>

    <div className="home-language-grid home-summary">
      <section className="panel home-goal" aria-labelledby="home-stats">
        <div className="home-card-head"><h2 id="home-stats">Your performance</h2><Link className="text-link" to="/progress">Details</Link></div>
        <div className="home-metrics">
          <div><span>Level</span><strong>{summary?.level ?? '1'}</strong></div>
          <div><span>Weekly rank</span><strong>{weeklyRank}</strong></div>
          <div><span>Accuracy</span><strong>{accuracy === null ? '—' : `${accuracy}%`}</strong></div>
          <div><span>Quizzes</span><strong>{completed}</strong></div>
        </div>
        {!user && <p className="muted">Guest practice stays on this device. {cloudConfig.state === 'configured' &&
          <><Link className="text-link" to="/sign-up">Create an account</Link> to earn verified XP.</>}</p>}
        {user && summary && !profile && <p><Link className="text-link" to="/account">Set up your leaderboard profile</Link></p>}
        {user && !summary && <p className="muted">Verified rewards are unavailable right now.</p>}
      </section>
      <WeeklyCard />
    </div>

    {recent.length > 0 && <section className="panel" aria-labelledby="home-recent">
      <div className="panel-head"><h2 id="home-recent">Recent quiz activity</h2><Link className="text-link" to="/progress">View progress</Link></div>
      <ul className="data-list home-recent-list">{recent.map(session => <li key={session.id}>
        <span className="status-dot complete" aria-hidden="true" />
        <span className="grow"><strong>{resolveCourse(session.language).name} · {topicTitle(session.language, session.topic) ?? sessionLabel(session)}</strong>
          <small className="muted">{new Date(session.updatedAt).toLocaleDateString()} · {session.attempts.filter(attempt => attempt.correct).length}/{session.questionIds.length} correct</small></span>
        <Link className="row-link" to={`/results/${session.id}`}>Review <ArrowRight size={13} /></Link>
      </li>)}</ul>
    </section>}
  </>
})

function WeeklyCard() {
  const [showWeekly, setShowWeekly] = useState(false)
  const weekly = useRef<HTMLElement>(null)
  useEffect(() => {
    const target = weekly.current
    if (!target) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setShowWeekly(true); observer.disconnect() }
    }, { rootMargin: '150px' })
    observer.observe(target)
    return () => observer.disconnect()
  }, [])
  return <section className="panel home-goal" aria-labelledby="weekly-preview" ref={weekly}>
    <div className="home-card-head"><h2 id="weekly-preview">Weekly leaderboard</h2><Link className="text-link" to="/leaderboard">View all</Link></div>
    {showWeekly && <Suspense fallback={<p role="status">Loading rankings…</p>}><WeeklyPreview /></Suspense>}
  </section>
}

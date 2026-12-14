import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CalendarClock, CircleAlert, ListChecks, SlidersHorizontal, Timer, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CourseMark } from '../../components/CourseMark'
import { Illustration } from '../../components/Illustration'
import { ProgressBar } from '../../components/ui'
import { languages, resolveCourse } from '../../data/curriculum'
import { useCourse } from '../../stores/course'
import { useGamification } from '../../stores/gamification'
import { useAccount } from '../../services/cloud/account'
import { cloudConfig } from '../../services/cloud/config'
import { BONUS_XP } from '../gamification/engine/rewards'
import { istDate } from '../gamification/engine/time'
import { summarize } from '../progress/metrics'
import { useQuestionInventory } from '../shared/use-question-inventory'
import { modes, sessionLabel, topicTitle } from '../practice/engine'
import type { Session } from '../quiz/engine'

const WeeklyPreview = lazy(() => import('./WeeklyPreview'))
const icons = [ListChecks, Zap, SlidersHorizontal, CircleAlert, CalendarClock, Timer]

export function Dashboard({ sessions }: { sessions: Session[] }) {
  const selected = useCourse(state => state.course)
  const select = useCourse(state => state.select)
  const user = useAccount(state => state.user)
  const summary = useGamification(state => state.scope === user?.scope ? state.summary : null)
  const profile = useGamification(state => state.scope === user?.scope ? state.profile : null)
  const inventory = useQuestionInventory()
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
  // First answer per question, grouped by language. Derived from stored
  // sessions so Home never needs to load a question bank for its counts.
  const firstByLanguage = useMemo(() => {
    const grouped: Record<string, Map<string, { correct: boolean }>> = {}
    for (const session of sessions) {
      const first = grouped[session.language] ??= new Map()
      for (const attempt of session.attempts) if (!first.has(attempt.questionId)) first.set(attempt.questionId, attempt)
    }
    return grouped
  }, [sessions])
  const stats = summarize(sessions)
  const active = sessions.find(session => session.status === 'active')
  const answered = active?.assessment ? Object.keys(active.assessment.picks).length : active?.attempts.length ?? 0
  const coursePath = `/practice/${selected}`
  const dailyPath = `${coursePath}?mode=daily`
  const today = istDate()
  const localToday = new Set(sessions.filter(session => !session.assessment)
    .flatMap(session => session.attempts.filter(attempt => istDate(attempt.at) === today).map(attempt => attempt.questionId)))
  const distinct = summary?.streak.distinct ?? localToday.size
  const target = summary?.streak.target ?? 5
  const completed = sessions.filter(session => session.status === 'complete').length
  const recent = sessions
    .filter(session => session.status === 'complete' && session.attempts.length > 0)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, 3)
  const bundledCount = (id: string) => languages.find(language => language.id === id)?.topics.reduce((sum, topic) => sum + topic.questionCount, 0) ?? 0
  // Unique question IDs across bundled practice and published Studio quizzes.
  // The server inventory is authoritative; bundled metadata is the offline fallback.
  const cCount = inventory?.byLanguage.c ?? bundledCount('c')
  const pyCount = inventory?.byLanguage.python ?? bundledCount('python')
  const totalCount = inventory?.total ?? languages.reduce((sum, language) => sum + language.topics.reduce((count, topic) => count + topic.questionCount, 0), 0)
  const firstName = user?.displayName?.trim().split(/\s+/)[0]
  const greeting = firstName ? `Hi, ${firstName}` : 'Welcome to Kidquill'
  const weeklyRank = summary?.ranks.weekly ? `#${summary.ranks.weekly}` : 'Unranked'
  return <div className="dashboard quiz-home">
    <header className="home-intro">
      <div className="home-greeting">
        <h1>{greeting}</h1>
        <p>{totalCount} unique questions across C Programming ({cCount}) and Python Programming ({pyCount}).</p>
      </div>
    </header>

    <div className="home-hero-row">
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

    <section aria-labelledby="home-languages">
      <div className="section-title"><h2 id="home-languages">Question banks</h2><Link to="/practice">All topics <ArrowRight size={14} /></Link></div>
      <div className="home-language-grid">{languages.map(language => {
        const count = inventory?.byLanguage[language.id] ?? language.topics.reduce((sum, topic) => sum + topic.questionCount, 0)
        const topics = language.topics.filter(topic => topic.questionCount > 0)
        const first = [...(firstByLanguage[language.id]?.values() ?? [])]
        const resume = active?.language === language.id
        return <article className="panel home-language" key={language.id}>
          <div className="home-language-title"><span className={`course-mark mark-${language.id}`}><CourseMark id={language.id} size={24} /></span>
            <h3>{language.name}</h3><span className="status-badge">{count ? `${count} Qs` : 'Empty'}</span></div>
          <div className="home-language-meta">
            <p>{count} questions · {topics.length} topics</p>
            <p className="muted home-language-topics">{topics.slice(0, 4).map(topic => topic.title).join(' · ')}{topics.length > 4 ? ' · and more' : ''}</p>
            <p className="muted home-language-accuracy">{first.length >= 5 ? `${Math.round(100 * first.filter(attempt => attempt.correct).length / first.length)}% first-answer accuracy` : '\u00a0'}</p>
          </div>
          <Link className="button secondary" to={resume ? `/quiz/${active.id}` : `/practice/${language.id}`} onClick={() => select(language.id)}>
            {resume ? 'Continue Practice' : `Practice ${language.id === 'c' ? 'C' : 'Python'}`} <ArrowRight size={16} /></Link>
        </article>
      })}</div>
    </section>

    <section aria-labelledby="home-modes">
      <div className="section-title"><h2 id="home-modes">Practice modes</h2><Link to="/practice">All modes <ArrowRight size={14} /></Link></div>
      <div className="practice-grid">{modes.slice(0, 4).map(({ id, title, description }, index) => {
        const Icon = icons[index]
        return <Link className="panel home-mode" key={id} to={`${coursePath}?mode=${id}`}>
          <Icon size={19} aria-hidden="true" /><div><h3>{title}</h3><p>{description}</p></div><ArrowRight size={16} aria-hidden="true" />
        </Link>
      })}</div>
    </section>

    <div className="home-language-grid">
      <section className="panel home-goal" aria-labelledby="home-stats">
        <div className="home-card-head"><h2 id="home-stats">Your performance</h2><Link className="text-link" to="/progress">Details</Link></div>
        <div className="home-metrics">
          <div><span>Level</span><strong>{summary?.level ?? '1'}</strong></div>
          <div><span>Weekly rank</span><strong>{weeklyRank}</strong></div>
          <div><span>Accuracy</span><strong>{stats.accuracy === null ? '—' : `${stats.accuracy}%`}</strong></div>
          <div><span>Quizzes</span><strong>{completed}</strong></div>
        </div>
        {!user && <p className="muted">Guest practice stays on this device. {cloudConfig.state === 'configured' &&
          <><Link className="text-link" to="/sign-up">Create an account</Link> to earn verified XP.</>}</p>}
        {user && summary && !profile && <p><Link className="text-link" to="/account">Set up your leaderboard profile</Link></p>}
        {user && !summary && <p className="muted">Verified rewards are unavailable right now.</p>}
      </section>
      <section className="panel home-goal" aria-labelledby="weekly-preview" ref={weekly}>
        <div className="home-card-head"><h2 id="weekly-preview">Weekly leaderboard</h2><Link className="text-link" to="/leaderboard">View all</Link></div>
        {showWeekly && <Suspense fallback={<p role="status">Loading rankings…</p>}><WeeklyPreview /></Suspense>}
      </section>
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
  </div>
}

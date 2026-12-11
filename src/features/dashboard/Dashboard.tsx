import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CalendarClock, CircleAlert, ListChecks, SlidersHorizontal, Target, Timer, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CourseMark } from '../../components/CourseMark'
import { ProgressBar } from '../../components/ui'
import { languages, resolveCourse } from '../../data/curriculum'
import { useCourse } from '../../stores/course'
import { useGamification } from '../../stores/gamification'
import { useAccount } from '../../services/cloud/account'
import { cloudConfig } from '../../services/cloud/config'
import { BONUS_XP } from '../gamification/engine/rewards'
import { istDate } from '../gamification/engine/time'
import { summarize } from '../progress/metrics'
import { attemptHistory, modes, sessionLabel, topicTitle } from '../practice/engine'
import type { Session } from '../quiz/engine'
import type { Question } from '../../data/schema'

const WeeklyPreview = lazy(() => import('./WeeklyPreview'))
const icons = [ListChecks, Zap, SlidersHorizontal, CircleAlert, CalendarClock, Timer]

export function Dashboard({ sessions }: { sessions: Session[] }) {
  const selected = useCourse(state => state.course)
  const select = useCourse(state => state.select)
  const user = useAccount(state => state.user)
  const summary = useGamification(state => state.scope === user?.scope ? state.summary : null)
  const profile = useGamification(state => state.scope === user?.scope ? state.profile : null)
  const [banks, setBanks] = useState<Record<string, Question[] | null>>({})
  const [showWeekly, setShowWeekly] = useState(false)
  const weekly = useRef<HTMLElement>(null)
  useEffect(() => {
    let mounted = true
    for (const language of languages) void language.load().then(bank => {
      if (mounted) setBanks(previous => ({ ...previous, [language.id]: bank }))
    }).catch(() => { if (mounted) setBanks(previous => ({ ...previous, [language.id]: null })) })
    return () => { mounted = false }
  }, [])
  useEffect(() => {
    const target = weekly.current
    if (!target) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setShowWeekly(true); observer.disconnect() }
    }, { rootMargin: '150px' })
    observer.observe(target)
    return () => observer.disconnect()
  }, [])
  const history = useMemo(() => attemptHistory(sessions), [sessions])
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
  return <div className="dashboard quiz-home page-enter">
    <header className="home-intro">
      <div><h1>Practice. Improve. Compete.</h1>
        <p>Build your programming skills, challenge yourself and climb the leaderboard.</p></div>
      <div className="panel-actions"><Link className="button primary" to={coursePath}>Start Practice <ArrowRight size={17} /></Link>
        <Link className="button secondary" to={dailyPath}><Target size={17} /> Daily Challenge</Link></div>
    </header>
    {active && <section className="panel practice-resume" aria-labelledby="resume-home">
      <div><h2 id="resume-home">Continue practice</h2>
        <p>{resolveCourse(active.language).name} · {topicTitle(active.language, active.topic) ?? 'Mixed topics'} · {sessionLabel(active)}</p>
        <p>{answered} of {active.questionIds.length} answered</p>
        <ProgressBar value={Math.round(100 * answered / active.questionIds.length)} label="Unfinished quiz progress" /></div>
      <Link className="button primary" to={`/quiz/${active.id}`}>Resume Quiz <ArrowRight size={17} /></Link>
    </section>}
    <section aria-labelledby="home-languages"><h2 id="home-languages">Choose a language</h2>
      <div className="home-language-grid">{languages.map(language => {
        const bank = banks[language.id]
        const ids = new Set(bank?.map(question => question.id))
        const topics = language.topics.filter(topic => bank?.some(question => question.topic === topic.id))
        const first = [...history.first.values()].filter(attempt => ids.has(attempt.questionId))
        const resume = active?.language === language.id
        return <article className="panel home-language" key={language.id}>
          <div className="home-language-title"><span className={`course-mark mark-${language.id}`}><CourseMark id={language.id} size={24} /></span>
            <h3>{language.name}</h3></div>
          <p>{bank ? `${ids.size} questions · ${topics.length} topics` : bank === null ? 'Question bank unavailable' : 'Loading question bank…'}</p>
          {bank && <p className="muted">{topics.slice(0, 4).map(topic => topic.title).join(' · ')}{topics.length > 4 && ' · and more'}</p>}
          {first.length >= 5 && <p className="muted">{Math.round(100 * first.filter(attempt => attempt.correct).length / first.length)}% first-answer accuracy</p>}
          <Link className="button secondary" to={resume ? `/quiz/${active.id}` : `/practice/${language.id}`} onClick={() => select(language.id)}>
            {resume ? 'Continue Practice' : `Practice ${language.id === 'c' ? 'C' : 'Python'}`} <ArrowRight size={16} /></Link>
        </article>
      })}</div>
    </section>
    {!active && <section className="panel practice-resume"><div><h2>Recommended: Quick Quiz</h2>
      <p>Warm up with five questions in {resolveCourse(selected).name}.</p></div>
      <Link className="button secondary" to={`${coursePath}?mode=quick`}>Open Quick Quiz <ArrowRight size={16} /></Link></section>}
    <div className="home-language-grid">
      <section className="panel home-goal" aria-labelledby="home-daily">
        <h2 id="home-daily"><Target size={19} /> Daily Challenge</h2>
        <p>Answer five distinct questions with at least one correct answer.</p>
        <ProgressBar value={Math.min(100, Math.round(100 * distinct / target))} label="Daily question goal" />
        <p><strong>{distinct}/{target}</strong> distinct today{summary && ` · ${summary.streak.correct} correct · ${summary.streak.current}-day streak`}</p>
        <p className="muted">{summary?.streak.goalCompleted ? `Verified complete · +${BONUS_XP.dailyGoal} XP earned` :
          summary ? `In progress · +${BONUS_XP.dailyGoal} XP on verified completion` :
            `Local activity · signed-in verified goal earns ${BONUS_XP.dailyGoal} XP`}</p>
        <Link className="button secondary" to={dailyPath}>Start Challenge <ArrowRight size={16} /></Link>
      </section>
      <section className="panel home-goal" aria-labelledby="home-stats">
        <h2 id="home-stats">Your performance</h2>
        {summary ? <p>Level <strong>{summary.level}</strong> · Weekly rank <strong>{summary.ranks.weekly ? `#${summary.ranks.weekly}` : 'Unranked'}</strong></p>
          : <p><strong>{sessions.filter(session => session.status === 'complete').length}</strong> quizzes completed · <strong>{stats.xp}</strong> personal practice XP</p>}
        {!user && <p className="muted">Guest practice stays on this device. {cloudConfig.state === 'configured' &&
          <><Link className="text-link" to="/sign-up">Create an account</Link> to earn verified XP.</>}</p>}
        {user && summary && !profile && <p><Link className="text-link" to="/account">Set up your leaderboard profile</Link></p>}
        {user && !summary && <p className="muted">Verified rewards are unavailable right now.</p>}
        <Link className="button secondary" to="/progress">View Progress <ArrowRight size={16} /></Link>
      </section>
    </div>
    <section aria-labelledby="home-modes"><h2 id="home-modes">Practice modes</h2>
      <div className="practice-grid">{modes.map(({ id, title, description }, index) => {
        const Icon = icons[index]
        return <Link className="panel home-mode" key={id} to={`${coursePath}?mode=${id}`}>
          <Icon size={19} aria-hidden="true" /><div><h3>{title}</h3><p>{description}</p></div><ArrowRight size={16} aria-hidden="true" />
        </Link>
      })}</div>
    </section>
    <section className="panel" ref={weekly} aria-labelledby="weekly-preview">
      <div className="panel-head"><h2 id="weekly-preview">Weekly leaderboard</h2><Link className="button secondary" to="/leaderboard">View Leaderboard</Link></div>
      {showWeekly && <Suspense fallback={<p role="status">Loading rankings…</p>}><WeeklyPreview /></Suspense>}
    </section>
  </div>
}

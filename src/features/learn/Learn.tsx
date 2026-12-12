import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, RotateCcw, Target } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { languages } from '../../data/curriculum'
import { lessonPath, lessonsFor } from '../../data/lesson-index'
import { courseFinalAssessment, coursePracticeSets, courseRevisionSets } from '../../data/practice'
import { sameQuestions } from '../../lib/questions'
import { sectionsFor } from '../../data/course-sections'
import type { Question } from '../../data/schema'
import { play } from '../../services/audio'
import { type LessonProgress } from '../../services/database'
import { startVerifiedAdaptiveSession, startVerifiedSession } from '../gamification/session'
import { ProgressBar } from '../../components/ui'
import { CourseMark } from '../../components/CourseMark'
import type { Session } from '../quiz/engine'
import { latestAttempts } from '../progress/metrics'
import { useQuestionInventory } from '../shared/use-question-inventory'

export default function Learn({ sessions, progress }: { sessions: Session[]; progress: LessonProgress[] }) {
  const { language: id, topic: topicId } = useParams()
  const navigate = useNavigate()
  const [search] = useSearchParams()
  const recommended = search.get('set')
  const [pending, setPending] = useState<string>()
  const [error, setError] = useState('')
  const [bank, setBank] = useState<{ language: string; questions?: Question[] }>()
  const inventory = useQuestionInventory()
  const language = languages.find(l => l.id === id)
  const topic = language?.topics.find(t => t.id === topicId)
  useEffect(() => {
    if (!language || !topic) return
    let current = true
    void language.load().then(questions => {
      if (current) setBank({ language: language.id, questions })
    }).catch(() => {
      if (current) setBank({ language: language.id })
    })
    return () => { current = false }
  }, [language, topic])
  if ((id && !language) || (topicId && !topic)) return <section className="card empty"><h1>Lesson unavailable</h1><Link to="/learn">Back to Learn</Link></section>
  async function start(ids: string[], kind: 'lesson' | 'review' = 'lesson') {
    if (!language || !topic || pending) return
    setPending(ids[0])
    setError('')
    play('click')
    try {
      const session = await startVerifiedSession(language.id, topic.id, ids, kind)
      navigate(`/quiz/${session.id}`)
    } catch { setError('Could not start this lesson. Please try again.') }
    finally { setPending(undefined) }
  }
  /** Revision and the final assessment use the adaptive grading protocol (<=20 questions). */
  async function startAdaptive(ids: string[], mode: 'revision' | 'mixed') {
    if (!language || pending) return
    setPending(ids[0])
    setError('')
    play('click')
    try {
      const session = await startVerifiedAdaptiveSession(ids, mode, language.id)
      navigate(`/quiz/${session.id}`)
    } catch { setError('Could not start this practice. Please try again.') }
    finally { setPending(undefined) }
  }
  if (topic && language) {
    const related = sessions.filter(s => s.language === id && s.topic === topic.id)
    const sets = bank?.language === id ? coursePracticeSets(language.id, topic.id, bank?.questions ?? [], lessonsFor(language.id)) : []
    const misses = [...latestAttempts(related).values()].filter(a => !a.correct).map(a => a.questionId)
    return <div className="page-enter">
      <Link className="text-link back-link" to={`/learn/${language.id}`}><ArrowLeft size={17} /> Learning roadmap</Link>
      <header className="page-heading"><span className="eyebrow accent-text">{language.name} · Level {topic.level}</span><h1>{topic.title}</h1><p>{topic.description}</p></header>
      <nav className="topic-readings" aria-label="Read before practicing">
        {lessonsFor(language.id).filter(lesson => lesson.topic === topic.id || (language.id === 'c' && lesson.id === 'structures-files' && ['structures', 'files'].includes(topic.id))).map(lesson =>
          <Link className="button secondary" key={lesson.id} to={lessonPath(lesson.id, language.id)}><BookOpen size={17} aria-hidden="true" /> Read: {lesson.title}</Link>)}
      </nav>
      {sets.length === 0 ? <section className="card detail">
        {bank?.language === id ? <><p role="alert">Practice sets could not be loaded.</p><button className="button secondary" onClick={() => location.reload()}>Reload</button></> : <p role="status">Loading practice sets…</p>}
      </section> : <>
        <section className="lesson-intro"><span className="stat-icon violet"><BookOpen size={22} /></span><div><h2>Practice at your pace</h2><p>{inventory?.practice.byTopic[`${language.id}:${topic.id}`] ?? topic.questionCount} practice questions across short sets, with an explanation after each answer.</p></div></section>
        <div className="card practice-list">
          {sets.map(({ title, difficulty, ids }, index) => {
            const matching = related.filter(s => s.kind === 'lesson' && sameQuestions(s.questionIds, ids))
            const active = matching.find(s => s.status === 'active')
            const complete = matching.some(s => s.status === 'complete')
            const label = active ? 'Resume quiz' : complete ? 'Practice again' : index === 0 ? 'Start quiz' : 'Start practice'
            return <div className={`practice-row${recommended === ids[0] ? ' practice-recommended' : ''}`} key={ids[0]}>
              <span className="level-number">{complete && !active ? <Check size={17} /> : String(index + 1).padStart(2, '0')}</span>
              <span className="topic-copy"><strong>{title}</strong><small><span className="practice-meta">{difficulty}</span> · {active ? `${active.attempts.length}/${ids.length} answered` : `${ids.length} ${ids.length === 1 ? 'question' : 'questions'}`}{recommended === ids[0] && ' · Related set'}</small></span>
              <button className={`button ${index === 0 || active ? 'primary' : 'secondary'}`} disabled={Boolean(pending)}
                aria-label={index > 0 ? `${label}: ${difficulty} ${title.toLowerCase()}` : undefined} onClick={() => void start(ids)}>
                {pending === ids[0] ? 'Opening quiz…' : label} <ArrowRight size={16} />
              </button>
            </div>
          })}
        </div>
        {misses.length > 0 && <button className="button secondary topic-review" disabled={Boolean(pending)} onClick={() => void start(misses, 'review')}><RotateCcw size={17} /> Review {misses.length} {misses.length === 1 ? 'missed question' : 'missed questions'}</button>}
      </>}
      {error && <p role="alert">{error}</p>}
    </div>
  }
  const entries = language ? lessonsFor(language.id) : []
  const completedLessons = new Set(progress.filter(item => item.completedAt !== null).map(item => item.lessonId))
  const completedCount = entries.filter(lesson => completedLessons.has(lesson.id)).length
  const latestLesson = progress[0]
  const nextLesson = (latestLesson?.completedAt === null ? entries.find(lesson => lesson.id === latestLesson.lessonId) : undefined)
    ?? entries.find(lesson => !completedLessons.has(lesson.id)) ?? entries[0]
  const sections = language ? sectionsFor(language.id, entries) : []
  const practiced = sessions.filter(session => session.attempts.length > 0).length
  const revisionSets = language ? courseRevisionSets(language.id) : []
  const assessment = language ? courseFinalAssessment(language.id) : undefined
  return <div className="page-enter">
    {language && <Link className="text-link back-link" to="/learn"><ArrowLeft size={17} /> All courses</Link>}
    <header className="page-heading"><h1>{language?.name ?? 'Learn'}</h1><p>{language?.description ?? 'Choose a course and work through short, focused lessons.'}</p></header>
    {language ? <div className="learn-layout">
      <section className="learn-main" aria-label={`${language.name} course`}>
        <div className="course-summary-row">
          <div className="course-summary-copy">
            <strong>{completedCount} of {entries.length} lessons complete</strong>
            <ProgressBar label={`Completed ${language.name} lessons`} value={entries.length ? Math.round(completedCount / entries.length * 100) : 0} />
            <span className="muted">{practiced} practice {practiced === 1 ? 'session' : 'sessions'} started · {sessions.reduce((total, session) => total + session.attempts.length, 0)} answers saved</span>
          </div>
          <Link className="button primary" to={lessonPath(nextLesson.id, language.id)}>{completedCount === entries.length ? 'Review lessons' : progress.length ? 'Continue learning' : 'Start first lesson'} <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
        {sections.map((section, sectionIndex) => {
          const sectionDone = section.lessons.filter(lesson => completedLessons.has(lesson.id)).length
          return <details className="syllabus-block" open key={section.title}>
            <summary>
              <span className="syllabus-index" aria-hidden="true">{String(sectionIndex + 1).padStart(2, '0')}</span>
              <span className="grow"><strong>{section.title}</strong><span className="muted">{section.note}</span></span>
              <span className="mono-figure">{sectionDone}/{section.lessons.length}</span>
            </summary>
            <ul className="lesson-rows">
              {section.lessons.map(lesson => {
                const complete = completedLessons.has(lesson.id)
                const activity = progress.find(item => item.lessonId === lesson.id)
                const isNext = lesson.id === nextLesson.id
                return <li key={lesson.id} className={isNext ? 'is-next' : ''}>
                  <span className={`lesson-state ${complete ? 'done' : isNext ? 'next' : ''}`} aria-hidden="true">
                    {complete ? <Check size={13} /> : isNext ? <ArrowRight size={13} /> : null}
                  </span>
                  <Link className="grow lesson-row-copy" to={lessonPath(lesson.id, language.id)}>
                    <strong>{lesson.title}</strong>
                    <span className="muted">{lesson.minutes} min read · {topicTitle(language, lesson.topic)}</span>
                  </Link>
                  <span className="lesson-row-actions">
                    <Link className="row-link" to={lessonPath(lesson.id, language.id)}>Read</Link>
                    <Link className="row-link" to={`/learn/${language.id}/${lesson.topic}`}>Practice</Link>
                  </span>
                  <span className="lesson-row-state">{complete ? 'Complete' : isNext ? 'In progress' : activity ? 'Visited' : 'Open'}</span>
                </li>
              })}
            </ul>
          </details>
        })}
        {(revisionSets.length > 0 || assessment) && <section className="panel" aria-labelledby="revision-title">
          <div className="panel-head"><h2 id="revision-title">Revision and assessment</h2></div>
          <p className="muted">Revisit a whole section, or check your understanding of the complete course.</p>
          <div className="topic-readings">
            {revisionSets.map(set => <button className="button secondary" type="button" key={set.key} disabled={Boolean(pending)}
              onClick={() => void startAdaptive(set.ids, 'revision')}>{set.title} · {set.ids.length} questions</button>)}
            {assessment && <button className="button primary" type="button" disabled={Boolean(pending)}
              onClick={() => void startAdaptive(assessment.ids, 'mixed')}>{assessment.title} · {assessment.ids.length} questions</button>}
          </div>
          {error && <p role="alert">{error}</p>}
        </section>}
      </section>
      <aside className="learn-aside">
        <section className="panel" aria-labelledby="position-title">
          <div className="panel-head"><h2 id="position-title">Your position</h2></div>
          <ul className="position-list">
            <li><span>Lessons completed</span><strong>{completedCount} of {entries.length}</strong></li>
            <li><span>Practice sessions</span><strong>{practiced}</strong></li>
            <li><span>Answers saved</span><strong>{sessions.reduce((total, session) => total + session.attempts.length, 0)}</strong></li>
            <li><span>Current lesson</span><strong>{nextLesson.title}</strong></li>
          </ul>
          <Link className="button primary position-action" to={lessonPath(nextLesson.id, language.id)}>Resume current lesson <ArrowRight size={15} /></Link>
          <p className="muted small-note">Progress comes from your saved sessions on this device. Every lesson stays open.</p>
        </section>
        <section className="panel" aria-labelledby="library-title">
          <div className="panel-head"><h2 id="library-title">More to study</h2></div>
          <Link className="aside-link" to="/library"><BookOpen size={16} aria-hidden="true" /><span className="grow"><strong>Published library</strong><span className="muted">Quizzes and the daily challenge</span></span><ChevronRight size={15} /></Link>
          <Link className="aside-link" to="/adaptive"><Target size={16} aria-hidden="true" /><span className="grow"><strong>Personalized practice</strong><span className="muted">Built from your saved answers</span></span><ChevronRight size={15} /></Link>
        </section>
      </aside>
    </div> : <section aria-label="Courses" className="roadmap">
      {languages.map(l => {
        const courseLessons = lessonsFor(l.id)
        const courseDone = courseLessons.filter(lesson => completedLessons.has(lesson.id)).length
        return <Link key={l.id} className="card language-card" to={`/learn/${l.id}`} onClick={() => play('click')}><span className={`language-mark mark-${l.id}`} aria-hidden="true"><CourseMark id={l.id} size={28} /></span><span className="language-copy"><strong>{l.name}</strong><small>{courseLessons.length} lessons · {courseDone} complete</small></span><ChevronRight className="language-arrow" size={20} /></Link>
      })}
    </section>}
  </div>
}
function topicTitle(language: typeof languages[number], id: string) {
  return language.topics.find(topic => topic.id === id)?.title ?? id
}

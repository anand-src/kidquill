import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { resolveCourse } from '../../data/curriculum'
import { useCourse } from '../../stores/course'
import { lessonsFor } from '../../data/lesson-index'
import type { Question } from '../../data/schema'
import { readAdaptiveRecords, type LessonProgress } from '../../services/database'
import type { Session } from '../quiz/engine'
import { collectEvidence, conceptsFor } from './engine/evidence'
import { calculateMastery } from './engine/mastery'
import { analyzeMisconceptions } from './engine/misconceptions'
import { recommendPractice } from './engine/recommendations'
import { revisionQueue, utcDay, dayMs } from './engine/revision'

export interface LearningProps { sessions: Session[]; lessons: LessonProgress[]; language?: string }

export function useLearningModel({ sessions, lessons, language }: LearningProps) {
  const selected = useCourse(state => state.course)
  const course = resolveCourse(language ?? selected)
  const scopedSessions = useMemo(() => sessions.filter(session => session.language === course.id && !session.assessment), [sessions, course.id])
  const scopedLessons = useMemo(() => {
    const ids = new Set(lessonsFor(course.id).map(lesson => lesson.id))
    return lessons.filter(lesson => ids.has(lesson.lessonId))
  }, [lessons, course.id])
  const [bank, setBank] = useState<Question[]>()
  const [failed, setFailed] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const records = useLiveQuery(() => readAdaptiveRecords().catch(() => null))
  useEffect(() => {
    let active = true
    setBank(undefined)
    setFailed(false)
    void course.load().then(questions => { if (active) setBank(questions) }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [course])
  useEffect(() => {
    const update = () => setNow(Date.now())
    const timeout = setTimeout(update, (utcDay(now) + 1) * dayMs - now + 100)
    window.addEventListener('focus', update)
    return () => { clearTimeout(timeout); window.removeEventListener('focus', update) }
  }, [now])
  const evidence = useMemo(() => bank && records ? collectEvidence(scopedSessions, bank, scopedLessons, records.hints) : undefined,
    [scopedSessions, bank, scopedLessons, records])
  const model = useMemo(() => {
    if (!bank || !evidence || !records) return undefined
    const topics = calculateMastery(evidence, course.topics.map(topic => topic.id), 'topic')
    const conceptIds = [...new Set(bank.flatMap(conceptsFor))].filter(id => !course.topics.some(topic => topic.id === id))
    const concepts = calculateMastery(evidence, conceptIds, 'concept')
    const revision = revisionQueue(evidence, records.postponements, now)
    return {
      bank, evidence, topics, concepts, revision, now,
      misconceptions: analyzeMisconceptions(evidence),
      recommendation: recommendPractice(evidence, topics, revision),
    }
  }, [bank, evidence, records, now])
  return { model, failed: failed || records === null, course, bank }
}

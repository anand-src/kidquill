import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { languages } from '../../data/curriculum'
import type { Question } from '../../data/schema'
import { readAdaptiveRecords, type LessonProgress } from '../../services/database'
import type { Session } from '../quiz/engine'
import { collectEvidence, conceptsFor } from './engine/evidence'
import { calculateMastery } from './engine/mastery'
import { analyzeMisconceptions } from './engine/misconceptions'
import { recommendPractice } from './engine/recommendations'
import { revisionQueue, utcDay, dayMs } from './engine/revision'

const course = languages[0]
export interface LearningProps { sessions: Session[]; lessons: LessonProgress[] }

export function useLearningModel({ sessions, lessons }: LearningProps) {
  const [bank, setBank] = useState<Question[]>()
  const [failed, setFailed] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const records = useLiveQuery(() => readAdaptiveRecords().catch(() => null))
  useEffect(() => {
    let active = true
    void course.load().then(questions => { if (active) setBank(questions) }).catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [])
  useEffect(() => {
    const update = () => setNow(Date.now())
    const timeout = setTimeout(update, (utcDay(now) + 1) * dayMs - now + 100)
    window.addEventListener('focus', update)
    return () => { clearTimeout(timeout); window.removeEventListener('focus', update) }
  }, [now])
  const evidence = useMemo(() => bank && records ? collectEvidence(sessions, bank, lessons, records.hints) : undefined,
    [sessions, bank, lessons, records])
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
  return { model, failed: failed || records === null }
}

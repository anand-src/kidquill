import type { LearningEvidence } from './evidence'
import type { Mastery } from './mastery'
import type { RevisionItem } from './revision'
import { topicReadings } from './practice'
import type { PracticeMode } from '../modes'

export function recommendPractice(evidence: LearningEvidence, topics: Mastery[], revision: RevisionItem[]) {
  const weak = topics.filter(item => item.score !== null && item.score < 0.7)
    .sort((a, b) => a.score! - b.score! || a.id.localeCompare(b.id, 'en'))
  const due = revision.filter(item => item.status !== 'upcoming').length
  const topic = weak[0]?.id
  const lessonId = topic ? topicReadings[topic]?.find(id => !evidence.lessons.some(lesson => lesson.lessonId === id && lesson.completedAt !== null)) : undefined
  const mode: PracticeMode = evidence.first.length < 5 ? 'diagnostic' : due ? 'revision' : weak.length ? 'weak' : 'mixed'
  const reason = mode === 'diagnostic' ? 'A short beginner quiz helps establish a starting point.'
    : mode === 'revision' ? `${due} ${due === 1 ? 'question is' : 'questions are'} ready to revisit.`
      : mode === 'weak' ? 'Recent first answers point to topics worth practicing again.'
        : 'Build on what you know with a mix of familiar and suitable new problems.'
  return { mode, reason, weak, due, lessonId }
}

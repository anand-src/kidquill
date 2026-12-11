import type { Question } from '../../../data/schema'
import type { PracticeMode } from '../modes'
import { difficultyLevels, recommendDifficulty } from './difficulty'
import { conceptsFor, type LearningEvidence } from './evidence'
import type { Mastery } from './mastery'
import { dayMs, type RevisionItem } from './revision'

export const topicReadings: Record<string, string[]> = {
  fundamentals: ['program-structure', 'output-comments'], variables: ['variables-types', 'conversions-constants'],
  io: ['input-output'], operators: ['operators-booleans', 'conversions-constants'], conditions: ['conditionals'],
  loops: ['loops'], arrays: ['arrays'], strings: ['strings'], functions: ['functions'], pointers: ['pointers'],
  structures: ['structures-files'], files: ['structures-files'],
}

// These questions require concepts introduced outside their home topic.
const prerequisites: Record<string, string[]> = {
  'c-io-read': ['pointers'], 'c-io-practice-file-error': ['structures-files'],
  'c-conditions-practice-null-guard': ['pointers'], 'c-conditions-practice-pointer-test': ['pointers'],
  'c-conditions-practice-break-scope': ['loops'], 'c-conditions-practice-continue-switch': ['loops'],
  'c-functions-practice-return-struct': ['structures-files'],
  'c-functions-practice-pointer-argument': ['pointers'],
  'c-structures-pointer-member': ['pointers'], 'c-structures-array-member': ['arrays'],
  'c-structures-parameter': ['functions'], 'c-files-line-read': ['input-output', 'loops', 'arrays'],
}
const untaught = /matrix|callback|const-integer|enum-constant|recursion|base-case|internal-linkage|arithmetic-void|byte-count|(?:^|-)vla$/

export function allocateMixed(size: number) {
  const weights = [6, 3, 1]
  const quotas = weights.map(weight => Math.floor(size * weight / 10))
  const remainderOrder = weights.map((weight, index) => ({ index, remainder: size * weight % 10 }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index)
  for (const item of remainderOrder.slice(0, size - quotas.reduce((sum, quota) => sum + quota, 0))) quotas[item.index]++
  return quotas
}

export function selectPractice({
  bank, evidence, topics, concepts, revision, mode, size, now, quizFirst = false,
}: {
  bank: Question[]; evidence: LearningEvidence; topics: Mastery[]; concepts: Mastery[]
  revision: RevisionItem[]; mode: PracticeMode; size: number; now: number; quizFirst?: boolean
}) {
  const studied = new Set(evidence.lessons.filter(item => item.objectiveIds.length).map(item => item.lessonId))
  const completed = new Set(evidence.lessons.filter(item => item.completedAt !== null).map(item => item.lessonId))
  const due = revision.filter(item => item.status !== 'upcoming')
  const effective = evidence.first.length < 5 && ['weak', 'mixed', 'challenge'].includes(mode) ? 'diagnostic' : mode
  const levels = new Map([...new Set(bank.map(q => q.topic))].map(topic => [topic, recommendDifficulty(evidence, topic).level]))
  const difficulty = (item: Question) => difficultyLevels.indexOf(item.difficulty)
  const studiedTopic = (item: Question) => !quizFirst && topicReadings[item.topic]?.some(id => studied.has(id))
  const eligible = bank.filter(item => {
    if (quizFirst) return difficulty(item) <= difficultyLevels.indexOf(levels.get(item.topic) ?? 'beginner')
    if (untaught.test(item.id) || prerequisites[item.id]?.some(id => !studied.has(id))) return false
    if (difficulty(item) > difficultyLevels.indexOf(levels.get(item.topic) ?? 'beginner')) return false
    if (item.difficulty !== 'beginner' && !studiedTopic(item)) return false
    if (item.difficulty === 'advanced' && !topicReadings[item.topic]?.every(id => completed.has(id))) return false
    return !['structures', 'files', 'pointers', 'strings'].includes(item.topic) || studiedTopic(item)
  })
  const weak = new Set([...topics, ...concepts].filter(item => item.score !== null && item.score < 0.7).map(item => item.id))
  const recent = (item: Question) => (evidence.latest.get(item.id)?.at ?? -Infinity) > now - 3 * dayMs
  const rank = (a: Question, b: Question) =>
    (quizFirst ? Number(evidence.latest.has(a.id)) - Number(evidence.latest.has(b.id)) : 0) ||
    Number(recent(a)) - Number(recent(b)) ||
    Number(Boolean(studiedTopic(b))) - Number(Boolean(studiedTopic(a))) || difficulty(a) - difficulty(b) ||
    a.level - b.level || a.id.localeCompare(b.id, 'en')
  const eligibleSorted = [...eligible].sort(rank)
  const earlyTopics = quizFirst ? [...levels.keys()] : ['fundamentals', 'variables', 'operators', 'io']
  const diagnosticGroups = earlyTopics.map(topic => eligibleSorted.filter(item => item.difficulty === 'beginner' && item.topic === topic && !prerequisites[item.id]))
  const basics = Array.from({ length: Math.max(...diagnosticGroups.map(group => group.length)) }, (_, index) =>
    diagnosticGroups.flatMap(group => group[index] ? [group[index]] : [])).flat()
  const weakQuestions = eligibleSorted.filter(item => conceptsFor(item).some(id => weak.has(id)))
  const challenge = eligibleSorted.filter(item => item.difficulty !== 'beginner')
    .sort((a, b) => Number(recent(a)) - Number(recent(b)) || difficulty(b) - difficulty(a) || rank(a, b))
  const selected = new Map<string, Question>()
  const availableIds = new Set(bank.map(question => question.id))
  function pick(pool: Question[], count: number) {
    let available = Math.min(size - selected.size, count)
    for (const item of pool) {
      if (available <= 0) break
      if (selected.has(item.id) || (quizFirst && !availableIds.has(item.id))) continue
      selected.set(item.id, item)
      available--
    }
  }
  const dueQuestions = due.map(item => item.latest.question)
  if (effective === 'diagnostic') pick(basics, size)
  if (effective === 'weak') pick(weakQuestions, size)
  if (effective === 'challenge') pick(challenge, size)
  if (effective === 'lessons') pick(eligibleSorted.filter(item => topicReadings[item.topic]?.some(id => completed.has(id))), size)
  if (effective === 'revision') pick(dueQuestions, size)
  if (effective === 'mistakes') pick([...evidence.latest.values()].filter(item => !item.correct)
    .sort((a, b) => b.at - a.at || a.questionId.localeCompare(b.questionId, 'en')).map(item => item.question), size)
  if (effective === 'mixed') {
    const [weakSize, revisionSize, challengeSize] = allocateMixed(size)
    pick(weakQuestions, weakSize)
    pick(dueQuestions, revisionSize)
    pick(challenge, challengeSize)
    pick(weakQuestions, size)
    pick(dueQuestions, size)
    pick(eligibleSorted, size)
  }
  return { questions: [...selected.values()], mode: effective }
}

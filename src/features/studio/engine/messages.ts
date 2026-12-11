export type IssueSeverity = 'error' | 'warning'
export interface FriendlyIssue {
  /** Editor field this issue belongs to, when it can be determined. */
  field?: string
  text: string
  severity: IssueSeverity
}

const labels: Record<string, string> = {
  id: 'Stable ID', title: 'Title', language: 'Course', topic: 'Topic', lessonId: 'Associated lesson',
  level: 'Level', type: 'Question type', difficulty: 'Difficulty', question: 'Question text',
  code: 'Code', options: 'Answer options', correctOptionIds: 'Correct answer', explanation: 'Explanation',
  hint: 'Hint', tags: 'Tags', objective: 'Learning objective', references: 'References',
  misconceptions: 'Misconceptions', verification: 'Verification', quizId: 'Quiz', date: 'Date',
  timezone: 'Timezone', order: 'Order', questions: 'Questions', format: 'Format',
  timeLimitMinutes: 'Time limit', description: 'Description', definition: 'Definition',
  markdown: 'Markdown', provenance: 'Provenance', prerequisites: 'Prerequisites',
}

export function fieldLabel(field: string) {
  return labels[field] ?? `${field[0]?.toUpperCase() ?? ''}${field.slice(1)}`
}

function fieldFromPath(path: string): string | undefined {
  const parts = path.split('.').filter(part => part && part !== 'data' && part !== 'document')
  for (let index = parts.length - 1; index >= 0; index--) {
    if (labels[parts[index]]) return parts[index]
  }
  return parts.at(-1)
}

const exact: Record<string, { field?: string; text: string }> = {
  'Unknown language.': { field: 'language', text: 'Choose a course for this content.' },
  'Topic does not belong to the selected language.': { field: 'topic', text: 'Choose a topic that belongs to the selected course.' },
  'The stable question ID must match the document ID.': { field: 'id', text: 'The question ID and the content ID must match.' },
  'The inline- prefix is reserved for questions authored inside a quiz.': { field: 'id', text: 'The inline- prefix is reserved for questions written inside a quiz.' },
  'Invalid question topic or language.': { field: 'topic', text: 'Choose a topic from the selected course.' },
  'Unknown topic objective.': { field: 'objective', text: 'Choose a learning objective from the selected topic.' },
  'Use unique concept tags from the topic.': { field: 'tags', text: 'Use unique concept tags listed on the selected topic.' },
  'Answer options repeat after normalization.': { field: 'options', text: 'Two answer options are the same. Make each option distinct.' },
  'Question, explanation and options require non-blank text within the length limit.': { field: 'question', text: 'Question text, every option and the explanation must be filled in and within the length limit.' },
  'Question code exceeds 20,000 characters.': { field: 'code', text: 'The code snippet is too long. Keep it under 20,000 characters.' },
  'The hint exceeds 12,000 characters.': { field: 'hint', text: 'The hint is too long. Keep it under 12,000 characters.' },
  'Add at least one question before publication.': { field: 'questions', text: 'Add at least one question to the quiz.' },
  'The quiz topic must belong to the selected course.': { field: 'topic', text: 'Choose a quiz topic from the selected course.' },
  'The linked lesson must belong to the selected course.': { field: 'lessonId', text: 'Choose a lesson from the selected course.' },
  'The scheduled quiz has no questions.': { field: 'quizId', text: 'The selected quiz has no questions. Add questions before scheduling it.' },
  'A multiple-answer question needs at least two correct options and one distractor.': { field: 'correctOptionIds', text: 'Select at least two correct options and leave at least one distractor.' },
  'A single-answer question needs exactly one correct option.': { field: 'correctOptionIds', text: 'Select exactly one correct answer.' },
  'Answer options repeat after whitespace normalization.': { field: 'options', text: 'Two answer options are the same. Make each option distinct.' },
  'Every correct answer must reference an option in this question.': { field: 'correctOptionIds', text: 'Select a correct answer from the available options.' },
  'The authored explanation is too short to be useful.': { field: 'explanation', text: 'Write a short explanation that helps a beginner understand the answer.' },
  'Question text contains markup or active content. Store plain text only.': { field: 'question', text: 'Remove HTML or active content. Plain text only.' },
  'Invalid answer options or missing code': { field: 'options', text: 'Check the answer options and add the code snippet this question type requires.' },
}

function humanizeZod(message: string) {
  if (/invalid/i.test(message)) return 'This value is not valid.'
  if (/at least 1 character|too small|nonempty/i.test(message)) return 'This field is required.'
  if (/at most|too big|too large/i.test(message)) return 'This value is too long.'
  if (/expected (number|string|object|array|boolean)/i.test(message)) return 'This value has the wrong format.'
  if (/unrecognized key/i.test(message)) return 'This field is not supported here.'
  if (/invalid url/i.test(message)) return 'Enter a complete, valid URL.'
  return message
}

/**
 * Turns schema and content diagnostics into a short, actionable sentence while
 * keeping the field association for inline display.
 */
export function friendlyIssue(raw: string, severity: IssueSeverity = 'error'): FriendlyIssue {
  const message = raw.trim()
  if (exact[message]) return { ...exact[message], severity }
  const duplicate = /^Duplicate of (.+)\.$/.exec(message)
  if (duplicate) return { field: 'question', severity, text: `This question duplicates ${duplicate[1]}. Change the wording or confirm the duplicate is intentional.` }
  const similar = /^Similar wording to (.+); review before approval\.$/.exec(message)
  if (similar) return { field: 'question', severity, text: `This looks similar to ${similar[1]}. Review both before approval.` }
  const path = /^([\w.]+): (.+)$/.exec(message)
  if (path) {
    const field = fieldFromPath(path[1])
    return { field, severity, text: `${field ? fieldLabel(field) : 'Content'}: ${humanizeZod(path[2])}` }
  }
  return { severity, text: message }
}

export function friendlyIssues(messages: readonly string[], severity: IssueSeverity = 'error') {
  return messages.map(message => friendlyIssue(message, severity))
}

/** Merges issues that share the same field so a form shows one message per input. */
export function issuesByField(issues: readonly FriendlyIssue[]) {
  const map = new Map<string, FriendlyIssue[]>()
  for (const issue of issues) {
    if (!issue.field) continue
    map.set(issue.field, [...(map.get(issue.field) ?? []), issue])
  }
  return map
}

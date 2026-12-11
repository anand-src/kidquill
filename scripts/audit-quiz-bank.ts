import { languages } from '../src/data/curriculum'
import { questionSchema } from '../src/data/schema'

const seen = new Set<string>()
const report = []
for (const language of languages) {
  const bank = await language.load()
  const topicIds = new Set(language.topics.map(topic => topic.id))
  const formats: Record<string, number> = {}
  const difficulties: Record<string, number> = {}
  const shortExplanations = []
  for (const item of bank) {
    const question = questionSchema.parse(item)
    if (seen.has(question.id) || question.language !== language.id || !topicIds.has(question.topic)) {
      throw new Error(`Duplicate or unmapped question: ${question.id}`)
    }
    const normalizedOptions = question.options.map(option => option.text.trim().replace(/\s+/g, ' '))
    if (new Set(normalizedOptions).size !== normalizedOptions.length || !question.explanation.trim()) {
      throw new Error(`Invalid options or explanation: ${question.id}`)
    }
    seen.add(question.id)
    formats[question.type] = (formats[question.type] ?? 0) + 1
    difficulties[question.difficulty] = (difficulties[question.difficulty] ?? 0) + 1
    if (question.explanation.trim().length < 45) shortExplanations.push({ id: question.id, text: question.explanation })
  }
  report.push({ language: language.id, questions: bank.length, formats, difficulties, explanationsUnder45Characters: shortExplanations })
}
console.log(JSON.stringify(report, null, 2))

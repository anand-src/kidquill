import type { Question } from '../../data/schema'
import { topicTitle } from '../practice/engine'

export function answerText(question: Question, ids: readonly string[]) {
  return question.options.filter(option => ids.includes(option.id)).map(option => option.text).join(' · ')
}

export function Explanation({ question }: { question: Question }) {
  return <div className="answer-explanation">
    <p><strong>{question.type === 'output' ? 'Correct output' : 'Correct answer'}:</strong> <span className={question.type === 'output' ? 'quiz-output' : undefined}>{answerText(question, question.correctOptionIds)}</span></p>
    <h3>Explanation</h3>
    <p>{question.explanation.split('`').map((text, index) => index % 2 ? <code key={index}>{text}</code> : text)}</p>
    <p><strong>Key concept:</strong> {topicTitle(question.language, question.topic) ?? question.topic}
      {question.tags.length > 0 && ` · ${question.tags.map(tag => tag.replaceAll('-', ' ')).join(', ')}`}</p>
  </div>
}

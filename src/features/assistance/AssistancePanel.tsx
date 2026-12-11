import { useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { Question } from '../../data/schema'
import type { LessonId } from '../../data/lesson-index'
import { grade, shuffleOptions } from '../quiz/engine'
import { generateExercise } from './engine/exercises'
import { prepareAssistance, selectSimilarQuestion, type AssistanceRequest, type ExplanationLanguage, type Style } from './engine/assistance'

type Props =
  | { lessonId: LessonId }
  | { question: Question; attempt?: { selected: string[]; correct: boolean }; seen: string[]; onHint: () => void }

type AuthoredCard = ReturnType<typeof prepareAssistance>['curated']

/**
 * Deterministic study support. Every response is an authored card selected locally from the
 * curriculum. No model, provider, network request or credential is involved.
 */
export default function AssistancePanel(props: Props) {
  const id = useId()
  const [language, setLanguage] = useState<ExplanationLanguage>('en')
  const [style, setStyle] = useState<Style>('simple')
  const [level, setLevel] = useState<0 | 1 | 2 | 3>(0)
  const [result, setResult] = useState<AuthoredCard>()
  const [message, setMessage] = useState('')
  const [similar, setSimilar] = useState<Question>()
  const [pick, setPick] = useState<string[]>()
  const [selection, setSelection] = useState<string[]>([])
  const offered = useRef(new Set<string>())
  const exerciseRound = useRef(0)
  const answered = 'question' in props && Boolean(props.attempt)
  const canGenerate = 'question' in props && props.question.language === 'c' &&
    ['variables','operators','loops'].includes(props.question.topic)

  function explain(type: AssistanceRequest['type'], hintLevel?: 1 | 2 | 3) {
    const params = { id: crypto.randomUUID(), language }
    let request: AssistanceRequest
    if ('lessonId' in props && type === 'code') request = { ...params, type, lessonId: props.lessonId }
    else if ('question' in props && type === 'hint' && hintLevel && !props.attempt) {
      request = { ...params, type, question: props.question, level: hintLevel }
      props.onHint()
      setLevel(hintLevel)
    } else if ('question' in props && props.attempt && (type === 'mistake' || type === 'simplify')) {
      request = { ...params, type, question: props.question, selected: props.attempt.selected, style }
    } else return
    try {
      const prepared = prepareAssistance(request)
      const card = prepared.choices[0] ?? prepared.curated
      setResult(card)
      setMessage('')
    } catch {
      setMessage('This authored guidance is not available for the selected question.')
    }
  }

  function generate() {
    if (!('question' in props) || !props.attempt) return
    const seed = Array.from(props.question.id).reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261)
    const exercise = generateExercise(props.question, seed + exerciseRound.current++)
    if (!exercise) return
    setSimilar(exercise)
    setPick(undefined)
    setSelection([])
    setMessage('')
  }

  async function another() {
    if (!('question' in props) || !props.attempt) return
    try {
      const { resolveCourse } = await import('../../data/curriculum')
      const next = selectSimilarQuestion(await resolveCourse(props.question.language).load(), props.question, new Set([...props.seen, ...offered.current]))
      setSimilar(next)
      setPick(undefined)
      setSelection([])
      if (next) offered.current.add(next.id)
      setMessage(next ? '' : 'No similar verified question at this difficulty is available.')
    } catch {
      setMessage('Could not load similar practice.')
    }
  }

  const visible = result && !(result.type === 'hint' && answered)
  return <details className="card">
    <summary className="button quiet">Learning assistance · authored guidance</summary>
    <p>Study cards and practice templates are authored by Kidquill and run on this device.</p>
    <div className="adaptive-controls">
      <label htmlFor={`${id}-language`}>Explanation language</label>
      <select id={`${id}-language`} value={language} onChange={event => setLanguage(event.target.value as ExplanationLanguage)}>
        <option value="en">English</option><option value="hi">हिन्दी (Hindi)</option><option value="hinglish">Hinglish</option>
      </select>
      {answered && <><label htmlFor={`${id}-style`}>Explanation style</label>
        <select id={`${id}-style`} value={style} onChange={event => setStyle(event.target.value as Style)}>
          <option value="simple">Simple</option><option value="step-by-step">Step-by-step</option>
          <option value="exam">Exam recap</option><option value="code">Code reasoning</option>
        </select></>}
    </div>
    <div className="toolbar">
      {'lessonId' in props ? <button className="button secondary" onClick={() => explain('code')}>Explain code</button>
        : props.attempt ? <>
          {!props.attempt.correct && <button className="button secondary" onClick={() => explain('mistake')}>Explain my mistake</button>}
          <button className="button secondary" onClick={() => explain('simplify')}>{style === 'simple' ? 'Explain simply' : 'Explain answer'}</button>
          <button className="button secondary" onClick={() => void another()}>Similar question</button>
          {canGenerate && <button className="button secondary" onClick={generate}>New practice example</button>}
        </> : <button className="button secondary" onClick={() => explain('hint', level === 0 ? 1 : level === 1 ? 2 : 3)}>
          {level === 0 ? 'Hint level 1' : level === 1 ? 'Hint level 2' : level === 2 ? 'Hint level 3' : 'Repeat level 3 hint'}
        </button>}
    </div>
    <div role="status">
      {message}
      {visible && <div>
        <p><strong>Authored guidance · {result.language === 'en' ? 'English' : result.language === 'hi' ? 'Hindi' : 'Hinglish'}</strong></p>
        <p>{result.explanation}</p>
        {result.reasoningSteps.length > 0 && <ol>{result.reasoningSteps.map(step => <li key={step}>{step}</li>)}</ol>}
      </div>}
    </div>
    {visible && 'question' in props && <Link className="button quiet" to={`/practice/${props.question.language}/${props.question.topic}`}>Practice this topic</Link>}
    {similar && <section>
      <h3>{similar.id.startsWith('c17-v1-') ? 'Template practice' : 'Similar verified question'} · unscored</h3>
      <p>{similar.question}</p>
      {similar.code && <pre className="reading-output">{similar.code}</pre>}
      <div className="option-list">{shuffleOptions(similar, similar.id).map(option => <button className="answer"
        key={option.id} disabled={pick !== undefined}
        aria-pressed={similar.type === 'multiple' ? (pick ?? selection).includes(option.id) : undefined}
        onClick={() => {
          if (similar.type !== 'multiple') setPick([option.id])
          else setSelection(ids => ids.includes(option.id) ? ids.filter(id => id !== option.id) : [...ids, option.id])
        }}>{option.text}</button>)}</div>
      {similar.type === 'multiple' && !pick && <button className="button secondary" disabled={!selection.length} onClick={() => setPick(selection)}>Check practice answer</button>}
      {pick && <p role="status">{grade(similar, pick) ? 'Correct. ' : 'Not quite. '}{similar.explanation}</p>}
    </section>}
  </details>
}

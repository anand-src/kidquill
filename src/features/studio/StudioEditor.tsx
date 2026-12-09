import { useEffect, useState } from 'react'
import { CodeBlock } from '../../components/CodeBlock'
import { LessonBody } from '../learn/LessonBody'
import { LessonMarkdown } from '../learn/LessonMarkdown'
import type { Question } from '../../data/schema'
import { questionSchema } from '../../data/schema'
import type { Catalog, ContentKind, Document } from './engine/content'
import { validateDocument } from './engine/content'
import { newDocument } from './engine/catalog'

const fields: Record<ContentKind, string[]> = {
  language: ['description'],
  topic: ['language', 'description', 'order', 'objectives', 'tags', 'prerequisites'],
  lesson: ['language','topic','description','definition','objectives','markdown','explanation','syntax','example','input','output','mistakes','takeaway','references','relatedSets'],
  question: ['language','topic','level','type','difficulty','question','code','options','correctOptionIds','explanation','hint','tags','objective','references','misconceptions','verification'],
  set: ['language','topic','lessonId','questionIds'],
  settings: ['releaseLabel','notes'],
  quiz: ['language','topic','lessonId','description','difficulty','format','timeLimitMinutes','questions'],
  daily: ['quizId','date','timezone'],
}
const questionFields = new Set(fields.question.slice(0, 12))
const jsonFields = new Set(['objectives','tags','prerequisites','mistakes','references','relatedSets','options','correctOptionIds','misconceptions','verification','questionIds','questions'])
const headings: Record<string, string> = {
  correctOptionIds: 'Correct option IDs', questionIds: 'Ordered question IDs', objective: 'Learning objective ID',
  relatedSets: 'Related set IDs', lessonId: 'Associated lesson ID', output: 'Expected output', example: 'Worked code example',
  code: 'Question code', question: 'Question text', syntax: 'Syntax', quizId: 'Published quiz ID',
  timeLimitMinutes: 'Time limit in minutes (blank for none)', questions: 'Question snapshots',
}
const enums: Record<string, string[]> = {
  type: ['single_choice','true_false','output','error','fill','multiple'],
  difficulty: ['beginner','intermediate','advanced'],
  format: ['topic','mixed','revision'],
}

function OrderedQuestions({ value, language, topic, catalog, change }: {
  value: string; language: string; topic: string; catalog: Catalog; change: (value: string) => void
}) {
  const all = catalog.filter(item => item.kind === 'question' && item.data.question.language === language && item.data.question.topic === topic)
  let current: string[]
  try {
    const parsed: unknown = JSON.parse(value)
    current = Array.isArray(parsed) && parsed.every(id => typeof id === 'string') ? parsed : []
  } catch { return null }
  const available = all.filter(item => !current.includes(item.id))
  function move(index: number, by: number) {
    const next = [...current]
    const [question] = next.splice(index, 1)
    next.splice(index + by, 0, question)
    change(JSON.stringify(next, null, 2))
  }
  return <div className="studio-set-order">
    <h3>Set order</h3>
    <ol className="reading-list">{current.map((id,index) => <li key={`${id}/${index}`}>
      <strong>{all.find(item => item.id === id)?.title ?? id}</strong>
      <div className="studio-actions">
        <button className="button secondary" disabled={index === 0} type="button" onClick={() => move(index,-1)}>Move question {index + 1} up</button>
        <button className="button secondary" disabled={index === current.length - 1} type="button" onClick={() => move(index,1)}>Move question {index + 1} down</button>
        <button className="button quiet" type="button" onClick={() => change(JSON.stringify(current.filter((_, position) => position !== index),null,2))}>Remove question {index + 1}</button>
      </div>
    </li>)}</ol>
    <label>Add question<select value="" disabled={!available.length} onChange={event => change(JSON.stringify([...current,event.target.value],null,2))}>
      <option value="">Choose from this topic</option>
      {available.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
    </select></label>
  </div>
}

function QuizBuilder({ value, language, topic, format, catalog, change }: {
  value: string; language: string; topic: string; format: string; catalog: Catalog; change: (value: string) => void
}) {
  const all = catalog.filter(item => item.kind === 'question' && item.data.question.language === language &&
    (format !== 'topic' || item.data.question.topic === topic))
  const [inlineDraft, setInlineDraft] = useState({ question: '', correct: '', distractor: '', explanation: '', code: '' })
  let current: Question[]
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed)) throw new Error('not an array')
    current = parsed.map(item => questionSchema.parse(item))
  } catch { return <p role="alert">Question snapshots must be a valid JSON array.</p> }
  const available = all.filter(item => !current.some(question => question.id === item.id))
  function move(index: number, by: number) {
    const next = [...current]
    const [question] = next.splice(index, 1)
    next.splice(index + by, 0, question)
    change(JSON.stringify(next, null, 2))
  }
  function inline() {
    const { question: prompt, correct, distractor, explanation, code } = inlineDraft
    const question: Question = {
      id: `inline-${crypto.randomUUID()}`, language, topic, level: 1, difficulty: 'beginner',
      type: 'single_choice', question: prompt.trim(), code: code.trim() ? code : null,
      options: [{ id: 'a', text: correct.trim() }, { id: 'b', text: distractor.trim() }], correctOptionIds: ['a'],
      explanation: explanation.trim(), tags: [], version: 1,
    }
    change(JSON.stringify([...current, question], null, 2))
    setInlineDraft({ question: '', correct: '', distractor: '', explanation: '', code: '' })
  }
  return <div className="studio-set-order">
    <h3>Ordered quiz questions</h3>
    {current.length === 0 && <p>Add existing questions from this topic or create an inline snapshot below.</p>}
    <ol className="reading-list">{current.map((question, index) => <li key={`${question.id}/${index}`}>
      <strong>{question.question || question.id}</strong> <small>v{question.version} · {question.difficulty}</small>
      <div className="studio-actions">
        <button className="button secondary" disabled={index === 0} type="button" onClick={() => move(index, -1)}>Move question {index + 1} up</button>
        <button className="button secondary" disabled={index === current.length - 1} type="button" onClick={() => move(index, 1)}>Move question {index + 1} down</button>
        <button className="button quiet" type="button" onClick={() => change(JSON.stringify(current.filter((_, position) => position !== index), null, 2))}>Remove question {index + 1}</button>
      </div>
    </li>)}</ol>
    <label>Add from question bank<select value="" disabled={!available.length} onChange={event => {
      const item = available.find(entry => entry.id === event.target.value)
      if (item?.kind === 'question') change(JSON.stringify([...current, item.data.question], null, 2))
    }}>
      <option value="">Choose a verified question</option>
      {available.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
    </select></label>
    <details>
      <summary className="button quiet">Write an inline question</summary>
      <div className="studio-fields">
        {Object.entries({ question: 'Question text', correct: 'Correct option', distractor: 'Distractor',
          explanation: 'Explanation', code: 'Code (optional)' }).map(([field, label]) => {
          const name = field as keyof typeof inlineDraft
          return <label key={name}>{label}<textarea rows={2} value={inlineDraft[name]}
            onChange={event => setInlineDraft({ ...inlineDraft, [name]: event.target.value })} /></label>
        })}
      </div>
      <button className="button secondary" type="button" onClick={inline}
        disabled={current.length >= 50 || !inlineDraft.question.trim() || !inlineDraft.correct.trim() ||
          !inlineDraft.distractor.trim() || inlineDraft.correct.trim() === inlineDraft.distractor.trim() ||
          inlineDraft.explanation.trim().length < 20}>Add inline question</button>
    </details>
  </div>
}

export function StudioPreview({ doc, catalog }: { doc: Document; catalog: Catalog }) {
  return <section className="reading" aria-label="Student-facing preview">
    <h2>{doc.title}</h2>
    {doc.kind === 'lesson' && <>
      <p>{doc.data.description}</p><p>{doc.data.definition}</p>
      <h3>Learning objectives</h3><ul className="reading-list">{doc.data.objectives.map(item => <li key={item.id}>{item.text}</li>)}</ul>
      {doc.data.markdown && <LessonMarkdown markdown={doc.data.markdown} language={doc.data.language} />}
      <LessonBody lesson={doc.data} language={doc.data.language} />
      {doc.data.references.length > 0 && <><h3>References</h3><ul className="reading-list">{doc.data.references.map((ref, i) =>
        <li key={i}><a className="text-link" href={ref.url} rel="noreferrer" target="_blank">{ref.label}</a></li>)}</ul></>}
    </>}
    {doc.kind === 'question' && <QuestionBody q={doc.data.question} />}
    {doc.kind === 'set' && <ol className="reading-list">{doc.data.questionIds.map(id => {
      const item = catalog.find(doc => doc.kind === 'question' && doc.id === id)
      return <li key={id}>{item?.kind === 'question' ? <QuestionBody q={item.data.question} /> : id}</li>
    })}</ol>}
    {doc.kind === 'quiz' && <>
      <p>{doc.data.description}</p>
      <p><strong>{doc.data.questions.length}</strong> questions · {doc.data.difficulty} · {doc.data.timeLimitMinutes ? `${doc.data.timeLimitMinutes} minute limit` : 'no time limit'}</p>
      <ol className="reading-list">{doc.data.questions.map(question => <li key={question.id}><QuestionBody q={question} /></li>)}</ol>
    </>}
    {doc.kind === 'daily' && <p>Daily quiz <strong>{doc.data.quizId}</strong> scheduled for {doc.data.date} in {doc.data.timezone}.</p>}
  </section>
}
function QuestionBody({ q }: { q: Question }) {
  return <div className="studio-question-preview">
    <p>{q.question}</p><small>{q.difficulty} · {q.type.replaceAll('_', ' ')} · v{q.version}</small>
    {q.code && <CodeBlock code={q.code} language={q.language} />}
    <ul className="reading-list">{q.options.map(option => <li key={option.id}>
      {option.text}{q.correctOptionIds.includes(option.id) && ' — correct option'}
    </li>)}</ul><p>{q.explanation}</p>{q.hint && <p>Hint: {q.hint}</p>}
  </div>
}

export default function StudioEditor({ kind, initial, catalog, published, lockedId, busy, save, onDirty }: {
  kind: ContentKind; initial?: Document; catalog: Catalog; published: Catalog; lockedId: boolean; busy: boolean
  save: (doc: Document) => void; onDirty: (dirty: boolean) => void
}) {
  const draft = initial ?? newDocument(kind)
  const data = draft.data as Record<string, unknown>
  const q = draft.kind === 'question' ? ((data as { question?: unknown }).question as Record<string, unknown> | undefined) ?? {} : {}
  const [id, setId] = useState(String(draft.id))
  const [title, setTitle] = useState(String(draft.title))
  const [provenance, setProvenance] = useState(JSON.stringify(draft.provenance, null, 2))
  const [values, setValues] = useState(() => Object.fromEntries(fields[kind].map(field => {
    const value = (kind === 'question' && questionFields.has(field) ? q : data)[field]
    return [field, jsonFields.has(field) ? JSON.stringify(value ?? null, null, 2) : String(value ?? '')]
  })))
  const [validation, setValidation] = useState<{ errors: string[]; warnings: string[]; document?: Document }>()
  const [preview, setPreview] = useState(false)
  const [baseline] = useState(() => JSON.stringify([id, title, provenance, values]))
  const dirty = baseline !== JSON.stringify([id, title, provenance, values])
  useEffect(() => {
    onDirty(dirty)
    return () => onDirty(false)
  }, [dirty, onDirty])
  function check(action: 'save' | 'preview' | 'check') {
    const result: Record<string, unknown> = {}
    const question: Record<string, unknown> = { ...q, id }
    let source: unknown
    try { source = JSON.parse(provenance) } catch { setValidation({ errors: ['Provenance must be valid JSON.'], warnings: [] }); return }
    for (const [name, value] of Object.entries(values)) {
      let field: unknown = value
      if (jsonFields.has(name)) {
        try { field = JSON.parse(value) } catch { setValidation({ errors: [`${headings[name] ?? name} must be valid JSON.`], warnings: [] }); return }
        if (name === 'verification' && field === null) field = undefined
      }
      if (name === 'level' || name === 'order') field = Number(value)
      if (name === 'timeLimitMinutes') field = String(value).trim() === '' ? null : Number(value)
      if (!value && ['lessonId','hint','input','markdown'].includes(name)) field = undefined
      if (!value && name === 'format') field = undefined
      if (!value && name === 'code') field = null
      if (kind === 'question' && questionFields.has(name)) Object.assign(question, { [name]: field })
      else result[name] = field
    }
    if (kind === 'question') result.question = question
    if (kind === 'question' && initial?.kind === 'question' && question.type === 'output' &&
      JSON.stringify([question.code, question.options, question.correctOptionIds]) !== JSON.stringify([q.code, q.options, q.correctOptionIds]) &&
      JSON.stringify(result.verification) === JSON.stringify(initial.data.verification)) result.verification = undefined
    const checked = validateDocument({ id, title, kind, provenance: source, data: result }, catalog)
    setValidation(checked)
    setPreview(action === 'preview')
    if (action === 'save' && checked.document) save(checked.document)
  }
  return <div className="studio-editor">
    <div className="studio-fields">
      <label>Stable ID<input value={id} disabled={lockedId} onChange={event => setId(event.target.value)} /></label>
      <label>Title<input value={title} onChange={event => setTitle(event.target.value)} /></label>
      {fields[kind].map(field => <label key={field}>
        {headings[field] ?? `${field[0].toUpperCase()}${field.slice(1)}`}{jsonFields.has(field) && ' (JSON)'}
        {field === 'quizId' ? <select value={values[field]} onChange={event => setValues({ ...values, [field]: event.target.value })}>
          <option value="">Choose a published quiz</option>
          {published.filter(item => item.kind === 'quiz').map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select> : enums[field] ? <select value={values[field] || 'topic'} onChange={event => setValues({ ...values, [field]: event.target.value })}>
          {enums[field].map(value => <option key={value} value={value}>{value}</option>)}
        </select> : jsonFields.has(field) || ['description','definition','explanation','example','syntax','output','code','notes','markdown'].includes(field)
          ? <textarea rows={jsonFields.has(field) ? 4 : 2} value={values[field]} onChange={event => setValues({ ...values, [field]: event.target.value })} />
          : <input type={field === 'date' ? 'date' : field === 'timeLimitMinutes' ? 'number' : 'text'}
            value={values[field]} onChange={event => setValues({ ...values, [field]: event.target.value })} />}
      </label>)}
      <label>Content provenance (JSON)<textarea rows={3} value={provenance} onChange={event => setProvenance(event.target.value)} /></label>
    </div>
    {kind === 'set' && <OrderedQuestions value={values.questionIds} language={values.language} topic={values.topic}
      catalog={catalog} change={questionIds => setValues({ ...values, questionIds })} />}
    {kind === 'quiz' && <QuizBuilder value={values.questions} language={values.language} topic={values.topic}
      format={values.format || 'topic'} catalog={published} change={questions => setValues({ ...values, questions })} />}
    <div className="studio-actions">
      <button className="button primary" type="button" disabled={busy} onClick={() => check('save')}>Save draft</button>
      <button className="button secondary" type="button" onClick={() => check('check')}>Check content</button>
      <button className="button secondary" type="button" onClick={() => check('preview')}>Preview content</button>
    </div>
    {validation && <div role="status">
      {!validation.errors.length && <p>Structure is valid. Educational correctness requires review.</p>}
      <ul className="reading-list">{[...validation.errors, ...validation.warnings].map((message, i) => <li key={i}>{message}</li>)}</ul>
    </div>}
    {preview && validation?.document && !validation.errors.length && <StudioPreview doc={validation.document} catalog={catalog} />}
  </div>
}

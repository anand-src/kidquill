import { useEffect, useState } from 'react'
import { Check } from 'lucide-react'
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
  const [query, setQuery] = useState('')
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  let current: Question[]
  try {
    const parsed: unknown = JSON.parse(value)
    if (!Array.isArray(parsed)) throw new Error('not an array')
    current = parsed.map(item => questionSchema.parse(item))
  } catch { return <p role="alert">Question snapshots must be a valid JSON array.</p> }
  const available = all.filter(item => !current.some(question => question.id === item.id))
  const needle = query.trim().toLowerCase()
  const filtered = available.filter(item => !needle ||
    `${item.title} ${item.kind === 'question' ? item.data.question.tags.join(' ') : ''}`.toLowerCase().includes(needle))
  function write(next: Question[]) { change(JSON.stringify(next, null, 2)) }
  function move(index: number, by: number) {
    const next = [...current]
    const [question] = next.splice(index, 1)
    next.splice(index + by, 0, question)
    write(next)
  }
  function add(ids: string[]) {
    const picks = ids.map(id => all.find(item => item.id === id))
      .filter((item): item is Extract<(typeof all)[number], { kind: 'question' }> => item?.kind === 'question')
      .map(item => item.data.question)
    if (!picks.length) return
    write([...current, ...picks])
    setChosen(new Set())
  }
  function patch(index: number, fields: Partial<Question>) {
    write(current.map((question, position) => position === index ? { ...question, ...fields } : question))
  }
  function inline() {
    const { question: prompt, correct, distractor, explanation, code } = inlineDraft
    const question: Question = {
      id: `inline-${crypto.randomUUID()}`, language, topic, level: 1, difficulty: 'beginner',
      type: 'single_choice', question: prompt.trim(), code: code.trim() ? code : null,
      options: [{ id: 'a', text: correct.trim() }, { id: 'b', text: distractor.trim() }], correctOptionIds: ['a'],
      explanation: explanation.trim(), tags: [], version: 1,
    }
    write([...current, question])
    setInlineDraft({ question: '', correct: '', distractor: '', explanation: '', code: '' })
  }
  return <div className="studio-set-order studio-builder">
    <div className="studio-builder-head">
      <h3>Questions</h3>
      <span className="studio-badge" aria-label={`${current.length} of 50 questions`}>{current.length} / 50</span>
    </div>
    {current.length === 0
      ? <div className="studio-builder-empty"><p>No questions yet. Add existing questions from the bank or write one inline.</p></div>
      : <ol className="studio-question-list" aria-label="Ordered quiz questions">
        {current.map((question, index) => <li key={`${question.id}/${index}`} className="studio-question-item">
          <div className="studio-question-head">
            <span className="studio-order" aria-hidden="true">{index + 1}</span>
            <strong>{question.question || question.id}</strong>
            <small>v{question.version} · {question.difficulty}</small>
          </div>
          <div className="studio-actions">
            <button className="button secondary" disabled={index === 0} type="button" aria-label={`Move question ${index + 1} up`} onClick={() => move(index, -1)}>Move up</button>
            <button className="button secondary" disabled={index === current.length - 1} type="button" aria-label={`Move question ${index + 1} down`} onClick={() => move(index, 1)}>Move down</button>
            <button className="button quiet" type="button" aria-label={`Remove question ${index + 1}`} onClick={() => write(current.filter((_, position) => position !== index))}>Remove</button>
          </div>
          <details className="studio-inline-edit">
            <summary>Edit question {index + 1}</summary>
            <div className="studio-fields">
              <label>Question text<textarea rows={2} value={question.question} onChange={event => patch(index, { question: event.target.value })} /></label>
              <label>Explanation<textarea rows={2} value={question.explanation} onChange={event => patch(index, { explanation: event.target.value })} /></label>
              <label>Hint<textarea rows={2} value={question.hint ?? ''} onChange={event => patch(index, { hint: event.target.value || undefined })} /></label>
              <label>Difficulty<select value={question.difficulty} onChange={event => patch(index, { difficulty: event.target.value as Question['difficulty'] })}>
                {['beginner', 'intermediate', 'advanced'].map(level => <option key={level} value={level}>{level}</option>)}
              </select></label>
            </div>
          </details>
        </li>)}
      </ol>}
    <div className="studio-bank" aria-label="Question bank picker">
      <label className="studio-bank-search">Search question bank
        <input type="search" value={query} placeholder="Filter by title or tag" onChange={event => setQuery(event.target.value)} />
      </label>
      {filtered.length > 0 && <ul className="studio-bank-list" aria-label="Matching questions">
        {filtered.slice(0, 30).map(item => <li key={item.id}>
          <label><input type="checkbox" checked={chosen.has(item.id)} onChange={event => {
            const next = new Set(chosen)
            if (event.target.checked) next.add(item.id); else next.delete(item.id)
            setChosen(next)
          }} /> <span>{item.title}</span></label>
        </li>)}
      </ul>}
      <div className="studio-actions">
        <button className="button secondary" type="button" disabled={!chosen.size || current.length + chosen.size > 50}
          onClick={() => add([...chosen])}>Add {chosen.size || ''} selected</button>
        {chosen.size > 0 && <button className="button quiet" type="button" onClick={() => setChosen(new Set())}>Clear selection</button>}
      </div>
      <label>Add from question bank<select value="" disabled={!available.length} onChange={event => add([event.target.value])}>
        <option value="">Choose a verified question</option>
        {available.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select></label>
    </div>
    <details className="studio-inline-edit">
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
  const [quizStep, setQuizStep] = useState(1)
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
  const fieldLabel = (field: string) => <>
    {headings[field] ?? `${field[0].toUpperCase()}${field.slice(1)}`}{jsonFields.has(field) && ' (JSON)'}
  </>
  const languageOptions = catalog.filter(item => item.kind === 'language')
  const topicOptions = catalog.filter(item => item.kind === 'topic' && (!values.language || item.data.language === values.language))
  const lessonOptions = catalog.filter(item => item.kind === 'lesson' &&
    (!values.language || item.data.language === values.language) && (!values.topic || item.data.topic === values.topic))
  const renderControl = (field: string) => field === 'quizId'
    ? <select value={values[field]} onChange={event => setValues({ ...values, [field]: event.target.value })}>
      <option value="">Choose a published quiz</option>
      {published.filter(item => item.kind === 'quiz').map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
    </select>
    : field === 'language'
      ? <select value={values.language} onChange={event => {
        const language = event.target.value
        const topic = catalog.find(item => item.kind === 'topic' && item.id === values.topic)
        setValues({ ...values, language, topic: topic?.kind === 'topic' && topic.data.language === language ? values.topic : '', lessonId: '' })
      }}>
        <option value="">Choose a language</option>
        {languageOptions.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select>
      : field === 'topic'
        ? <select value={values.topic} onChange={event => setValues({ ...values, topic: event.target.value, lessonId: '' })}>
          <option value="">Choose a topic</option>
          {topicOptions.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
        : field === 'lessonId'
          ? <select value={values.lessonId} onChange={event => setValues({ ...values, lessonId: event.target.value })}>
            <option value="">No associated lesson</option>
            {lessonOptions.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
          </select>
          : enums[field]
            ? <select value={values[field] || 'topic'} onChange={event => setValues({ ...values, [field]: event.target.value })}>
              {enums[field].map(value => <option key={value} value={value}>{value}</option>)}
            </select>
            : jsonFields.has(field) || ['description','definition','explanation','example','syntax','output','code','notes','markdown'].includes(field)
              ? <textarea rows={jsonFields.has(field) ? 4 : 2} value={values[field]} onChange={event => setValues({ ...values, [field]: event.target.value })} />
              : <input type={field === 'date' ? 'date' : field === 'timeLimitMinutes' ? 'number' : 'text'}
                value={values[field]} onChange={event => setValues({ ...values, [field]: event.target.value })} />
  const renderField = (field: string) => <label key={field}>{fieldLabel(field)}{renderControl(field)}</label>
  const advanced = <details className="studio-advanced">
    <summary>Advanced settings</summary>
    {kind === 'quiz' && <label>Question snapshots (JSON){renderControl('questions')}</label>}
    <label>Content provenance (JSON)<textarea rows={3} value={provenance} onChange={event => setProvenance(event.target.value)} /></label>
  </details>
  const steps = [
    { title: 'Quiz information', hint: 'Name the quiz and place it in the curriculum.' },
    { title: 'Questions', hint: 'Add verified questions, write new ones, or reorder the set.' },
    { title: 'Rules', hint: 'Choose the quiz format and an optional time limit.' },
    { title: 'Preview', hint: 'Check the student experience before you save.' },
    { title: 'Review and publish', hint: 'Validate the content, then save the draft.' },
  ]
  return <div className="studio-editor">
    {kind === 'quiz' && <>
      <nav className="studio-steps" aria-label="Quiz builder steps">
        <ol>{steps.map((step, index) => <li key={step.title} className={quizStep === index + 1 ? 'is-active' : quizStep > index + 1 ? 'is-done' : ''}>
          <button type="button" aria-current={quizStep === index + 1 ? 'step' : undefined} onClick={() => setQuizStep(index + 1)}>
            <span aria-hidden="true">{quizStep > index + 1 ? <Check size={12} /> : index + 1}</span>{step.title}
          </button>
        </li>)}</ol>
      </nav>
      {quizStep === 1 && <section className="studio-step" aria-labelledby="quiz-step-title">
        <header><span className="studio-step-number" aria-hidden="true">1</span><div><h2 id="quiz-step-title">Quiz information</h2><p>{steps[0].hint}</p></div></header>
        <div className="studio-fields">
          <label>Stable ID<input value={id} disabled={lockedId} onChange={event => setId(event.target.value)} /></label>
          <label>Title<input value={title} onChange={event => setTitle(event.target.value)} /></label>
          {['language','topic','lessonId','description','difficulty'].map(renderField)}
        </div>
      </section>}
      {quizStep === 2 && <section className="studio-step" aria-labelledby="quiz-step-title">
        <header><span className="studio-step-number" aria-hidden="true">2</span><div><h2 id="quiz-step-title">Questions</h2><p>{steps[1].hint}</p></div></header>
        <QuizBuilder value={values.questions} language={values.language} topic={values.topic}
          format={values.format || 'topic'} catalog={published} change={questions => setValues({ ...values, questions })} />
      </section>}
      {quizStep === 3 && <section className="studio-step" aria-labelledby="quiz-step-title">
        <header><span className="studio-step-number" aria-hidden="true">3</span><div><h2 id="quiz-step-title">Rules</h2><p>{steps[2].hint}</p></div></header>
        <div className="studio-fields">{['format','timeLimitMinutes'].map(renderField)}</div>
        <div className="studio-actions"><button className="button secondary" type="button" onClick={() => check('check')}>Validate configuration</button></div>
        {validation && <div role="status" className="studio-validation">
          {!validation.errors.length ? <p>Structure is valid. Educational correctness requires review.</p> : <p>Fix these before continuing:</p>}
          <ul className="reading-list">{[...validation.errors, ...validation.warnings].map((message, i) => <li key={i}>{message}</li>)}</ul>
        </div>}
      </section>}
      {quizStep === 4 && <section className="studio-step" aria-labelledby="quiz-step-title">
        <header><span className="studio-step-number" aria-hidden="true">4</span><div><h2 id="quiz-step-title">Preview</h2><p>{steps[3].hint}</p></div></header>
        <div className="studio-actions">
          <button className="button secondary" type="button" onClick={() => check('preview')}>Preview content</button>
        </div>
        {preview && validation?.document && !validation.errors.length && <StudioPreview doc={validation.document} catalog={catalog} />}
      </section>}
      {quizStep === 5 && <section className="studio-step" aria-labelledby="quiz-step-title">
        <header><span className="studio-step-number" aria-hidden="true">5</span><div><h2 id="quiz-step-title">Review and publish</h2><p>{steps[4].hint}</p></div></header>
        {validation && <div role="status" className="studio-validation">
          {!validation.errors.length ? <p>Structure is valid. Educational correctness requires review.</p> : <p>Fix these before saving:</p>}
          <ul className="reading-list">{[...validation.errors, ...validation.warnings].map((message, i) => <li key={i}>{message}</li>)}</ul>
        </div>}
        <div className="studio-actions">
          <button className="button secondary" type="button" onClick={() => check('check')}>Check content</button>
          <button className="button primary" type="button" disabled={busy} onClick={() => check('save')}>Save draft</button>
        </div>
        {advanced}
      </section>}
      <div className="studio-wizard-foot">
        <button className="button secondary" type="button" disabled={quizStep === 1} onClick={() => setQuizStep(step => step - 1)}>Back</button>
        <span className="muted">Step {quizStep} of 5</span>
        {quizStep < 5 && <button className="button primary" type="button" onClick={() => setQuizStep(step => step + 1)}>Continue</button>}
      </div>
    </>}
    {kind !== 'quiz' && <>
      <div className="studio-fields">
        <label>Stable ID<input value={id} disabled={lockedId} onChange={event => setId(event.target.value)} /></label>
        <label>Title<input value={title} onChange={event => setTitle(event.target.value)} /></label>
        {fields[kind].map(renderField)}
      </div>
      {kind === 'set' && <OrderedQuestions value={values.questionIds} language={values.language} topic={values.topic}
        catalog={catalog} change={questionIds => setValues({ ...values, questionIds })} />}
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
      {advanced}
    </>}
  </div>
}

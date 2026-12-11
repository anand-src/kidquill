import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ArrowDown, ArrowUp, Check, CircleAlert, Eye, Plus, RotateCcw, Save, Trash2, X } from 'lucide-react'
import { CodeBlock } from '../../components/CodeBlock'
import { LessonMarkdown } from '../learn/LessonMarkdown'
import type { Question } from '../../data/schema'
import { validateDocument, type Catalog } from './engine/content'
import { buildQuestionDocument, nextOptionId, type QuestionDocument } from './engine/question'
import { generateStableId } from './engine/ids'
import { findQuestionDuplicates } from './engine/duplicates'
import { fieldLabel, friendlyIssues, issuesByField, type FriendlyIssue } from './engine/messages'
import { clearDraft, readDraft, writeDraft, type StoredDraft } from './engine/drafts'
import { StudioPreview } from './StudioEditor'

interface QuestionForm {
  id: string
  language: string
  topic: string
  lessonId: string
  type: Question['type']
  difficulty: Question['difficulty']
  text: string
  code: string
  options: { id: string; text: string }[]
  correctOptionIds: string[]
  explanation: string
  hint: string
  tags: string
  objective: string
  verificationMethod: '' | 'editorial' | 'gcc-c17'
  verificationEvidence: string
  referencesJson: string
  misconceptionsJson: string
  provenanceJson: string
  version: number
}

const questionTypes: Question['type'][] = ['single_choice', 'multiple', 'true_false', 'output', 'error', 'fill']
const typeLabels: Record<Question['type'], string> = {
  single_choice: 'Single choice', multiple: 'Multiple answers', true_false: 'True / false',
  output: 'Code output', error: 'Find the error', fill: 'Fill in the blank',
}
const difficulties: Question['difficulty'][] = ['beginner', 'intermediate', 'advanced']

function defaultProvenance() {
  return JSON.stringify({ source: 'manual' }, null, 2)
}

function initialForm(initial: QuestionDocument | undefined, catalog: Catalog): QuestionForm {
  const language = catalog.find(item => item.kind === 'language')?.id ?? 'c'
  if (!initial) {
    return {
      id: '', language, topic: '', lessonId: '', type: 'single_choice', difficulty: 'beginner',
      text: '', code: '', options: [{ id: 'a', text: '' }, { id: 'b', text: '' }], correctOptionIds: ['a'],
      explanation: '', hint: '', tags: '', objective: '', verificationMethod: '', verificationEvidence: '',
      referencesJson: '[]', misconceptionsJson: '{}', provenanceJson: defaultProvenance(), version: 1,
    }
  }
  const question = initial.data.question
  return {
    id: question.id, language: question.language, topic: question.topic, lessonId: initial.data.lessonId ?? '',
    type: question.type, difficulty: question.difficulty, text: question.question, code: question.code ?? '',
    options: question.options.map(option => ({ ...option })), correctOptionIds: [...question.correctOptionIds],
    explanation: question.explanation, hint: question.hint ?? '', tags: question.tags.join(', '),
    objective: initial.data.objective, verificationMethod: initial.data.verification?.method ?? '',
    verificationEvidence: initial.data.verification?.evidence ?? '',
    referencesJson: JSON.stringify(initial.data.references, null, 2),
    misconceptionsJson: JSON.stringify(initial.data.misconceptions, null, 2),
    provenanceJson: JSON.stringify(initial.provenance, null, 2), version: question.version,
  }
}

function parseJson(value: string) {
  try { return { value: JSON.parse(value) as unknown } } catch { return { error: 'This advanced setting must be valid JSON.' } }
}

export default function QuestionEditor({ owner, initial, catalog, busy, onDirty, onSave, onCancel, revision, copying = false }: {
  owner: string
  initial?: QuestionDocument
  catalog: Catalog
  busy: boolean
  onDirty: (dirty: boolean) => void
  onSave: (doc: QuestionDocument, options: { addAnother: boolean }) => Promise<void>
  onCancel: () => void
  revision?: string
  copying?: boolean
}) {
  const editing = Boolean(initial) && !copying
  const draftId = copying ? `copy/${initial?.id}` : revision ?? initial?.id ?? 'new'
  const startingForm = useMemo(() => {
    const value = initialForm(initial, catalog)
    return copying ? { ...value, id: '', version: 1 } : value
  }, [initial, catalog, copying])
  const [form, setForm] = useState<QuestionForm>(startingForm)
  const [baseline, setBaseline] = useState(() => JSON.stringify(startingForm))
  const [idTouched, setIdTouched] = useState(editing)
  const [issues, setIssues] = useState<FriendlyIssue[]>([])
  const [warnings, setWarnings] = useState<string[]>([])
  const [preview, setPreview] = useState<QuestionDocument>()
  const [previewExplanation, setPreviewExplanation] = useState(false)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'failed' | 'unsaved'>('idle')
  const [recovered, setRecovered] = useState<StoredDraft<QuestionForm>>()
  const [saving, setSaving] = useState(false)
  const refs = useRef<Record<string, HTMLElement | null>>({})
  const takenRef = useRef(catalog.map(item => item.id))
  takenRef.current = catalog.map(item => item.id)
  const dirty = JSON.stringify(form) !== baseline
  const byField = useMemo(() => issuesByField(issues), [issues])
  const topicOptions = catalog.filter(item => item.kind === 'topic' && item.data.language === form.language)
  const lessonOptions = catalog.filter(item => item.kind === 'lesson' && item.data.language === form.language)
  const topicDocument = catalog.find(item => item.kind === 'topic' && item.id === form.topic)
  const objectiveOptions = topicDocument?.kind === 'topic' ? topicDocument.data.objectives : []
  const duplicates = useMemo(() => findQuestionDuplicates(
    { id: form.id || undefined, language: form.language, question: form.text, code: form.code }, catalog,
  ), [form.id, form.language, form.text, form.code, catalog])

  useEffect(() => { onDirty(dirty) }, [dirty, onDirty])
  useEffect(() => () => onDirty(false), [onDirty])
  useEffect(() => {
    if (editing || idTouched) return
    if (form.text.trim().length < 6) return
    const next = generateStableId({ language: form.language, topic: form.topic, text: form.text }, takenRef.current)
    setForm(current => current.id === next ? current : { ...current, id: next })
  }, [form.language, form.topic, form.text, idTouched, editing])
  useEffect(() => {
    const stored = readDraft<QuestionForm>(owner, 'question', draftId)
    if (stored && JSON.stringify(stored.data) !== JSON.stringify(startingForm)) setRecovered(stored)
  }, [owner, draftId, startingForm])
  const mounted = useRef(false)
  useEffect(() => {
    if (!mounted.current) { mounted.current = true; return }
    if (!dirty) return
    setSaveState('saving')
    const timer = setTimeout(() => {
      setSaveState(writeDraft(owner, 'question', draftId, form) ? 'saved' : 'failed')
    }, 700)
    return () => clearTimeout(timer)
  }, [form, dirty, owner, draftId])

  function update(patch: Partial<QuestionForm>) { setForm(current => ({ ...current, ...patch })) }
  function errorText(field: string) { return byField.get(field)?.map(issue => issue.text).join(' ') }
  function register(field: string) {
    return (node: HTMLElement | null) => { refs.current[field] = node }
  }
  function describedBy(field: string) { return errorText(field) ? `q-${field}-error` : undefined }
  function selectLanguage(language: string) {
    const topic = catalog.find(item => item.kind === 'topic' && item.id === form.topic)
    update({
      language,
      topic: topic?.kind === 'topic' && topic.data.language === language ? form.topic : '',
      lessonId: '', objective: '',
    })
  }
  function changeType(type: Question['type']) {
    if (type === 'true_false') update({ type, options: [{ id: 'a', text: 'True' }, { id: 'b', text: 'False' }], correctOptionIds: ['a'] })
    else if (form.type === 'true_false') update({ type, options: [{ id: 'a', text: '' }, { id: 'b', text: '' }], correctOptionIds: ['a'] })
    else update({ type })
  }
  function toggleCorrect(id: string) {
    if (form.type === 'multiple') {
      update({ correctOptionIds: form.correctOptionIds.includes(id) ? form.correctOptionIds.filter(value => value !== id) : [...form.correctOptionIds, id] })
    } else update({ correctOptionIds: [id] })
  }
  function addOption() {
    if (form.options.length >= 6) return
    const option = { id: nextOptionId(form.options), text: '' }
    update({ options: [...form.options, option] })
  }
  function removeOption(id: string) {
    if (form.options.length <= 2) return
    const options = form.options.filter(option => option.id !== id)
    update({ options, correctOptionIds: form.correctOptionIds.filter(value => value !== id).length ? form.correctOptionIds.filter(value => value !== id) : [options[0].id] })
  }
  function moveOption(index: number, by: number) {
    const options = [...form.options]
    const [option] = options.splice(index, 1)
    options.splice(index + by, 0, option)
    update({ options })
  }

  function collectIssues() {
    const next: FriendlyIssue[] = []
    const references = parseJson(form.referencesJson)
    if (references.error) next.push({ field: 'references', text: references.error, severity: 'error' })
    const misconceptions = parseJson(form.misconceptionsJson)
    if (misconceptions.error) next.push({ field: 'misconceptions', text: misconceptions.error, severity: 'error' })
    const provenance = parseJson(form.provenanceJson)
    if (provenance.error) next.push({ field: 'provenance', text: provenance.error, severity: 'error' })
    if (next.length) return { issues: next, document: undefined, warnings: [] as string[] }
    const built = buildQuestionDocument({
      id: form.id, language: form.language, topic: form.topic, lessonId: form.lessonId || undefined,
      type: form.type, difficulty: form.difficulty, text: form.text, code: form.code || null,
      options: form.options, correctOptionIds: form.correctOptionIds, explanation: form.explanation,
      hint: form.hint || undefined, tags: form.tags.split(/[,;|]/).map(tag => tag.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')).filter(Boolean),
      objective: form.objective || undefined,
      verification: form.verificationMethod ? { method: form.verificationMethod, evidence: form.verificationEvidence } : undefined,
      references: references.value as { label: string; url: string }[],
      misconceptions: misconceptions.value as Record<string, string>,
      provenance: provenance.value as QuestionDocument['provenance'],
      version: form.version,
    }, catalog, takenRef.current)
    if (editing && initial && form.type === 'output' &&
      JSON.stringify([form.code, form.options, form.correctOptionIds]) !==
      JSON.stringify([initial.data.question.code ?? '', initial.data.question.options, initial.data.question.correctOptionIds]) &&
      form.verificationEvidence === initial.data.verification?.evidence) {
      delete built.document.data.verification
    }
    const validation = validateDocument(built.document, catalog)
    const all = [...built.errors, ...validation.errors].map(message => friendlyIssues([message])[0])
    return { issues: all, document: validation.errors.length ? undefined : validation.document as QuestionDocument | undefined, warnings: validation.warnings }
  }

  function focusFirst(list: FriendlyIssue[]) {
    const field = list.find(issue => issue.field)?.field
    requestAnimationFrame(() => { if (field) refs.current[field]?.focus() })
  }

  async function save(addAnother: boolean) {
    if (saving || busy) return
    const collected = collectIssues()
    setIssues(collected.issues)
    setWarnings(collected.warnings)
    if (collected.issues.length || !collected.document) { focusFirst(collected.issues); return }
    setSaving(true)
    try {
      await onSave(collected.document, { addAnother })
      clearDraft(owner, 'question', draftId)
      setBaseline(JSON.stringify(form))
      setSaveState('saved')
      setIssues([])
      if (addAnother) {
        const next = initialForm(undefined, catalog)
        next.language = form.language
        next.topic = form.topic
        next.lessonId = form.lessonId
        next.type = form.type === 'true_false' ? 'single_choice' : form.type
        next.difficulty = form.difficulty
        next.objective = form.objective
        next.provenanceJson = form.provenanceJson
        setForm(next)
        setBaseline(JSON.stringify(next))
        setIdTouched(false)
        setPreview(undefined)
        setSaveState('idle')
        requestAnimationFrame(() => refs.current.text?.focus())
      }
    } catch (cause) {
      setIssues([{ severity: 'error', text: cause instanceof Error ? cause.message : 'The draft could not be saved.' }])
      setSaveState('failed')
    } finally {
      setSaving(false)
    }
  }

  function runPreview() {
    const collected = collectIssues()
    setIssues(collected.issues)
    setWarnings(collected.warnings)
    if (collected.issues.length) { focusFirst(collected.issues); setPreview(undefined); return }
    setPreview(collected.document)
  }

  const statusText = saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? 'All changes saved' :
    saveState === 'failed' ? 'Save failed — Retry' : dirty ? 'Unsaved changes' : ''
  return <section className="studio-editor question-editor" aria-labelledby="question-editor-title">
    <header className="question-editor-head">
      <div>
        <span className="eyebrow accent-text">{editing ? 'Editing question' : 'New question'}</span>
        <h2 id="question-editor-title">{editing ? initial?.title : 'Create a question'}</h2>
        <p>Write it like a lesson: plain language, one clear answer and a short explanation.</p>
      </div>
      <div className="question-editor-status" role="status" aria-live="polite">
        {statusText && <span className={saveState === 'failed' ? 'error-text' : 'muted'}>{statusText}</span>}
        {dirty && <span className="status-badge warn">Unsaved</span>}
      </div>
    </header>

    {recovered && <div className="studio-recovery" role="alert">
      <RotateCcw size={18} aria-hidden="true" />
      <div><strong>Unsaved draft found</strong><p>From {new Date(recovered.savedAt).toLocaleString()}. Restore it or keep the current version?</p></div>
      <div className="studio-actions">
        <button type="button" className="button secondary" onClick={() => { setForm(recovered.data); setRecovered(undefined) }}>Restore draft</button>
        <button type="button" className="button quiet" onClick={() => { clearDraft(owner, 'question', draftId); setRecovered(undefined) }}>Discard draft</button>
      </div>
    </div>}

    {issues.length > 0 && <div className="studio-error-summary" role="alert" tabIndex={-1}>
      <h3><CircleAlert size={17} aria-hidden="true" /> Fix {issues.length === 1 ? 'this issue' : `these ${issues.length} issues`} before saving</h3>
      <ul>{issues.map((issue, index) => <li key={index}>{issue.field ? `${fieldLabel(issue.field)}: ` : ''}{issue.text}</li>)}</ul>
    </div>}

    <div className="studio-editor-body">
      <div className="studio-editor-main">
        <section className="studio-step" aria-labelledby="q-basic">
          <header><span className="studio-step-number" aria-hidden="true">1</span><div><h3 id="q-basic">Basic information</h3><p>Where the question lives and how it should be answered.</p></div></header>
          <div className="studio-fields">
            <label>Course<select ref={register('language')} aria-invalid={Boolean(errorText('language'))} aria-describedby={describedBy('language')}
              value={form.language} onChange={event => selectLanguage(event.target.value)}>
              <option value="">Choose a course</option>
              {catalog.filter(item => item.kind === 'language').map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select></label>
            <label>Topic<select ref={register('topic')} aria-invalid={Boolean(errorText('topic'))} aria-describedby={describedBy('topic')}
              value={form.topic} onChange={event => update({ topic: event.target.value, lessonId: '', objective: '' })}>
              <option value="">Choose a topic</option>
              {topicOptions.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select></label>
            <label>Associated lesson<select value={form.lessonId} onChange={event => update({ lessonId: event.target.value })}>
              <option value="">No associated lesson</option>
              {lessonOptions.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select></label>
            <label>Question type<select value={form.type} onChange={event => changeType(event.target.value as Question['type'])}>
              {questionTypes.map(type => <option key={type} value={type}>{typeLabels[type]}</option>)}
            </select></label>
            <label>Difficulty<select value={form.difficulty} onChange={event => update({ difficulty: event.target.value as Question['difficulty'] })}>
              {difficulties.map(value => <option key={value} value={value}>{value}</option>)}
            </select></label>
          </div>
          <label className="studio-wide-field">Question text
            <textarea ref={register('text')} rows={3} aria-invalid={Boolean(errorText('question'))} aria-describedby={describedBy('question')}
              value={form.text} onChange={event => update({ text: event.target.value })}
              placeholder="Which data type stores whole numbers in C?" />
            {errorText('question') && <span className="field-error" id="q-question-error">{errorText('question')}</span>}
          </label>
          <label className="studio-wide-field">Code snippet <span className="muted">(optional unless the type needs code)</span>
            <textarea ref={register('code')} className="code-input" rows={5} aria-invalid={Boolean(errorText('code'))} aria-describedby={describedBy('code')}
              value={form.code} onChange={event => update({ code: event.target.value })} placeholder={'int main(void) {\n  return 0;\n}'} />
            {errorText('code') && <span className="field-error" id="q-code-error">{errorText('code')}</span>}
          </label>
          {form.code.trim() && <div className="studio-code-preview"><span className="eyebrow">Highlighted preview</span>
            <CodeBlock code={form.code} language={form.language} /></div>}
        </section>

        <section className="studio-step" aria-labelledby="q-answers">
          <header><span className="studio-step-number" aria-hidden="true">2</span><div><h3 id="q-answers">Answer configuration</h3>
            <p>{form.type === 'multiple' ? 'Tick every correct answer.' : form.type === 'true_false' ? 'Choose whether the statement is true or false.' : 'Mark the one correct answer.'}</p></div></header>
          {form.type === 'true_false'
            ? <div className="studio-true-false" role="radiogroup" aria-label="True or false answer">
              {form.options.map(option => <label key={option.id} className={form.correctOptionIds.includes(option.id) ? 'is-selected' : ''}>
                <input type="radio" name="true-false" checked={form.correctOptionIds.includes(option.id)} onChange={() => toggleCorrect(option.id)} />
                {option.text}
              </label>)}
            </div>
            : <>
              <ol className="studio-option-list">
                {form.options.map((option, index) => <li key={option.id}>
                  <span className="studio-option-id" aria-hidden="true">{option.id.toUpperCase()}</span>
                  <input ref={index === 0 ? register('options') : undefined} aria-label={`Option ${option.id.toUpperCase()} text`}
                    value={option.text} onChange={event => update({ options: form.options.map(item => item.id === option.id ? { ...item, text: event.target.value } : item) })}
                    placeholder={`Answer option ${option.id.toUpperCase()}`} />
                  <label className="studio-correct">
                    <input type={form.type === 'multiple' ? 'checkbox' : 'radio'} name="correct-option"
                      checked={form.correctOptionIds.includes(option.id)} onChange={() => toggleCorrect(option.id)} />
                    Correct
                  </label>
                  <div className="studio-option-actions">
                    <button type="button" className="icon-button" aria-label={`Move option ${option.id.toUpperCase()} up`} disabled={index === 0} onClick={() => moveOption(index, -1)}><ArrowUp size={15} /></button>
                    <button type="button" className="icon-button" aria-label={`Move option ${option.id.toUpperCase()} down`} disabled={index === form.options.length - 1} onClick={() => moveOption(index, 1)}><ArrowDown size={15} /></button>
                    <button type="button" className="icon-button" aria-label={`Remove option ${option.id.toUpperCase()}`} disabled={form.options.length <= 2} onClick={() => removeOption(option.id)}><Trash2 size={15} /></button>
                  </div>
                </li>)}
              </ol>
              {errorText('options') && <p className="field-error" id="q-options-error">{errorText('options')}</p>}
              {errorText('correctOptionIds') && <p className="field-error" id="q-correctOptionIds-error">{errorText('correctOptionIds')}</p>}
              <div className="studio-actions">
                <button type="button" className="button secondary" disabled={form.options.length >= 6} onClick={addOption}><Plus size={16} aria-hidden="true" /> Add option</button>
                <span className="muted">{form.options.length} of 6 options</span>
              </div>
            </>}
        </section>

        <section className="studio-step" aria-labelledby="q-explanation">
          <header><span className="studio-step-number" aria-hidden="true">3</span><div><h3 id="q-explanation">Explanation</h3>
            <p>Explain why the answer is right. Markdown, inline code and fenced code blocks are supported.</p></div></header>
          <label className="studio-wide-field">Explanation
            <textarea ref={register('explanation')} rows={5} aria-invalid={Boolean(errorText('explanation'))} aria-describedby={describedBy('explanation')}
              value={form.explanation} onChange={event => update({ explanation: event.target.value })}
              placeholder="The int data type stores whole numbers. Use `float` for decimals." />
            {errorText('explanation') && <span className="field-error" id="q-explanation-error">{errorText('explanation')}</span>}
          </label>
          <div className="studio-actions">
            <button type="button" className="button secondary" aria-expanded={previewExplanation} onClick={() => setPreviewExplanation(value => !value)}>
              {previewExplanation ? 'Hide explanation preview' : 'Preview explanation'}
            </button>
          </div>
          {previewExplanation && (form.explanation.trim()
            ? <div className="studio-explanation-preview"><LessonMarkdown markdown={form.explanation} language={form.language} /></div>
            : <p className="muted">Write an explanation to preview it.</p>)}
          <label className="studio-wide-field">Hint <span className="muted">(optional)</span>
            <textarea rows={2} value={form.hint} onChange={event => update({ hint: event.target.value })} placeholder="A nudge that helps without giving the answer away." />
          </label>
        </section>

        <details className="studio-advanced studio-step">
          <summary>Advanced settings</summary>
          <p className="muted">Only needed for technical metadata. Normal question creation never requires JSON.</p>
          <div className="studio-fields">
            <label>Stable ID
              <input ref={register('id')} value={form.id} readOnly={editing}
                aria-invalid={Boolean(errorText('id'))} aria-describedby={describedBy('id')}
                onChange={event => { setIdTouched(true); update({ id: event.target.value }) }} />
              {editing ? <small>Existing IDs are preserved when editing.</small>
                : <button type="button" className="text-link" onClick={() => { const id = generateStableId({ language: form.language, topic: form.topic, text: form.text }, takenRef.current); setIdTouched(true); update({ id }) }}>Regenerate</button>}
              {errorText('id') && <span className="field-error" id="q-id-error">{errorText('id')}</span>}
            </label>
            <label>Learning objective<select value={form.objective} onChange={event => update({ objective: event.target.value })}>
              <option value="">Use the topic default</option>
              {objectiveOptions.map(item => <option key={item.id} value={item.id}>{item.text}</option>)}
            </select></label>
            <label>Concept tags <span className="muted">(comma separated)</span>
              <input value={form.tags} onChange={event => update({ tags: event.target.value })} placeholder="arrays, loops" />
            </label>
          </div>
          {form.language === 'c' && ['output', 'error'].includes(form.type) && <div className="studio-fields">
            <label>Verification method<select value={form.verificationMethod} onChange={event => update({ verificationMethod: event.target.value as QuestionForm['verificationMethod'] })}>
              <option value="">Not recorded</option><option value="editorial">Editorial review</option><option value="gcc-c17">GCC C17 execution</option>
            </select></label>
            <label>Verification evidence<input value={form.verificationEvidence} onChange={event => update({ verificationEvidence: event.target.value })} placeholder="Test or transcript reference" /></label>
          </div>}
          <div className="studio-fields advanced-json">
            <label>References (JSON)<textarea rows={3} value={form.referencesJson} onChange={event => update({ referencesJson: event.target.value })} /></label>
            <label>Misconceptions (JSON)<textarea rows={3} value={form.misconceptionsJson} onChange={event => update({ misconceptionsJson: event.target.value })} /></label>
            <label>Provenance (JSON)<textarea rows={3} value={form.provenanceJson} onChange={event => update({ provenanceJson: event.target.value })} /></label>
          </div>
        </details>

        {warnings.length > 0 && <div className="studio-validation" role="status">
          <h3><AlertTriangle size={16} aria-hidden="true" /> Warnings</h3>
          <ul className="reading-list">{warnings.map((warning, index) => <li key={index}>{warning}</li>)}</ul>
        </div>}

        {form.text.trim().length > 5 && duplicates.length > 0 && <section className="studio-duplicates" aria-labelledby="q-duplicates">
          <h3 id="q-duplicates"><AlertTriangle size={16} aria-hidden="true" /> Possible duplicates</h3>
          <ul className="reading-list">{duplicates.slice(0, 5).map(match => <li key={match.id}>
            <span className={`status-badge ${match.kind === 'confirmed' ? 'bad' : 'warn'}`}>{match.kind === 'confirmed' ? 'Duplicate' : `${Math.round(match.score * 100)}% similar`}</span>{' '}
            <strong>{match.id}</strong> — {match.title}
          </li>)}</ul>
          <p className="muted">Open the question bank to compare them. Nothing is deleted or overwritten automatically.</p>
        </section>}

        {preview && <section aria-labelledby="q-preview"><h3 id="q-preview">Student-facing preview</h3>
          <StudioPreview doc={preview} catalog={catalog} /></section>}
      </div>
    </div>

    <div className="studio-action-bar" role="toolbar" aria-label="Question editor actions">
      <button type="button" className="button quiet" onClick={onCancel}><X size={16} aria-hidden="true" /> Cancel</button>
      <button type="button" className="button secondary" onClick={runPreview}><Eye size={16} aria-hidden="true" /> Preview</button>
      <button type="button" className="button secondary" disabled={saving || busy} onClick={() => void save(true)}><Save size={16} aria-hidden="true" /> Save and add another</button>
      <button type="button" className="button primary" disabled={saving || busy} onClick={() => void save(false)}><Check size={16} aria-hidden="true" /> {saving ? 'Saving…' : 'Save draft'}</button>
    </div>
  </section>
}

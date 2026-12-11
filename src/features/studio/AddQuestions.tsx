import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardPaste, FileUp, Library, PencilLine, Trash2 } from 'lucide-react'
import { adminHref } from '../admin/routes'
import type { Catalog } from './engine/content'
import { findQuestionDuplicates } from './engine/duplicates'
import { pasteExample, pasteQuestionDocuments, parsePastedQuestions, type ParsedPasteQuestion } from './engine/paste'
import type { QuestionDocument } from './engine/question'

const methods = [
  { to: 'questions/new/manual', icon: PencilLine, title: 'Create manually', text: 'Build one question with the visual editor. No JSON required.' },
  { to: 'questions/new/paste', icon: ClipboardPaste, title: 'Paste questions', text: 'Paste questions from ChatGPT, notes or a document, then review before importing.' },
  { to: 'questions/new/import', icon: FileUp, title: 'Import a file', text: 'Upload Excel, JSON, CSV, TXT or Markdown through the guided import.' },
  { to: 'questions', icon: Library, title: 'Use the question bank', text: 'Reuse existing questions when building a quiz or practice set.' },
] as const

export function AddQuestionsHub() {
  return <section className="studio-editor" aria-labelledby="add-questions-title">
    <header className="question-editor-head">
      <div><span className="eyebrow accent-text">Question workflow</span><h2 id="add-questions-title">Add questions</h2>
        <p>Every method uses the same question model and validation. Imported content is always saved as a draft.</p></div>
    </header>
    <div className="studio-method-grid">
      {methods.map(method => <Link className="studio-method card" key={method.to} to={adminHref(method.to)}>
        <span className="studio-method-icon"><method.icon size={20} aria-hidden="true" /></span>
        <strong>{method.title}</strong>
        <span className="muted">{method.text}</span>
      </Link>)}
    </div>
  </section>
}

interface ReviewRow extends ParsedPasteQuestion {
  selected: boolean
  acknowledged: boolean
}

function reviewErrors(row: ParsedPasteQuestion) {
  const errors: string[] = []
  if (!row.question.trim()) errors.push('Enter the question text.')
  if (row.options.length < 2) errors.push('Add at least two answer options.')
  if (row.options.some(option => !option.text.trim())) errors.push('Every answer option needs text.')
  if (new Set(row.options.map(option => option.text.trim().replace(/\s+/g, ' '))).size !== row.options.length) errors.push('Two answer options are the same.')
  if (!row.correctOptionIds.length) errors.push('Choose the correct answer.')
  if (!row.correctOptionIds.every(id => row.options.some(option => option.id === id))) errors.push('The correct answer must reference an available option.')
  if (!row.explanation.trim()) errors.push('Add an explanation.')
  return errors
}

export function PasteQuestions({ catalog, busy, onImport }: {
  catalog: Catalog
  busy: boolean
  onImport: (documents: QuestionDocument[]) => Promise<{ id: string; ok: boolean; error?: string }[]>
}) {
  const languages = catalog.filter(item => item.kind === 'language')
  const [language, setLanguage] = useState(languages[0]?.id ?? '')
  const [topic, setTopic] = useState('')
  const [lessonId, setLessonId] = useState('')
  const [objective, setObjective] = useState('')
  const [difficulty, setDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner')
  const [text, setText] = useState('')
  const [rows, setRows] = useState<ReviewRow[]>()
  const [parseError, setParseError] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [result, setResult] = useState<string[]>([])
  const [copied, setCopied] = useState('')
  const [importing, setImporting] = useState(false)
  const topics = catalog.filter(item => item.kind === 'topic' && item.data.language === language)
  const lessons = catalog.filter(item => item.kind === 'lesson' && item.data.language === language)
  const topicDocument = catalog.find(item => item.kind === 'topic' && item.id === topic)
  const objectives = topicDocument?.kind === 'topic' ? topicDocument.data.objectives : []
  const takenIds = useMemo(() => catalog.map(item => item.id), [catalog])
  const built = useMemo(() => rows ? pasteQuestionDocuments(rows, {
    language, topic, lessonId: lessonId || undefined, objective: objective || undefined, difficulty,
  }, catalog, takenIds) : [], [rows, language, topic, lessonId, objective, difficulty, catalog, takenIds])
  const rowState = (rows ?? []).map((row, index) => {
    const errors = reviewErrors(row)
    const duplicates = findQuestionDuplicates({ language, question: row.question, code: row.code }, catalog)
    const confirmedDuplicate = duplicates.some(match => match.kind === 'confirmed')
    const blocked = confirmedDuplicate && !row.acknowledged
    return { row, index, errors, duplicates, blocked, document: built[index]?.document }
  })
  const valid = rowState.filter(item => !item.errors.length && !item.blocked)
  const selected = valid.filter(item => item.row.selected)
  const duplicateCount = rowState.filter(item => item.duplicates.length).length
  const missingAnswer = (rows ?? []).filter(row => !row.correctOptionIds.length).length
  const missingFields = (rows ?? []).filter(row => !row.question.trim() || !row.explanation.trim()).length
  const canImport = Boolean(selected.length && confirmed && topic && language && !importing && !busy)
  const resultError = result.length > 0 && /rejected|failed/i.test(result.join(' '))

  function parse() {
    setParseError(''); setResult([]); setConfirmed(false)
    const parsed = parsePastedQuestions(text, { difficulty })
    if (parsed.error) { setParseError(parsed.error); setRows(undefined); return }
    setRows(parsed.questions.map(question => ({ ...question, selected: reviewErrors(question).length === 0, acknowledged: false })))
  }
  function patch(index: number, value: Partial<ReviewRow>) {
    setRows(current => current?.map((row, position) => position === index ? { ...row, ...value } : row))
  }
  function patchOption(index: number, id: string, value: string) {
    patch(index, { options: rows![index].options.map(option => option.id === id ? { ...option, text: value } : option) })
  }
  function toggleCorrect(index: number, id: string) {
    const row = rows![index]
    const next = row.correctOptionIds.includes(id) ? row.correctOptionIds.filter(value => value !== id) : [...row.correctOptionIds, id]
    patch(index, { correctOptionIds: next })
  }
  async function importSelected() {
    if (!canImport) return
    setImporting(true)
    try {
      const outcomes = await onImport(selected.map(item => item.document!).filter(Boolean))
      setResult(outcomes.map(outcome => outcome.ok ? `${outcome.id}: draft saved.` : `${outcome.id}: ${outcome.error ?? 'rejected.'}`))
      setConfirmed(false)
    } catch (cause) {
      setResult([cause instanceof Error ? cause.message : 'The import could not be completed.'])
    } finally {
      setImporting(false)
    }
  }
  async function copyExample() {
    try { await navigator.clipboard.writeText(pasteExample); setCopied('Example copied.') }
    catch { setCopied('Could not copy. Select the example text and copy it manually.') }
  }
  return <section className="studio-editor" aria-labelledby="paste-title">
    <header className="question-editor-head">
      <div><span className="eyebrow accent-text">Bulk upload</span><h2 id="paste-title">Paste questions</h2>
        <p>Use questions written by an AI assistant, a document or your own notes. Nothing is saved until you review and confirm.</p></div>
    </header>
    <div className="studio-fields">
      <label>Course<select value={language} onChange={event => { setLanguage(event.target.value); setTopic(''); setLessonId(''); setObjective('') }}>
        <option value="">Choose a course</option>{languages.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select></label>
      <label>Topic<select value={topic} onChange={event => { setTopic(event.target.value); setObjective('') }}>
        <option value="">Choose a topic</option>{topics.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select></label>
      <label>Associated lesson<select value={lessonId} onChange={event => setLessonId(event.target.value)}>
        <option value="">No associated lesson</option>{lessons.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
      </select></label>
      <label>Default difficulty<select value={difficulty} onChange={event => setDifficulty(event.target.value as typeof difficulty)}>
        {['beginner', 'intermediate', 'advanced'].map(value => <option key={value} value={value}>{value}</option>)}
      </select></label>
      {objectives.length > 0 && <label>Learning objective<select value={objective} onChange={event => setObjective(event.target.value)}>
        <option value="">Use the topic default</option>{objectives.map(item => <option key={item.id} value={item.id}>{item.text}</option>)}
      </select></label>}
    </div>
    <label className="studio-wide-field">Paste questions
      <textarea rows={12} className="paste-area" value={text} onChange={event => { setText(event.target.value); setRows(undefined); setResult([]); setConfirmed(false) }}
        placeholder={`Q1. Which data type stores whole numbers in C?\nA. int\nB. float\nC. char\nD. double\n\nAnswer: A\nExplanation: The int data type stores whole numbers.`} />
    </label>
    <div className="studio-actions">
      <button type="button" className="button secondary" disabled={!text.trim()} onClick={parse}><ClipboardPaste size={16} aria-hidden="true" /> Parse questions</button>
      <button type="button" className="button quiet" disabled={!text} onClick={() => { setText(''); setRows(undefined); setParseError(''); setResult([]) }}>Clear input</button>
      <button type="button" className="button quiet" onClick={() => void copyExample()}>Copy example</button>
      {copied && <span role="status" className="muted">{copied}</span>}
    </div>
    {parseError && <p className="error-text" role="alert">{parseError}</p>}
    {rows && <section className="paste-review" aria-labelledby="paste-review-title">
      <h3 id="paste-review-title">Review before importing</h3>
      <dl className="paste-summary">
        <div><dt>Detected</dt><dd>{rows.length}</dd></div>
        <div><dt>Valid</dt><dd>{valid.length}</dd></div>
        <div><dt>Invalid</dt><dd>{rowState.filter(item => item.errors.length).length}</dd></div>
        <div><dt>Duplicates</dt><dd>{duplicateCount}</dd></div>
        <div><dt>Missing answers</dt><dd>{missingAnswer}</dd></div>
        <div><dt>Missing fields</dt><dd>{missingFields}</dd></div>
        <div><dt>Selected</dt><dd>{selected.length}</dd></div>
      </dl>
      <div className="studio-actions">
        <button type="button" className="button secondary" onClick={() => setRows(current => current?.map((row, index) => ({ ...row, selected: !rowState[index].errors.length && !rowState[index].blocked })))}>Select all valid</button>
        <button type="button" className="button quiet" onClick={() => setRows(current => current?.map(row => ({ ...row, selected: false })))}>Clear selection</button>
        <label className="paste-bulk">Set selected difficulty
          <select value={difficulty} onChange={event => {
            const value = event.target.value as typeof difficulty
            setDifficulty(value)
            setRows(current => current?.map(row => row.selected ? { ...row, difficulty: value } : row))
          }}>{['beginner', 'intermediate', 'advanced'].map(value => <option key={value} value={value}>{value}</option>)}</select>
        </label>
      </div>
      <ol className="paste-rows">
        {rowState.map(({ row, index, errors, duplicates, blocked }) => <li key={index} className={errors.length ? 'has-error' : ''}>
          <div className="paste-row-head">
            <label className="paste-select"><input type="checkbox" checked={row.selected} onChange={event => patch(index, { selected: event.target.checked })} />
              <strong>Question {index + 1}</strong></label>
            <span className={`status-badge ${errors.length ? 'bad' : blocked ? 'warn' : 'ok'}`}>
              {errors.length ? 'Needs fixes' : blocked ? 'Duplicate' : 'Ready'}
            </span>
            <button type="button" className="icon-button" aria-label={`Remove question ${index + 1}`} onClick={() => setRows(current => current?.filter((_, position) => position !== index))}><Trash2 size={15} /></button>
          </div>
          {errors.length > 0 && <ul className="paste-issues">{errors.map(error => <li key={error}>{error}</li>)}</ul>}
          {duplicates.length > 0 && <div className="paste-duplicate" role="note">
            <span><strong>Possible duplicate:</strong> {duplicates[0].id} — {duplicates[0].title}</span>
            {duplicates.some(match => match.kind === 'confirmed') && <button type="button" className="button quiet" onClick={() => patch(index, { acknowledged: !row.acknowledged })}>
              {row.acknowledged ? 'Undo keep' : 'Keep anyway'}</button>}
          </div>}
          <details className="studio-inline-edit">
            <summary>Edit question {index + 1}</summary>
            <div className="studio-fields">
              <label className="studio-wide-field">Question text<textarea rows={2} value={row.question} onChange={event => patch(index, { question: event.target.value })} /></label>
              <label>Difficulty<select value={row.difficulty} onChange={event => patch(index, { difficulty: event.target.value as typeof difficulty })}>
                {['beginner', 'intermediate', 'advanced'].map(value => <option key={value} value={value}>{value}</option>)}
              </select></label>
              <label className="studio-wide-field">Explanation<textarea rows={3} value={row.explanation} onChange={event => patch(index, { explanation: event.target.value })} /></label>
            </div>
            <fieldset className="paste-options"><legend>Answer options</legend>
              {row.options.map(option => <div key={option.id} className="paste-option">
                <span className="studio-option-id" aria-hidden="true">{option.id.toUpperCase()}</span>
                <input aria-label={`Question ${index + 1} option ${option.id.toUpperCase()}`} value={option.text} onChange={event => patchOption(index, option.id, event.target.value)} />
                <label className="studio-correct"><input type="checkbox" checked={row.correctOptionIds.includes(option.id)} onChange={() => toggleCorrect(index, option.id)} /> Correct</label>
              </div>)}
            </fieldset>
          </details>
        </li>)}
      </ol>
      <label className="paste-confirm"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
        I reviewed these questions and confirm the import. They will be saved as drafts.</label>
      {!topic && <p className="muted">Choose a topic before importing.</p>}
      <div className="studio-actions">
        <button type="button" className="button primary" disabled={!canImport} onClick={() => void importSelected()}>
          {importing ? 'Importing…' : `Import ${selected.length} selected drafts`}
        </button>
        <span className="muted">Drafts never reach learners until they are reviewed and published.</span>
      </div>
    </section>}
    {result.length > 0 && <div className={resultError ? 'studio-validation is-error' : 'studio-validation'} role="status">
      <h3>Import results</h3><ul className="reading-list">{result.map((message, index) => <li key={index}>{message}</li>)}</ul>
    </div>}
  </section>
}

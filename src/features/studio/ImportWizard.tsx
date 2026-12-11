import { useMemo, useRef, useState } from 'react'
import { FileText, UploadCloud } from 'lucide-react'
import { download } from './download'
import { identity, parseImport, validateDocument, type Catalog, type Document, type StudioRow } from './engine/content'
import { csvCell, parseQuestionCsv, questionCsvTemplate, questionJsonTemplate, summarizeImport, type ImportRow } from './engine/import'
import { findQuestionDuplicates } from './engine/duplicates'
import { pasteExample, pasteQuestionDocuments, parsePastedQuestions } from './engine/paste'

type Mode = 'json' | 'csv' | 'text' | 'xlsx'

export interface ImportHistoryEntry {
  id: string
  at: number
  source: string
  total: number
  accepted: number
  rejected: number
  unchanged: number
}

export interface ImportOutcome { id: string; ok: boolean; version?: number; error?: string; replayed?: boolean }

const modes: { value: Mode; label: string }[] = [
  { value: 'json', label: 'JSON' },
  { value: 'csv', label: 'CSV questions' },
  { value: 'xlsx', label: 'Excel questions' },
  { value: 'text', label: 'Paste text or Markdown' },
]

export function ImportWizard({ catalog, bundled, rows, busy, history, onImport }: {
  catalog: Catalog
  bundled: Catalog
  rows: StudioRow[]
  busy: boolean
  history?: ImportHistoryEntry[]
  onImport: (documents: Document[], meta: { source: string; total: number; rejected: number; unchanged: number }) => Promise<ImportOutcome[]>
}) {
  const [mode, setMode] = useState<Mode>('json')
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<{ error?: string; rows: ImportRow[] }>()
  const [result, setResult] = useState<string[]>([])
  const [fileError, setFileError] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [importing, setImporting] = useState(false)
  const [reading, setReading] = useState(false)
  const [language, setLanguage] = useState(catalog.find(item => item.kind === 'language')?.id ?? '')
  const [topic, setTopic] = useState('')
  const [lessonId, setLessonId] = useState('')
  const [objective, setObjective] = useState('')
  const [difficulty, setDifficulty] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner')
  const fileRead = useRef(0)
  const languages = catalog.filter(item => item.kind === 'language')
  const topics = catalog.filter(item => item.kind === 'topic' && item.data.language === language)
  const lessons = catalog.filter(item => item.kind === 'lesson' && item.data.language === language)
  const topicDocument = catalog.find(item => item.kind === 'topic' && item.id === topic)
  const objectives = topicDocument?.kind === 'topic' ? topicDocument.data.objectives : []
  const summary = preview ? summarizeImport(preview.rows) : undefined
  const rejected = preview?.rows.filter(row => row.errors.length) ?? []
  const acceptedDocs = useMemo(() => summary?.documents ?? [], [summary])

  function reset(value: Mode) {
    fileRead.current++
    setMode(value); setText(''); setPreview(undefined); setConfirmed(false); setFileError(''); setResult([]); setReading(false)
  }
  function receive(file: File) {
    const id = ++fileRead.current
    setFileError(''); setText(''); setPreview(undefined); setConfirmed(false); setResult([])
    setReading(false)
    if (file.size > 512_000) { setFileError('Import exceeds 512 KB.'); return }
    const name = file.name.toLowerCase()
    if (!/\.(xlsx|csv|json|txt|md|markdown)$/.test(name)) {
      setFileError('Choose an XLSX, CSV, JSON, TXT or Markdown file.')
      return
    }
    const format: Mode = name.endsWith('.xlsx') ? 'xlsx' : name.endsWith('.csv') ? 'csv' : name.endsWith('.json') ? 'json' : 'text'
    setMode(format)
    setReading(true)
    const contents = format === 'xlsx'
      ? import('./engine/spreadsheet').then(async module => module.spreadsheetToCsv(await file.arrayBuffer()))
      : file.text()
    void contents.then(value => { if (fileRead.current === id) setText(value) })
      .catch(cause => { if (fileRead.current === id) setFileError(format === 'xlsx' && cause instanceof Error ? cause.message : 'Could not read the file.') })
      .finally(() => { if (fileRead.current === id) setReading(false) })
  }
  function parse() {
    setResult([]); setConfirmed(false)
    if (mode === 'csv' || mode === 'xlsx') {
      const parsed = parseQuestionCsv(text, catalog, mode === 'xlsx' ? 'Excel import' : 'CSV import')
      const existing = new Set(rows.filter(row => row.kind === 'question').map(row => row.content_id))
      const previewRows = mode === 'xlsx' ? parsed.rows.map(row =>
        row.disposition !== 'unchanged' && (row.disposition === 'new version' || existing.has(row.id))
          ? { ...row, errors: [...row.errors, 'This ID is already in use. Edit the existing question or use a new ID.'] }
          : row
      ) : parsed.rows
      setPreview({ error: parsed.error, rows: previewRows })
      return
    }
    if (mode === 'text') {
      if (!topic || !language) { setPreview({ error: 'Choose a course and topic before previewing pasted questions.', rows: [] }); return }
      const parsed = parsePastedQuestions(text, { difficulty })
      if (parsed.error) { setPreview({ error: parsed.error, rows: [] }); return }
      const used = catalog.map(item => item.id)
      const built = pasteQuestionDocuments(parsed.questions, { language, topic, lessonId: lessonId || undefined, objective: objective || undefined, difficulty }, catalog, used)
      const importRows: ImportRow[] = built.map((item, index) => {
        const validation = validateDocument(item.document, catalog)
        const previous = catalog.find(doc => identity(doc) === identity(item.document))
        const duplicates = findQuestionDuplicates(item.document.data.question, catalog)
        const duplicateErrors = duplicates.filter(match => match.kind === 'confirmed').map(match => `Duplicate of ${match.id}.`)
        return {
          line: index + 1, id: item.id, document: item.document,
          disposition: previous ? 'new version' : 'addition',
          errors: [...item.errors, ...validation.errors, ...duplicateErrors],
          warnings: [...parsed.questions[index].warnings, ...validation.warnings],
        }
      })
      setPreview({ rows: importRows })
      return
    }
    const parsed = parseImport(text, catalog)
    setPreview({
      error: parsed.error,
      rows: parsed.items.map((item, index) => ({
        line: index + 1, id: item.document?.id ?? `item-${index + 1}`,
        document: item.document, disposition: item.disposition as ImportRow['disposition'],
        errors: item.errors, warnings: item.warnings,
      })),
    })
  }
  async function downloadTemplate() {
    if (mode === 'csv') download(questionCsvTemplate, 'kidquill-question-template.csv', 'text/csv')
    else if (mode === 'xlsx') {
      try {
        const { questionSpreadsheetTemplate } = await import('./engine/spreadsheet')
        download(questionSpreadsheetTemplate(), 'kidquill-question-template.xlsx')
      } catch { setFileError('Could not prepare the spreadsheet template. Try again.') }
    }
    else if (mode === 'text') download(pasteExample, 'kidquill-question-paste-example.txt', 'text/plain')
    else download(questionJsonTemplate, 'kidquill-question-template.json')
  }
  function downloadErrorReport() {
    const header = 'line,id,errors,warnings'
    const body = rejected.map(row => [row.line, row.id, row.errors.join(' | '), row.warnings.join(' | ')].map(value => csvCell(String(value))).join(','))
    download([header, ...body].join('\r\n'), 'kidquill-import-errors.csv', 'text/csv')
  }
  async function confirmImport() {
    if (!confirmed || !summary || !summary.accepted || importing) return
    setImporting(true)
    try {
      const outcomes = await onImport(acceptedDocs, {
        source: mode === 'xlsx' ? 'Excel import' : mode === 'csv' ? 'CSV import' : mode === 'text' ? 'Pasted text import' : 'JSON import',
        total: summary.total, rejected: summary.rejected, unchanged: summary.unchanged,
      })
      setResult(outcomes.map(outcome => outcome.replayed ? `${outcome.id}: version ${outcome.version} was already imported.` : outcome.ok
        ? `${outcome.id}: draft v${outcome.version ?? 1} saved.`
        : `${outcome.id}: ${outcome.error ?? 'rejected.'}`))
      setPreview(undefined); setText(''); setConfirmed(false)
    } catch (cause) {
      setResult([cause instanceof Error ? cause.message : 'The import could not be completed.'])
    } finally {
      setImporting(false)
    }
  }
  return <section className="card reading-card studio-editor import-wizard" aria-labelledby="import-title">
    <header className="question-editor-head"><div><span className="eyebrow accent-text">Content operations</span>
      <h2 id="import-title">Import and export</h2>
      <p>Import JSON for any content kind, Excel or CSV for questions, or pasted text/Markdown questions. Confirmed rows are saved together and always become drafts.</p></div></header>
    <ol className="import-steps" aria-label="Import steps">
      <li><span>1</span>Choose a file or paste content</li>
      <li><span>2</span>Set course defaults</li>
      <li><span>3</span>Preview and map</li>
      <li><span>4</span>Validate and check duplicates</li>
      <li><span>5</span>Confirm drafts</li>
    </ol>
    <div className="studio-actions" role="group" aria-label="Import format">
      {modes.map(item => <button key={item.value} type="button" className={`button ${mode === item.value ? 'primary' : 'secondary'}`} aria-pressed={mode === item.value}
        onClick={() => reset(item.value)}>{item.label}</button>)}
    </div>
    <div className="studio-actions">
      <button className="button secondary" type="button" onClick={() => void downloadTemplate()}>Download {mode === 'xlsx' ? 'Excel' : mode === 'csv' ? 'CSV' : mode === 'text' ? 'text' : 'JSON'} template</button>
      <button className="button secondary" type="button" disabled={rejected.length === 0} onClick={downloadErrorReport}>Download error report</button>
      <button className="button secondary" type="button" disabled={!rows.some(row => row.state === 'draft')} onClick={() => download({
        version: 1, documents: rows.filter(row => row.state === 'draft').map(row => row.payload),
      }, 'kidquill-drafts.json')}>Export drafts</button>
      <button className="button secondary" type="button" disabled={!rows.some(row => row.state === 'published')} onClick={() => {
        const documents = rows.filter(row => row.state === 'published').map(row => row.payload)
        const invalid = documents.flatMap(document => {
          const validation = validateDocument(document, [...(documents as Document[]), ...bundled])
          return validation.errors.map(message => `${(document as { id?: string }).id ?? 'document'}: ${message}`)
        })
        setResult(invalid.length ? invalid : [`Exported ${documents.length} published versions.`])
        if (!invalid.length) download({ version: 1, delivery: 'dynamic', documents }, 'kidquill-publication.json')
      }}>Export published versions</button>
    </div>
    {mode === 'text' && <div className="studio-fields import-defaults">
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
    </div>}
    <div className="studio-drop" onDragOver={event => event.preventDefault()} onDrop={event => {
      event.preventDefault()
      if (event.dataTransfer.files.length !== 1) { setFileError('Drop one file at a time.'); return }
      receive(event.dataTransfer.files[0])
    }}>
      <UploadCloud size={22} aria-hidden="true" />
      <p>Drop an XLSX, JSON, CSV, TXT or Markdown file here, or choose it below.</p>
      <label>Upload content file<input type="file" accept=".xlsx,.csv,text/csv,.json,application/json,.txt,text/plain,.md,.markdown,text/markdown" onChange={event => {
        const file = event.target.files?.[0]
        if (file) receive(file)
        event.target.value = ''
      }} /></label>
      {mode === 'xlsx' && <small>Use one sheet with the template headers, up to 100 questions, and no formulas.</small>}
    </div>
    {mode !== 'xlsx' && <label>{mode === 'csv' ? 'Paste question CSV' : mode === 'text' ? 'Paste questions in text or Markdown' : 'Paste content JSON'}
      <textarea rows={10} value={text} onChange={event => { fileRead.current++; setText(event.target.value); setPreview(undefined); setConfirmed(false); setFileError('') }} />
    </label>}
    {reading && <p role="status">Reading the file…</p>}
    <div className="studio-actions">
      <button className="button secondary" type="button" disabled={!text.trim()} onClick={parse}>Preview import</button>
      <span className="muted">{text.length.toLocaleString()} characters</span>
    </div>
    {(fileError || preview?.error) && <p role="alert" className="error-text">{fileError || preview?.error}</p>}
    {summary && <>
      <h3>Import preview</h3>
      <p role="status">{summary.total} rows · {summary.accepted} accepted ({summary.additions} new, {summary.versions} new versions) · {summary.rejected} rejected · {summary.unchanged} unchanged</p>
      <ul className="reading-list import-rows">{preview?.rows.map(row => <li key={`${row.line}/${row.id}`} className={row.errors.length ? 'has-error' : ''}>
        <div><strong>{row.id} — {row.errors.length ? 'rejected' : row.disposition}</strong>{mode === 'xlsx' && ` · Row ${row.line}`}</div>
        {[...row.errors, ...row.warnings].map((message, index) => <p key={index}>{message}</p>)}
      </li>)}</ul>
      <label className="paste-confirm"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} /> I reviewed these drafts and confirm the import.</label>
      <button className="button primary" disabled={busy || importing || !confirmed || !summary.accepted} onClick={() => void confirmImport()}>
        {importing ? 'Importing…' : `Import ${summary.accepted} accepted drafts`}
      </button>
    </>}
    {result.length > 0 && <ul className="reading-list" role="status">{result.map((message, index) => <li key={index}>{message}</li>)}</ul>}
    {history?.length ? <section aria-labelledby="import-history">
      <h3 id="import-history">Import history</h3>
      <ul className="reading-list">{history.map(entry => <li key={entry.id}>
        {new Date(entry.at).toLocaleString()} · {entry.source} · {entry.accepted}/{entry.total} accepted · {entry.rejected} rejected
      </li>)}</ul>
    </section> : <section aria-labelledby="import-history"><h3 id="import-history">Import history</h3><p className="muted">No imports have been recorded on this device yet.</p></section>}
    <p className="muted"><FileText size={14} aria-hidden="true" /> All imported text is treated as untrusted plain text. HTML and active content are rejected by validation.</p>
  </section>
}

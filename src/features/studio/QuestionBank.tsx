import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Archive, Copy, Eye, History, PencilLine, Plus, Search, Settings2, X } from 'lucide-react'
import { Modal } from '../../components/ui'
import { adminHref } from '../admin/routes'
import { download } from './download'
import { decodeStudioRow, identity, validateDocument, type Catalog, type Document, type StudioRow } from './engine/content'
import { exportQuestionsCsv } from './engine/import'
import { StudioPreview } from './StudioEditor'

type QuestionDocument = Extract<Document, { kind: 'question' }>
interface Item { doc: Document; row?: StudioRow }
export interface BulkPatch { difficulty?: string; topic?: string }

const pageSize = 15

/** One row per question identity: the newest Studio version, or the bundled question. */
export function collectQuestionItems(rows: StudioRow[], library: Catalog): Item[] {
  const map = new Map<string, Item>()
  for (const doc of library) if (doc.kind === 'question') map.set(identity(doc), { doc })
  // Rows arrive newest first. Applying them oldest first leaves the newest version visible.
  for (const row of [...rows].reverse()) {
    if (row.kind !== 'question') continue
    const doc = decodeStudioRow(row)
    if (doc) map.set(identity(doc), { doc, row })
  }
  return [...map.values()]
}

export function QuestionBank({ rows, library, catalog, busy, compact, onCompact, onEdit, onDuplicate, onArchive, onBulkArchive, onBulkPatch }: {
  rows: StudioRow[]
  library: Catalog
  catalog: Catalog
  busy: boolean
  compact: boolean
  onCompact: (value: boolean) => void
  onEdit: (item: Item) => void
  onDuplicate: (doc: Document) => void
  onArchive: (item: Item) => Promise<void>
  onBulkArchive: (items: Item[]) => Promise<void>
  onBulkPatch: (items: Item[], patch: BulkPatch) => Promise<void>
}) {
  const [search] = useSearchParams()
  const [query, setQuery] = useState('')
  const deferredQuery = useDeferredValue(query)
  const [filter, setFilter] = useState({
    language: search.get('language') ?? '', topic: search.get('topic') ?? '', lesson: '',
    difficulty: '', type: '', state: search.get('state') ?? '', validation: 'all',
  })
  useEffect(() => {
    setFilter(current => ({ ...current, state: search.get('state') ?? '', language: search.get('language') ?? '', topic: search.get('topic') ?? '' }))
  }, [search])
  const [page, setPage] = useState(0)
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [preview, setPreview] = useState<Document>()
  const [bulkOpen, setBulkOpen] = useState(false)
  const [bulkValue, setBulkValue] = useState<BulkPatch>({})
  const [working, setWorking] = useState(false)
  const [result, setResult] = useState('')
  const items = useMemo(() => collectQuestionItems(rows, library), [rows, library])
  // The validation filter is computed on demand because duplicate checking is
  // deliberately thorough. It does not run while the filter is on "All".
  const validationIndex = useMemo(() => {
    if (filter.validation === 'all') return undefined
    const map = new Map<string, boolean>()
    for (const item of items) map.set(identity(item.doc), validateDocument(item.doc, catalog).errors.length === 0)
    return map
  }, [filter.validation, items, catalog])
  const applied = useMemo(() => items.filter(({ doc, row }) => {
    if (doc.kind !== 'question') return true
    const question = doc.data.question
    const language = question.language
    const topic = question.topic
    const lesson = doc.data.lessonId ?? ''
    const state = row?.state ?? 'bundled'
    const needle = deferredQuery.trim().toLowerCase()
    return (!filter.language || language === filter.language) && (!filter.topic || topic === filter.topic) &&
      (!filter.lesson || lesson === filter.lesson) && (!filter.difficulty || question.difficulty === filter.difficulty) &&
      (!filter.type || question.type === filter.type) && (!filter.state || state === filter.state) &&
      (filter.validation === 'all' || validationIndex?.get(identity(doc)) === (filter.validation === 'valid')) &&
      `${doc.id} ${doc.title} ${question.question}`.toLowerCase().includes(needle)
  }), [items, deferredQuery, filter, validationIndex])
  const pageItems = applied.slice(Math.min(page, Math.max(0, Math.ceil(applied.length / pageSize) - 1)) * pageSize, Math.min(page, Math.max(0, Math.ceil(applied.length / pageSize) - 1)) * pageSize + pageSize)
  const pageIndex = Math.min(page, Math.max(0, Math.ceil(applied.length / pageSize) - 1))
  const pageValidation = useMemo(() => new Map(pageItems.map(item => [identity(item.doc), validateDocument(item.doc, catalog)])), [pageItems, catalog])
  const chosenItems = items.filter(item => chosen.has(identity(item.doc)))
  const languages = catalog.filter(item => item.kind === 'language')
  const topics = catalog.filter(item => item.kind === 'topic' && (!filter.language || item.data.language === filter.language))
  const lessons = catalog.filter(item => item.kind === 'lesson' && (!filter.language || item.data.language === filter.language))

  function choose(key: string, value: boolean) {
    setChosen(current => {
      const next = new Set(current)
      if (value) next.add(key); else next.delete(key)
      return next
    })
  }
  function clearFilters() {
    setQuery('')
    setFilter({ language: '', topic: '', lesson: '', difficulty: '', type: '', state: '', validation: 'all' })
    setPage(0)
  }
  async function run(task: () => Promise<void>, message: string) {
    if (working || busy) return
    setWorking(true); setResult('')
    try { await task(); setResult(message) } catch (cause) {
      setResult(cause instanceof Error ? cause.message : 'The action could not be completed.')
    } finally { setWorking(false) }
  }
  return <>
    <div className="studio-bank-toolbar">
      <label className="studio-search"><Search size={16} aria-hidden="true" />
        <span className="accessible-text">Search content</span>
        <input type="search" value={query} placeholder="Search questions or IDs" onChange={event => { setQuery(event.target.value); setPage(0) }} />
      </label>
      <Link className="button primary" to={adminHref('questions/new')}><Plus size={16} aria-hidden="true" /> Add questions</Link>
    </div>
    <section id="question-filters" className="studio-filter-panel" aria-label="Question filters">
      <div className="studio-filters">
        <label>Language<select value={filter.language} onChange={event => { setFilter({ ...filter, language: event.target.value, topic: '', lesson: '' }); setPage(0) }}>
          <option value="">All languages</option>{languages.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select></label>
        <label>Topic<select value={filter.topic} onChange={event => { setFilter({ ...filter, topic: event.target.value }); setPage(0) }}>
          <option value="">All topics</option>{topics.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select></label>
        <label>Lesson<select value={filter.lesson} onChange={event => { setFilter({ ...filter, lesson: event.target.value }); setPage(0) }}>
          <option value="">All lessons</option>{lessons.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select></label>
        <label>Difficulty<select value={filter.difficulty} onChange={event => { setFilter({ ...filter, difficulty: event.target.value }); setPage(0) }}>
          <option value="">All difficulties</option>{['beginner', 'intermediate', 'advanced'].map(value => <option key={value}>{value}</option>)}
        </select></label>
        <label>Type<select value={filter.type} onChange={event => { setFilter({ ...filter, type: event.target.value }); setPage(0) }}>
          <option value="">All types</option>{['single_choice', 'true_false', 'output', 'error', 'fill', 'multiple'].map(value => <option key={value}>{value}</option>)}
        </select></label>
        <label>Publication state<select value={filter.state} onChange={event => { setFilter({ ...filter, state: event.target.value }); setPage(0) }}>
          <option value="">All states</option>{['bundled', 'draft', 'validated', 'reviewed', 'published', 'archived'].map(value => <option key={value}>{value}</option>)}
        </select></label>
        <label>Validation<select value={filter.validation} onChange={event => { setFilter({ ...filter, validation: event.target.value }); setPage(0) }}>
          <option value="all">All</option><option value="valid">No structural issues</option><option value="invalid">Has issues</option>
        </select></label>
      </div>
      <div className="studio-actions">
        <button type="button" className="button quiet" onClick={clearFilters}><X size={15} aria-hidden="true" /> Clear filters</button>
        <details className="studio-table-settings">
          <summary><Settings2 size={15} aria-hidden="true" /> Table settings</summary>
          <label className="density-control"><input type="checkbox" checked={compact} onChange={event => onCompact(event.target.checked)} /> Compact table rows</label>
        </details>
      </div>
    </section>
    {result && <p role="status" className="studio-action-result">{result}</p>}
    <div className={`studio-table card${compact ? ' is-compact' : ''}`}>
      <table>
        <thead><tr>
          <th scope="col"><input type="checkbox" aria-label="Select all visible questions" checked={pageItems.length > 0 && pageItems.every(item => chosen.has(identity(item.doc)))}
            onChange={event => setChosen(event.target.checked ? new Set([...chosen, ...pageItems.map(item => identity(item.doc))]) : new Set([...chosen].filter(key => !pageItems.some(item => identity(item.doc) === key))))} /></th>
          <th scope="col">Question</th><th scope="col">Language</th><th scope="col">Topic</th><th scope="col">Type</th>
          <th scope="col">Difficulty</th><th scope="col">Status</th><th scope="col">Validation</th><th scope="col">Last updated</th><th scope="col">Actions</th>
        </tr></thead>
        <tbody>{pageItems.map(item => {
          const key = identity(item.doc)
          const question = item.doc.kind === 'question' ? item.doc.data.question : undefined
          const validation = pageValidation.get(key)
          return <tr key={key}>
            <td><input type="checkbox" aria-label={`Select ${item.doc.title}`} checked={chosen.has(key)} onChange={event => choose(key, event.target.checked)} /></td>
            <th scope="row"><button type="button" className="text-link" onClick={() => onEdit(item)}>{item.doc.title || item.doc.id}</button><small>{item.doc.id}</small></th>
            <td>{question?.language ?? '—'}</td><td>{question?.topic ?? '—'}</td>
            <td>{question ? question.type.replaceAll('_', ' ') : '—'}</td><td>{question?.difficulty ?? '—'}</td>
            <td><span className={`status-badge ${item.row?.state === 'published' ? 'ok' : item.row?.state === 'archived' ? '' : item.row ? 'warn' : 'accent'}`}>{item.row?.state ?? 'bundled'}</span></td>
            <td>{validation ? (validation.errors.length ? <span className="status-badge bad">{validation.errors.length} issue{validation.errors.length === 1 ? '' : 's'}</span> : <span className="status-badge ok">Valid</span>) : '—'}</td>
            <td>{item.row ? new Date(item.row.created_at).toLocaleDateString() : <span className="muted">Bundled</span>}</td>
            <td><div className="table-actions">
              <button type="button" className="icon-button" aria-label={`Edit question ${item.doc.id}`} onClick={() => onEdit(item)}><PencilLine size={15} /></button>
              <button type="button" className="icon-button" aria-label={`Preview question ${item.doc.id}`} onClick={() => setPreview(item.doc)}><Eye size={15} /></button>
              <button type="button" className="icon-button" aria-label={`Duplicate question ${item.doc.id}`} onClick={() => onDuplicate(item.doc)}><Copy size={15} /></button>
              <Link className="icon-button" aria-label={`Version history for question ${item.doc.id}`} to={adminHref(`history?id=${encodeURIComponent(item.doc.id)}`)}><History size={15} /></Link>
              <button type="button" className="icon-button" aria-label={`Archive question ${item.doc.id}`} disabled={!item.row || working || item.row.state === 'archived'}
                onClick={() => void run(async () => { await onArchive(item) }, 'Archive request completed.')}><Archive size={15} /></button>
            </div></td>
          </tr>
        })}</tbody>
      </table>
    </div>
    {!items.length && <div className="studio-empty card">
      <Plus size={22} aria-hidden="true" /><h2>No questions yet</h2>
      <p>Add your first question manually, paste a batch, or import a file.</p>
      <Link className="button primary" to={adminHref('questions/new')}>Add questions</Link>
    </div>}
    {items.length > 0 && !applied.length && <div className="studio-empty card">
      <Search size={22} aria-hidden="true" /><h2>No questions match</h2><p>Try a different search or clear the filters.</p>
      <button type="button" className="button secondary" onClick={clearFilters}>Clear filters</button>
    </div>}
    <div className="studio-pagination">
      <button className="button secondary" disabled={!pageIndex} onClick={() => setPage(pageIndex - 1)}>Previous page</button>
      <span role="status">{applied.length} results · Page {pageIndex + 1} of {Math.max(1, Math.ceil(applied.length / pageSize))}</span>
      <button className="button secondary" disabled={(pageIndex + 1) * pageSize >= applied.length} onClick={() => setPage(pageIndex + 1)}>Next page</button>
    </div>
    {chosenItems.length > 0 && <div className="studio-bulk-bar" role="region" aria-label="Bulk actions">
      <strong>{chosenItems.length} selected</strong>
      <button type="button" className="button secondary" onClick={() => download(exportQuestionsCsv(chosenItems.map(item => item.doc)), 'kidquill-selected.csv', 'text/csv')}>Export selected</button>
      <button type="button" className="button secondary" onClick={() => setBulkOpen(value => !value)} aria-expanded={bulkOpen}>Change topic or difficulty</button>
      <button type="button" className="button secondary" disabled={working} onClick={() => void run(async () => { await onBulkArchive(chosenItems); setChosen(new Set()) }, 'Selected drafts were archived.')}>Archive selected</button>
      <button type="button" className="button quiet" onClick={() => setChosen(new Set())}>Clear selection</button>
      {bulkOpen && <div className="studio-bulk-form">
        <label>Topic<select value={bulkValue.topic ?? ''} onChange={event => setBulkValue({ ...bulkValue, topic: event.target.value || undefined })}>
          <option value="">Keep topic</option>{catalog.filter(item => item.kind === 'topic').map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select></label>
        <label>Difficulty<select value={bulkValue.difficulty ?? ''} onChange={event => setBulkValue({ ...bulkValue, difficulty: event.target.value || undefined })}>
          <option value="">Keep difficulty</option>{['beginner', 'intermediate', 'advanced'].map(value => <option key={value}>{value}</option>)}
        </select></label>
        <button type="button" className="button primary" disabled={working || (!bulkValue.topic && !bulkValue.difficulty)} onClick={() => void run(async () => {
          await onBulkPatch(chosenItems, bulkValue); setChosen(new Set()); setBulkOpen(false); setBulkValue({})
        }, 'Selected questions were updated as new draft versions.')}>Apply to selected</button>
        <span className="muted">Only draft, validated or reviewed versions can be changed.</span>
      </div>}
    </div>}
    {preview && <Modal title="Question preview" close={() => setPreview(undefined)}>
      <StudioPreview doc={preview} catalog={catalog} />
    </Modal>}
  </>
}

export type { Item as QuestionBankItem, QuestionDocument }

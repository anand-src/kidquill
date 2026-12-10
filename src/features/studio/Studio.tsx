import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Navigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { Brand, Modal } from '../../components/ui'
import { initializeCloud, useAccount } from '../../services/cloud/account'
import { cloudClient } from '../../services/cloud/client'
import { cloudConfig } from '../../services/cloud/config'
import { readImportHistory, recordImport } from '../../services/database'
import { useSettings } from '../../stores/settings'
import { bundledCatalog } from './engine/catalog'
import { documentSchema, identity, parseImport, validateDocument, type Catalog, type ContentKind, type Document, type StudioRow } from './engine/content'
import { exportQuestionsCsv, parseQuestionCsv, questionCsvTemplate, questionJsonTemplate, summarizeImport, type ImportRow } from './engine/import'
import { changeVersion, importDocuments, loadStudio, resolveReport } from './repository'
import StudioEditor, { StudioPreview } from './StudioEditor'
import { adminHref, adminPaths, adminSection } from '../admin/routes'
import './studio.css'

const sections = [
  ['overview', 'Overview'], ['curriculum', 'Curriculum'], ['lessons', 'Lessons'], ['quizzes', 'Quizzes'],
  ['questions', 'Question bank'], ['sets', 'Practice sets'], ['daily', 'Daily quizzes'], ['validation', 'Content validation'],
  ['import', 'Import and export'], ['history', 'Version history'], ['reports', 'Reports'], ['audit', 'Audit log'], ['settings', 'Settings'],
] as const
const sectionKinds: Record<string, ContentKind[]> = {
  curriculum: ['language','topic'], lessons: ['lesson'], quizzes: ['quiz'], questions: ['question'],
  sets: ['set'], daily: ['daily'], settings: ['settings'],
}
const pageSize = 15
const stableKey = (row: StudioRow) => `${row.kind}/${row.content_id}/${row.version}`
function decode(row: StudioRow) {
  const result = documentSchema.safeParse(row.payload)
  if (!result.success) return
  const doc = result.data
  if (doc.kind === 'question') doc.data.question.version = row.version
  return doc
}
/** Language and topic are shared by every language-aware document kind. */
function documentLanguage(doc: Document) {
  switch (doc.kind) {
    case 'language': return doc.id
    case 'question': return doc.data.question.language
    case 'topic': case 'lesson': case 'set': case 'quiz': return doc.data.language
    default: return undefined
  }
}
function documentTopic(doc: Document) {
  switch (doc.kind) {
    case 'question': return doc.data.question.topic
    case 'lesson': case 'set': case 'quiz': return doc.data.topic
    default: return undefined
  }
}

export default function Studio() {
  const section = adminSection(useParams().section)
  const user = useAccount(state => state.user)
  const ready = useAccount(state => state.ready)
  const [access, setAccess] = useState<{ owner: string; allowed: boolean; failed: boolean }>()
  useEffect(() => { if (cloudConfig.state === 'configured') void initializeCloud().catch(() => {}) }, [])
  useEffect(() => {
    if (!user || !ready) return
    const controller = new AbortController()
    void cloudClient().rpc('kidquill_is_admin').abortSignal(controller.signal).then(({ data,error }) => {
      if (!controller.signal.aborted) setAccess({ owner: user.id, allowed: data === true && !error, failed: Boolean(error) })
    }, () => { if (!controller.signal.aborted) setAccess({ owner: user.id, allowed: false, failed: true }) })
    return () => controller.abort()
  }, [user, ready])
  if (!ready || (user && access?.owner !== user.id)) return <main className="quiz-main"><p role="status">Checking Studio access…</p></main>
  if (!user) return <Navigate to={adminPaths.login} replace />
  if (!access?.allowed) return <main className="quiz-main"><section className="card reading-card">
    <Brand /><h1>Studio access unavailable</h1>
    <p>{access?.failed ? 'Administrator access could not be verified online.' : 'Sign in with an account provisioned by the project owner to use Kidquill Studio.'}</p>
    <Link className="button secondary" to={adminPaths.login}>Use an administrator account</Link>
  </section></main>
  return <Workspace key={user.id} owner={user.id} section={section} />
}

function Workspace({ owner, section }: { owner: string; section: string }) {
  const [library, setLibrary] = useState<Catalog>()
  const [remote, setRemote] = useState<Awaited<ReturnType<typeof loadStudio>>>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [dirty, setDirty] = useState(false)
  const [collapsed, setCollapsed] = useState(() => readStored('kidquill.studio-sidebar') === 'collapsed')
  const [compact, setCompact] = useState(() => readStored('kidquill.studio-compact') === '1')
  const [theme, cycleTheme] = useStudioTheme()
  useEffect(() => { writeStored('kidquill.studio-sidebar', collapsed ? 'collapsed' : 'expanded') }, [collapsed])
  useEffect(() => { writeStored('kidquill.studio-compact', compact ? '1' : '0') }, [compact])
  useEffect(() => {
    const controller = new AbortController()
    void Promise.all([bundledCatalog(), loadStudio(controller.signal)]).then(([baseline, result]) => {
      if (!controller.signal.aborted) { setLibrary(baseline); setRemote(result) }
    }).catch(() => { if (!controller.signal.aborted) setError('Studio tables are unavailable. Verify the approved migration and retry online.') })
    return () => controller.abort()
  }, [])
  const catalog = useMemo(() => {
    const map = new Map((library ?? []).map(item => [identity(item), item]))
    for (const row of [...(remote?.versions ?? [])].reverse()) {
      const doc = decode(row)
      if (doc && row.state !== 'archived') map.set(identity(doc), doc)
    }
    return [...map.values()]
  }, [library, remote])
  const published = useMemo(() => {
    const map = new Map((library ?? []).map(item => [identity(item), item]))
    for (const row of remote?.versions ?? []) {
      if (row.state !== 'published') continue
      const doc = decode(row)
      if (doc) map.set(identity(doc), doc)
    }
    return [...map.values()]
  }, [library, remote])
  useEffect(() => {
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  const problems = useMemo(() => (remote?.versions ?? []).filter(row => row.state !== 'archived' && row.state !== 'published')
    .flatMap(row => {
      const validation = validateDocument(row.payload, catalog)
      return validation.errors.map(text => ({ row: stableKey(row), text }))
    }), [remote, catalog])
  async function mutate(task: () => Promise<void>, success: string) {
    if (busy) return
    setError('')
    setNotice('')
    setBusy(true)
    try {
      await task()
      setRemote(await loadStudio())
      setNotice(success)
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Operation could not be completed.') }
    finally { setBusy(false) }
  }
  return <div className={`studio-shell${collapsed ? ' studio-collapsed' : ''}${compact ? ' is-compact' : ''}`} onClickCapture={event => {
    const target = event.target as Element
    if (dirty && target.closest('a')?.getAttribute('href')?.startsWith('#/') &&
      !window.confirm('Discard unsaved Studio edits?')) {
      event.preventDefault()
      event.stopPropagation()
    }
  }}>
    <meta name="robots" content="noindex, nofollow" />
    <aside className="studio-sidebar"><Link to={adminHref()} aria-label="Studio overview"><Brand /></Link><strong>Studio</strong>
      <button type="button" className="button quiet" aria-expanded={!collapsed}
        aria-controls="studio-navigation" onClick={() => setCollapsed(value => !value)}>{collapsed ? 'Show navigation' : 'Hide navigation'}</button>
      <nav id="studio-navigation" aria-label="Studio navigation" hidden={collapsed}>{sections.map(([key, label]) =>
        <NavLink end key={key} to={adminHref(key)}>{label}</NavLink>)}</nav>
      <Link className="text-link" to="/">Student workspace</Link>
    </aside>
    <main className="studio-main">
      <header className="between studio-header"><div><span className="eyebrow accent-text">KIDQUILL STUDIO</span>
        <h1>{sections.find(([key]) => key === section)?.[1] ?? 'Page unavailable'}</h1></div>
        <button className="button secondary" type="button" onClick={() => cycleTheme()}>Theme: {theme}</button>
        <button className="button secondary" type="button" aria-pressed={compact} onClick={() => setCompact(value => !value)}>Compact rows</button>
      </header>
      {notice && <p role="status">{notice}</p>}
      {error && <p className="error-text" role="alert">{error}</p>}
      {!remote || !library ? !error && <p role="status">Loading content catalog…</p> : <>
        {section === 'overview' && <>
          <dl className="studio-overview">
            {[
              ['Courses', catalog.filter(item => item.kind === 'language').length],
              ['Topics', catalog.filter(item => item.kind === 'topic').length],
              ['Questions', catalog.filter(item => item.kind === 'question').length],
              ['Lessons', catalog.filter(item => item.kind === 'lesson').length],
              ['Bundled practice sets', library.filter(item => item.kind === 'set').length],
              ['Published quizzes', remote.versions.filter(item => item.kind === 'quiz' && item.state === 'published').length],
              ['Working quizzes', remote.versions.filter(item => item.kind === 'quiz' && ['draft','validated','reviewed'].includes(item.state)).length],
              ['Archived quizzes', remote.versions.filter(item => item.kind === 'quiz' && item.state === 'archived').length],
              ['Validation issues', new Set(problems.map(item => item.row)).size],
              ['Open reports', remote.reports.filter(item => !item.resolved_at).length],
            ].map(([name, count]) => <div className="card reading-card" key={name}><dt>{name}</dt><dd>{count}</dd></div>)}
          </dl>
          <section className="card reading-card" aria-labelledby="quick-create">
            <h2 id="quick-create">Quick create</h2>
            <p>New content is always saved as a draft and cannot reach students until it passes review and publication.</p>
            <div className="studio-actions">
              <Link className="button primary" to={adminHref('quizzes?new=quiz')}>New quiz</Link>
              <Link className="button secondary" to={adminHref('questions?new=question')}>New question</Link>
              <Link className="button secondary" to={adminHref('daily?new=daily')}>Schedule daily quiz</Link>
              <Link className="button secondary" to={adminHref('import')}>Import content</Link>
            </div>
          </section>
          <section className="card reading-card" aria-labelledby="recent-publishing">
            <h2 id="recent-publishing">Recent publishing activity</h2>
            {remote.audit.length ? <ul className="reading-list">{remote.audit.slice(0, 8).map(entry =>
              <li key={entry.id}>{new Date(entry.at).toLocaleString()} · {entry.operation} · {entry.kind} <strong>{entry.content_id}</strong> v{entry.version}</li>
            )}</ul> : <p>No publication activity has been recorded yet.</p>}
          </section>
        </>}
        {sectionKinds[section] && <ContentList owner={owner} key={section} kinds={sectionKinds[section]} library={library}
          rows={remote.versions} catalog={catalog} published={published} busy={busy} mutate={mutate} dirty={dirty} onDirty={setDirty} />}
        {section === 'history' && <ContentList owner={owner} key="history" kinds={[]} library={[]} rows={remote.versions}
          catalog={catalog} published={published} busy={busy} mutate={mutate} dirty={dirty} onDirty={setDirty} />}
        {section === 'validation' && <section className="card reading-card"><h2>Structural checks</h2>
          <p>Schema, references and duplicate checks cannot verify educational correctness. C output questions require controlled C17 review evidence.</p>
          {problems.length ? <ul className="reading-list">{problems.map((issue,i) => <li key={i}>{issue.row}: {issue.text}</li>)}</ul> : <p>No structural failures in the current working versions.</p>}
        </section>}
        {section === 'import' && <ImportPanel owner={owner} catalog={catalog} bundled={library} rows={remote.versions} busy={busy} mutate={mutate} />}
        {section === 'reports' && <div className="roadmap">{remote.reports.length ? remote.reports.map(item =>
          <article className="card reading-card" key={item.id}>
            <h2>{item.question_id} · v{item.question_version}</h2><p>{item.category}{item.detail && `: ${item.detail}`}</p>
            {item.resolved_at ? <small>Resolved</small> : <button className="button secondary" disabled={busy}
              onClick={() => void mutate(() => resolveReport(owner, item.id), 'Report resolved.')}>Resolve report</button>}
          </article>) : <p>No question reports have been received.</p>}</div>}
        {section === 'audit' && <section className="card reading-card" aria-labelledby="audit-heading">
          <h2 id="audit-heading">Publication audit log</h2>
          <p>Every create, edit, import, publish, archive and restore is recorded with its actor and affected version. Records cannot be edited from Studio.</p>
          {remote.audit.length ? <div className="studio-table"><table>
            <thead><tr><th scope="col">When</th><th scope="col">Actor</th><th scope="col">Action</th><th scope="col">Content</th><th scope="col">Version</th></tr></thead>
            <tbody>{remote.audit.map(entry => <tr key={entry.id}>
              <td>{new Date(entry.at).toLocaleString()}</td>
              <td>{entry.actor_id ? `${entry.actor_id.slice(0, 8)}…` : 'system'}</td>
              <td>{entry.operation}</td><th scope="row">{entry.kind} · {entry.content_id}</th><td>{entry.version}</td>
            </tr>)}</tbody>
          </table></div> : <p>No audit records yet.</p>}
        </section>}
      </>}
    </main>
  </div>
}

type Mutate = (task: () => Promise<void>, success: string) => Promise<void>

function ContentList({ owner, kinds, library, rows, catalog, published, busy, mutate, dirty, onDirty }: {
  owner: string; kinds: ContentKind[]; library: Catalog; rows: StudioRow[]; catalog: Catalog; published: Catalog; busy: boolean
  mutate: Mutate; dirty: boolean; onDirty: (dirty: boolean) => void
}) {
  const history = kinds.length === 0
  const emptyLabel = !history && kinds.length === 1
    ? ({ question: 'questions', quiz: 'quizzes', daily: 'daily quizzes', set: 'practice sets', lesson: 'lessons',
        topic: 'topics', course: 'courses', language: 'languages', settings: 'settings' } as Record<ContentKind, string>)[kinds[0]]
    : 'content'
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState({ language: '', topic: '', difficulty: '', type: '', state: '' })
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState('')
  const [newKind, setNewKind] = useState<ContentKind>()
  const [duplicate, setDuplicate] = useState<Document>()
  const [note, setNote] = useState('')
  const [confirm, setConfirm] = useState<'publish' | 'archive' | 'restore'>()
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const [search] = useSearchParams()
  const heading = useRef<HTMLHeadingElement>(null)
  const firstFocus = useRef(true)
  const requested = useRef(false)
  useEffect(() => {
    if (requested.current) return
    requested.current = true
    const value = search.get('new')
    if (value && kinds.includes(value as ContentKind)) setNewKind(value as ContentKind)
  }, [search, kinds])
  useEffect(() => {
    // Do not steal focus on the initial route render; move it only when the editor target changes.
    if (firstFocus.current) { firstFocus.current = false; return }
    heading.current?.focus()
  }, [newKind, selected])
  const items = [
    ...rows.filter(row => history || kinds.includes(row.kind)).flatMap(row => {
      const doc = decode(row)
      return doc ? [{ doc, row, key: stableKey(row) }] : []
    }),
    ...library.filter(doc => kinds.includes(doc.kind)).map(doc => ({ doc, key: identity(doc), row: undefined })),
  ]
  const visible = items.filter(({ doc, row }) => {
    if (filter.state && (row?.state ?? 'published') !== filter.state) return false
    const q = doc.kind === 'question' ? doc.data.question : undefined
    const language = documentLanguage(doc)
    const topic = documentTopic(doc)
    return (filter.language === '' || language === filter.language) && (!filter.topic || topic === filter.topic) &&
      (!filter.difficulty || q?.difficulty === filter.difficulty) && (!filter.type || q?.type === filter.type) &&
      `${doc.id} ${doc.title} ${q?.question ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())
  })
  const active = items.find(item => item.key === selected)
  const chosenItems = items.filter(item => chosen.has(item.key))
  const row = active?.row
  const draftType = newKind ?? active?.doc.kind
  const canEdit = !row || ['draft','validated','reviewed'].includes(row.state)
  const pageIndex = Math.min(page, Math.max(0, Math.ceil(visible.length / pageSize) - 1))
  const languageOptions = catalog.filter(item => item.kind === 'language').map(item => ({ id: item.id, title: item.title }))
  const topicOptions = catalog.filter(item => item.kind === 'topic' && (!filter.language || item.data.language === filter.language)).map(item => ({ id: item.id, title: item.title }))
  const showsTopic = kinds.some(kind => ['topic', 'lesson', 'question', 'set', 'quiz'].includes(kind))
  const discard = () => !dirty || window.confirm('Discard unsaved Studio edits?')
  function operate(action: string) {
    if (!active || !row || !discard()) return
    void mutate(async () => {
      const validation = validateDocument(active.doc, ['publish','restore'].includes(action) ? published : catalog)
      if (['validate','review','publish','restore'].includes(action) && validation.errors.length) throw new Error(validation.errors.join(' '))
      if (action === 'review' && active.doc.kind === 'question' && active.doc.data.question.language === 'c' &&
        active.doc.data.question.type === 'output' && active.doc.data.verification?.method !== 'gcc-c17') {
        throw new Error('Record controlled GCC C17 evidence before reviewing this output question.')
      }
      if (action === 'archive' && row.state === 'published' && !library.some(item => identity(item) === identity(active.doc))) {
        const remaining = catalog.filter(doc => identity(doc) !== identity(active.doc))
        if (remaining.some(doc => validateDocument(doc, remaining).errors.some(error => error.includes(active.doc.id)))) {
          throw new Error('Remove dependent content before archiving this item.')
        }
      }
      await changeVersion(owner, action, active.doc, row, note)
      setConfirm(undefined)
    }, `${action[0].toUpperCase()}${action.slice(1)} recorded.`)
  }
  return <>
    <div className="studio-filters">
      <label>Search content<input value={query} onChange={event => { setQuery(event.target.value); setPage(0) }} /></label>
      <label>Publication state<select value={filter.state} onChange={event => { setFilter({ ...filter, state: event.target.value }); setPage(0) }}>
        {['','draft','validated','reviewed','published','archived'].map(value => <option key={value} value={value}>{value || 'All states'}</option>)}
      </select></label>
      {languageOptions.length > 1 && <label>Language<select value={filter.language} onChange={event => {
        setFilter(current => ({ ...current, language: event.target.value, topic: '' })); setPage(0)
      }}>
        <option value="">All languages</option>{languageOptions.map(option => <option key={option.id} value={option.id}>{option.title}</option>)}
      </select></label>}
      {showsTopic && <label>Topic<select value={filter.topic} onChange={event => { setFilter({ ...filter, topic: event.target.value }); setPage(0) }}>
        <option value="">All topics</option>{topicOptions.map(option => <option key={option.id} value={option.id}>{option.title}</option>)}
      </select></label>}
      {kinds.includes('question') && <>
        <label>Difficulty<select value={filter.difficulty} onChange={event => { setFilter({ ...filter, difficulty: event.target.value }); setPage(0) }}>
          <option value="">All</option>{['beginner', 'intermediate', 'advanced'].map(value => <option key={value}>{value}</option>)}
        </select></label>
        <label>Type<select value={filter.type} onChange={event => { setFilter({ ...filter, type: event.target.value }); setPage(0) }}>
          <option value="">All</option>{['single_choice', 'true_false', 'output', 'error', 'fill', 'multiple'].map(value => <option key={value}>{value}</option>)}
        </select></label>
      </>}
    </div>
    <div className="studio-actions">{kinds.map(kind => <button className="button secondary" key={kind} onClick={() => {
      if (!discard()) return
      setSelected(''); setDuplicate(undefined); setNewKind(kind); setNote('')
    }}>Add {kind === 'set' ? 'practice set' : kind}</button>)}</div>
    <div className="studio-table card"><table>
      <thead><tr><th scope="col">Select</th><th scope="col">Content</th><th scope="col">Version</th><th scope="col">State</th></tr></thead>
      <tbody>{visible.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize).map(item => <tr key={item.key}>
        <td><input type="checkbox" aria-label={`Select ${item.doc.title}, ${item.row ? `version ${item.row.version}` : 'bundled'}`} checked={chosen.has(item.key)}
          onChange={event => setChosen(previous => {
            const next = new Set(previous)
            if (event.target.checked) next.add(item.key); else next.delete(item.key)
            return next
          })} /></td>
        <th scope="row"><button type="button" className="text-link" onClick={() => {
          if (selected === item.key || !discard()) return
          setSelected(item.key); setNewKind(undefined); setDuplicate(undefined); setNote(item.row?.review_note ?? '')
        }}>{item.doc.title}</button><small>{item.doc.id}</small></th>
        <td>{item.row?.version ?? 1}</td><td>{item.row?.state ?? 'Bundled'}</td>
      </tr>)}</tbody>
    </table></div>
    {chosenItems.length > 0 && <div className="studio-actions">
      <span role="status">{chosenItems.length} selected</span>
      <button className="button secondary" disabled={busy} onClick={() => {
        const documents = chosenItems.map(item => item.doc)
        if (documents.every(doc => doc.kind === 'question')) {
          download(exportQuestionsCsv(documents), 'kidquill-selected.csv', 'text/csv')
        } else {
          download({ version: 1, documents }, 'kidquill-selected.json')
        }
      }}>Export selected</button>
      <button className="button quiet" onClick={() => setChosen(new Set())}>Clear selection</button>
    </div>}
    {!items.length
      ? <p>No {emptyLabel} yet.</p>
      : !visible.length && <p>No content matches your filters.</p>}
    <div className="studio-actions">
      <button className="button secondary" disabled={!pageIndex} onClick={() => setPage(pageIndex - 1)}>Previous page</button>
      <span role="status">{visible.length} results · Page {pageIndex + 1} of {Math.max(1, Math.ceil(visible.length / pageSize))}</span>
      <button className="button secondary" disabled={(pageIndex + 1) * pageSize >= visible.length} onClick={() => setPage(pageIndex + 1)}>Next page</button>
    </div>
    {draftType && <section className="card reading-card" aria-label="Content editor">
      <h2 ref={heading} tabIndex={-1}>{active ? active.doc.title : `New ${draftType}`}</h2>
      {row && <p>Version {row.version} · {row.state}{row.published_at && ` · Approved ${new Date(row.published_at).toLocaleDateString()}`}{row.review_note && ` · ${row.review_note}`}</p>}
      {canEdit ? <StudioEditor key={active?.key ? `${active.key}/${row?.sequence ?? 0}` : `new/${draftType}/${duplicate?.title ?? ''}`}
        kind={draftType} initial={active?.doc ?? duplicate} lockedId={Boolean(active)} catalog={catalog} published={published} busy={busy} onDirty={onDirty}
        save={doc => void mutate(async () => {
          const updated = await changeVersion(owner, row ? 'edit' : 'create', doc, row)
          setSelected(stableKey(updated)); setNewKind(undefined); setDuplicate(undefined)
        }, 'Draft saved.')} /> : active && <StudioPreview doc={active.doc} catalog={catalog} />}
      {active && ['question', 'quiz'].includes(active.doc.kind) && <button className="button secondary" onClick={() => {
        if (!discard()) return
        setDuplicate({ ...active.doc, id: '', title: `${active.doc.title} (copy)` })
        setSelected(''); setNewKind(active.doc.kind)
      }}>Duplicate as draft</button>}
      {active && row && <div className="studio-actions">
        {row.state === 'draft' && <button className="button secondary" disabled={busy} onClick={() => operate('validate')}>Mark structurally validated</button>}
        {row.state === 'validated' && <><label>Educational review notes<textarea rows={2} value={note} onChange={event => setNote(event.target.value)} /></label>
          <button className="button secondary" disabled={busy || note.trim().length < 12} onClick={() => operate('review')}>Record review</button></>}
        {row.state === 'reviewed' && <button className="button primary" disabled={busy} onClick={() => setConfirm('publish')}>Publish to learners</button>}
        {row.state !== 'archived' && <button className="button secondary" disabled={busy} onClick={() => setConfirm('archive')}>Archive version</button>}
        {row.state === 'archived' && row.published_at && <button className="button secondary" disabled={busy} onClick={() => setConfirm('restore')}>Restore approved version</button>}
        {['published','archived'].includes(row.state) && <button className="button secondary" disabled={busy} onClick={() => void mutate(async () => {
          const version = await changeVersion(owner, 'create', active.doc)
          setSelected(stableKey(version))
        }, 'Working version opened.')}>Create new working version</button>}
      </div>}
    </section>}
    {confirm && <Modal title={confirm === 'publish' ? 'Publish this version to learners?' : `${confirm === 'archive' ? 'Archive' : 'Restore'} this version?`}
      close={() => setConfirm(undefined)}>
      <p>{confirm === 'publish'
        ? 'This creates an immutable published version. Learners see it on their next catalogue refresh; drafts never reach them. Historical attempts stay on their original version.'
        : 'Historical versions and attempts are retained. Published student content changes on the next catalogue refresh.'}</p>
      <div className="studio-actions"><button className="button secondary" onClick={() => setConfirm(undefined)}>Cancel</button>
        <button className="button primary" disabled={busy} onClick={() => operate(confirm)}>Confirm {confirm}</button></div>
    </Modal>}
  </>
}

function download(content: unknown, name: string, type = 'application/json') {
  const body = typeof content === 'string' ? content : JSON.stringify(content, null, 2)
  const blob = new Blob([body], { type })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function ImportPanel({ owner, catalog, bundled, rows, busy, mutate }: {
  owner: string; catalog: Catalog; bundled: Catalog; rows: StudioRow[]; busy: boolean; mutate: Mutate
}) {
  const [mode, setMode] = useState<'json' | 'csv'>('json')
  const [text, setText] = useState('')
  const [preview, setPreview] = useState<{ error?: string; rows: ImportRow[] }>()
  const [result, setResult] = useState<string[]>([])
  const [fileError, setFileError] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const history = useLiveQuery(() => readImportHistory(), [])
  const summary = preview ? summarizeImport(preview.rows) : undefined
  const fileRead = useRef(0)
  function receive(file: File) {
    const id = ++fileRead.current
    setFileError(''); setText(''); setPreview(undefined); setConfirmed(false)
    if (file.size > 512_000) { setFileError('Import exceeds 512 KB.'); return }
    const format = file.name.toLowerCase().endsWith('.csv') ? 'csv' : 'json'
    setMode(format)
    void file.text().then(value => {
      if (fileRead.current === id) setText(value)
    }).catch(() => {
      if (fileRead.current === id) setFileError('Could not read the file.')
    })
  }
  function parse() {
    setResult([])
    setConfirmed(false)
    if (mode === 'csv') {
      const parsed = parseQuestionCsv(text, catalog)
      setPreview({ error: parsed.error, rows: parsed.rows })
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
  return <section className="card reading-card studio-editor">
    <h2>Content files</h2>
    <p>Upload JSON for any document kind, or CSV for questions. Confirmed rows are saved together in one transaction. Imports create drafts only.</p>
    <div className="studio-actions">
      <button className={`button ${mode === 'json' ? 'primary' : 'secondary'}`} type="button" onClick={() => { fileRead.current++; setMode('json'); setPreview(undefined); setText(''); setFileError('') }}>JSON</button>
      <button className={`button ${mode === 'csv' ? 'primary' : 'secondary'}`} type="button" onClick={() => { fileRead.current++; setMode('csv'); setPreview(undefined); setText(''); setFileError('') }}>CSV questions</button>
    </div>
    <div className="studio-actions">
      <button className="button secondary" type="button" onClick={() => mode === 'csv'
        ? download(questionCsvTemplate, 'kidquill-question-template.csv', 'text/csv')
        : download(questionJsonTemplate, 'kidquill-question-template.json')}>Download {mode.toUpperCase()} template</button>
      <button className="button secondary" disabled={!rows.some(row => row.state === 'draft')} onClick={() => download({
        version: 1, documents: rows.filter(row => row.state === 'draft').map(row => row.payload),
      }, 'kidquill-drafts.json')}>Export drafts</button>
      <button className="button secondary" disabled={!rows.some(row => row.state === 'published')} onClick={() => {
        const documents = rows.filter(row => row.state === 'published').map(row => row.payload)
        const invalid = documents.flatMap(document => {
          const validation = validateDocument(document, [...(documents as Document[]), ...bundled])
          return validation.errors.map(message => `${(document as { id?: string }).id ?? 'document'}: ${message}`)
        })
        setResult(invalid.length ? invalid : [`Exported ${documents.length} published versions.`])
        if (!invalid.length) download({ version: 1, delivery: 'dynamic', documents }, 'kidquill-publication.json')
      }}>Export published versions</button>
    </div>
    <div className="studio-drop" onDragOver={event => event.preventDefault()} onDrop={event => {
      event.preventDefault()
      if (event.dataTransfer.files.length !== 1) { setFileError('Drop one JSON or CSV file.'); return }
      receive(event.dataTransfer.files[0])
    }}>
      <p>Drop a JSON or CSV file here, or choose it below.</p>
      <label>Upload content file<input type="file" accept=".csv,text/csv,.json,application/json" onChange={event => {
        const file = event.target.files?.[0]
        if (file) receive(file)
        event.target.value = ''
      }} /></label>
    </div>
    <label>{mode === 'csv' ? 'Paste question CSV' : 'Paste content JSON'}<textarea rows={8} value={text} onChange={event => {
      fileRead.current++; setText(event.target.value); setPreview(undefined); setConfirmed(false); setFileError('')
    }} /></label>
    <div className="studio-actions">
      <button className="button secondary" disabled={!text.trim()} onClick={parse}>Preview import</button>
    </div>
    {(fileError || preview?.error) && <p role="alert">{fileError || preview?.error}</p>}
    {summary && <>
      <h3>Import preview</h3>
      <p role="status">{summary.total} rows · {summary.accepted} accepted ({summary.additions} new, {summary.versions} new versions) · {summary.rejected} rejected · {summary.unchanged} unchanged</p>
      <ul className="reading-list">{preview?.rows.map(row => <li key={`${row.line}/${row.id}`}>
        {row.id} — {row.errors.length ? 'rejected' : row.disposition}
        {[...row.errors, ...row.warnings].map((message, index) => <p key={index}>{message}</p>)}
      </li>)}</ul>
      <label><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} /> I reviewed these drafts and confirm the import.</label>
      <button className="button primary" disabled={busy || !confirmed || !summary.accepted} onClick={() => void mutate(async () => {
        const outcomes = await importDocuments(owner, summary.documents)
        const messages = outcomes.map(outcome => outcome.ok
          ? `${outcome.id}: draft v${outcome.version} saved.`
          : `${outcome.id}: ${outcome.error ?? 'rejected.'}`)
        setResult(messages)
        await recordImport({
          id: crypto.randomUUID(), at: Date.now(), source: mode === 'csv' ? 'CSV import' : 'JSON import',
          total: summary.total, accepted: outcomes.filter(outcome => outcome.ok).length,
          rejected: summary.rejected, unchanged: summary.unchanged,
        })
        setPreview(undefined); setText(''); setConfirmed(false)
      }, 'Import finished.')}>Import {summary.accepted} accepted drafts</button>
    </>}
    {result.length > 0 && <ul className="reading-list" role="status">{result.map((message, index) => <li key={index}>{message}</li>)}</ul>}
    {history?.length ? <section aria-labelledby="import-history">
      <h3 id="import-history">Import history</h3>
      <ul className="reading-list">{history.map(entry => <li key={entry.id}>
        {new Date(entry.at).toLocaleString()} · {entry.source} · {entry.accepted}/{entry.total} accepted · {entry.rejected} rejected
      </li>)}</ul>
    </section> : null}
  </section>
}

type StudioTheme = 'light' | 'dark' | 'system'
function readStored(key: string) {
  try { return window.localStorage.getItem(key) } catch { return null }
}
function writeStored(key: string, value: string) {
  try { window.localStorage.setItem(key, value) } catch { /* local preference only */ }
}
/** Studio keeps its own theme so an administrator's dark workspace does not change the student app. */
function useStudioTheme() {
  const [theme, setTheme] = useState<StudioTheme>(() => {
    const value = readStored('kidquill.studio-theme')
    return value === 'light' || value === 'dark' ? value : 'system'
  })
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const apply = () => { document.documentElement.dataset.theme = theme === 'system' ? (media.matches ? 'dark' : 'light') : theme }
    apply()
    media.addEventListener('change', apply)
    return () => {
      media.removeEventListener('change', apply)
      const preference = useSettings.getState().preferences.theme
      document.documentElement.dataset.theme = preference === 'system' ? (media.matches ? 'dark' : 'light') : preference
    }
  }, [theme])
  function cycle() {
    const next: StudioTheme = theme === 'system' ? 'light' : theme === 'light' ? 'dark' : 'system'
    setTheme(next)
    writeStored('kidquill.studio-theme', next)
  }
  return [theme, cycle] as const
}

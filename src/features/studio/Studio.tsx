import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, NavLink, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowDownUp, ArrowLeft, BookOpen, CalendarDays, ClipboardCheck, FileText, Flag, History,
  LayoutDashboard, Library, ListChecks, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Plus, ScrollText,
  Settings2, ShieldCheck, UserRound, Trophy, type LucideIcon,
} from 'lucide-react'
import { Brand, Modal } from '../../components/ui'
import { studioAccount } from '../../services/cloud/account'
import { studioClient } from '../../services/cloud/client'
import { cloudConfig } from '../../services/cloud/config'
import { readImportHistory, recordImport, workspaceDatabase } from '../../services/database'
import { useSettings } from '../../stores/settings'
import { hasCourse } from '../../data/curriculum'
import { bundledCatalog } from './engine/catalog'
import {
  decodeStudioRow, identity, validateDocument, type Catalog, type ContentKind, type Document, type StudioRow,
} from './engine/content'
import { friendlyIssue } from './engine/messages'
import { changeVersion, importDocuments, loadStudio, resolveReport } from './repository'
import StudioEditor, { StudioPreview } from './StudioEditor'
import QuestionEditor from './QuestionEditor'
import { AddQuestionsHub, PasteQuestions } from './AddQuestions'
import { ImportWizard, type ImportOutcome } from './ImportWizard'
import { QuestionBank, collectQuestionItems, type BulkPatch } from './QuestionBank'
import { download } from './download'
import { clearDraft } from './engine/drafts'
import { VersionComparison } from './VersionComparison'
import { adminHref, adminPaths, adminSection } from '../admin/routes'
import GamificationAdmin from '../admin/GamificationAdmin'
import './studio.css'

const { initializeCloud, signOut, useAccount } = studioAccount

interface NavEntry { key: string; label: string; Icon: LucideIcon }
const navGroups: { label: string; items: NavEntry[] }[] = [
  { label: 'Workspace', items: [{ key: 'overview', label: 'Overview', Icon: LayoutDashboard }] },
  { label: 'Practice content', items: [
    { key: 'questions', label: 'Question bank', Icon: Library },
    { key: 'curriculum', label: 'Curriculum', Icon: BookOpen },
    { key: 'sets', label: 'Practice sets', Icon: ListChecks },
  ] },
  { label: 'Quiz management', items: [
    { key: 'quizzes', label: 'Quizzes', Icon: ClipboardCheck },
    { key: 'daily', label: 'Daily quizzes', Icon: CalendarDays },
  ] },
  { label: 'Content operations', items: [
    { key: 'validation', label: 'Content validation', Icon: ShieldCheck },
    { key: 'import', label: 'Import and export', Icon: ArrowDownUp },
    { key: 'history', label: 'Version history', Icon: History },
  ] },
  { label: 'Archive', items: [{ key: 'lessons', label: 'Archived Content', Icon: FileText }] },
  { label: 'Administration', items: [
    { key: 'gamification', label: 'Gamification', Icon: Trophy },
    { key: 'reports', label: 'Reports', Icon: Flag },
    { key: 'audit', label: 'Audit log', Icon: ScrollText },
    { key: 'settings', label: 'Settings', Icon: Settings2 },
  ] },
]
const sectionTitles = Object.fromEntries(navGroups.flatMap(group => group.items.map(item => [item.key, item.label])))
const sectionKinds: Record<string, ContentKind[]> = {
  curriculum: ['language', 'topic'], lessons: ['lesson'], quizzes: ['quiz'], questions: ['question'],
  sets: ['set'], daily: ['daily'], settings: ['settings'],
}
const pageSize = 15
const stableKey = (row: StudioRow) => `${row.kind}/${row.content_id}/${row.version}`
const canEditVersion = (row?: StudioRow) => !row || ['draft', 'validated', 'reviewed'].includes(row.state)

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
function studioSectionFor(kind: ContentKind) {
  if (kind === 'question') return 'questions'
  if (kind === 'lesson') return 'lessons'
  if (kind === 'quiz') return 'quizzes'
  if (kind === 'set') return 'sets'
  if (kind === 'daily') return 'daily'
  if (kind === 'language' || kind === 'topic') return 'curriculum'
  return 'history'
}

export default function Studio() {
  const params = useParams()
  const section = adminSection(params.section)
  const action = params.action
  const itemId = params.id
  const user = useAccount(state => state.user)
  const ready = useAccount(state => state.ready)
  const [access, setAccess] = useState<{ owner: string; allowed: boolean; failed: boolean }>()
  useEffect(() => { if (cloudConfig.state === 'configured') void initializeCloud().catch(() => {}) }, [])
  useEffect(() => {
    if (!user || !ready) return
    const controller = new AbortController()
    void studioClient().then(client => client.rpc('kidquill_is_admin').abortSignal(controller.signal)).then(({ data, error }) => {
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
  return <Workspace key={user.id} owner={user.id} scope={user.scope} email={user.email ?? ''} section={section} action={action} itemId={itemId} />
}

type Remote = Awaited<ReturnType<typeof loadStudio>>
interface ValidationProblem {
  row: StudioRow
  document?: Document
  message: string
  severity: 'error' | 'warning'
  friendly: ReturnType<typeof friendlyIssue>
}

function Workspace({ owner, scope, email, section, action, itemId }: {
  owner: string; scope: string; email: string; section: string; action?: string; itemId?: string
}) {
  const navigate = useNavigate()
  const location = useLocation()
  const [library, setLibrary] = useState<Catalog>()
  const [remote, setRemote] = useState<Remote>()
  const [busy, setBusy] = useState(false)
  const mutation = useRef(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [dirty, setDirty] = useState(false)
  const [collapsed, setCollapsed] = useState(() => readStored('kidquill.studio-sidebar') === 'collapsed')
  const [navOpen, setNavOpen] = useState(false)
  const [mobile, setMobile] = useState(() => matchMedia('(max-width: 900px)').matches)
  const drawerClose = useRef<HTMLButtonElement>(null)
  const drawerTrigger = useRef<HTMLButtonElement>(null)
  const studioMain = useRef<HTMLElement>(null)
  const restoreDrawerFocus = useRef<number>(0)
  const [compact, setCompact] = useState(() => readStored('kidquill.studio-compact') === '1')
  const [theme, cycleTheme] = useStudioTheme()
  const [questionNote, setQuestionNote] = useState('')
  const [questionConfirm, setQuestionConfirm] = useState<'publish' | 'archive' | 'restore'>()
  const importHistory = useLiveQuery(() => readImportHistory(workspaceDatabase(scope)).catch(() => []), [scope])
  useEffect(() => { writeStored('kidquill.studio-sidebar', collapsed ? 'collapsed' : 'expanded') }, [collapsed])
  useEffect(() => { writeStored('kidquill.studio-compact', compact ? '1' : '0') }, [compact])
  useEffect(() => { setNavOpen(false) }, [section, action, itemId])
  useEffect(() => {
    const media = matchMedia('(max-width: 900px)')
    const resize = () => {
      setMobile(media.matches)
      if (!media.matches) setNavOpen(false)
    }
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])
  useLayoutEffect(() => {
    if (!navOpen || !mobile) return
    cancelAnimationFrame(restoreDrawerFocus.current)
    const main = studioMain.current
    const trigger = drawerTrigger.current
    const frame = requestAnimationFrame(() => {
      drawerClose.current?.focus({ preventScroll: true })
      if (main) main.inert = true
    })
    return () => {
      cancelAnimationFrame(frame)
      if (main) main.inert = false
      restoreDrawerFocus.current = requestAnimationFrame(() => trigger?.focus({ preventScroll: true }))
    }
  }, [navOpen, mobile])
  useEffect(() => {
    const controller = new AbortController()
    const local = bundledCatalog().catch(() => { throw new Error('Bundled course content could not load. Reload Studio to retry.') })
    const online = loadStudio(controller.signal).catch(() => { throw new Error('Studio could not load online records. Check your connection and admin session, then reload.') })
    void Promise.all([local, online]).then(([baseline, result]) => {
      if (!controller.signal.aborted) { setLibrary(baseline); setRemote(result) }
    }).catch((cause: unknown) => { if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Could not open Studio. Reload to retry.') })
    return () => controller.abort()
  }, [])
  const catalog = useMemo(() => {
    const map = new Map<string, Document>((library ?? []).map(item => [identity(item), item]))
    for (const row of [...(remote?.versions ?? [])].reverse()) {
      const doc = decodeStudioRow(row)
      if (doc && row.state !== 'archived') map.set(identity(doc), doc)
    }
    return [...map.values()]
  }, [library, remote])
  const published = useMemo(() => {
    const map = new Map<string, Document>((library ?? []).map(item => [identity(item), item]))
    for (const row of remote?.versions ?? []) {
      if (row.state !== 'published') continue
      const doc = decodeStudioRow(row)
      if (doc) map.set(identity(doc), doc)
    }
    return [...map.values()]
  }, [library, remote])
  useEffect(() => {
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = '' }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  const validationProblems = useMemo<ValidationProblem[]>(() => (remote?.versions ?? [])
    .filter(row => row.state !== 'archived' && row.state !== 'published')
    .flatMap(row => {
      const result = validateDocument(row.payload, catalog)
      const document = decodeStudioRow(row)
      return [
        ...result.errors.map(message => ({ row, document, message, severity: 'error' as const, friendly: friendlyIssue(message) })),
        ...result.warnings.map(message => ({ row, document, message, severity: 'warning' as const, friendly: friendlyIssue(message, 'warning') })),
      ]
    }), [remote, catalog])
  const questionItems = useMemo(() => collectQuestionItems(remote?.versions ?? [], library ?? []), [remote, library])

  async function mutate(task: () => Promise<void | (() => void)>, success: string) {
    if (mutation.current) return
    mutation.current = true
    setError(''); setNotice(''); setBusy(true)
    try {
      const afterRefresh = await task()
      setRemote(await loadStudio())
      afterRefresh?.()
      setNotice(success)
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Operation could not be completed.') }
    finally { mutation.current = false; setBusy(false) }
  }
  async function saveQuestion(doc: Document, row?: StudioRow) {
    const updated = await changeVersion(owner, row ? 'edit' : 'create', doc, row)
    setRemote(await loadStudio())
    setNotice('Draft saved.')
    return updated
  }
  async function importDrafts(documents: Document[], meta: { source: string; total: number; rejected: number; unchanged: number }): Promise<ImportOutcome[]> {
    const outcomes = await importDocuments(owner, documents, meta.source, meta.source === 'Excel import')
    await recordImport({
      id: crypto.randomUUID(), at: Date.now(), source: meta.source, total: meta.total,
      accepted: outcomes.filter(outcome => outcome.ok).length, rejected: meta.rejected, unchanged: meta.unchanged,
    }, workspaceDatabase(scope)).catch(() => { /* The server has already committed the import. */ })
    setRemote(await loadStudio())
    setNotice('Import finished.')
    return outcomes
  }
  async function archiveMany(items: { doc: Document; row?: StudioRow }[]) {
    const saved = items.filter(item => item.row && item.row.state !== 'archived')
    if (!saved.length) throw new Error('Bundled questions have no saved version to archive.')
    const failures: string[] = []
    let archived = 0
    for (const item of saved) {
      try { await changeVersion(owner, 'archive', item.doc, item.row); archived++ }
      catch (cause) { failures.push(`${item.doc.id}: ${cause instanceof Error ? cause.message : 'failed'}`) }
    }
    setRemote(await loadStudio())
    setNotice(`${archived} version${archived === 1 ? '' : 's'} archived.`)
    if (failures.length) throw new Error(`${archived} archived, ${failures.length} failed. ${failures.slice(0, 3).join('; ')}`)
  }
  async function patchMany(items: { doc: Document; row?: StudioRow }[], patch: BulkPatch) {
    const editable = items.filter(item => item.doc.kind === 'question' && canEditVersion(item.row))
    const skipped = items.length - editable.length
    const failures: string[] = []
    let updated = 0
    for (const item of editable) {
      if (item.doc.kind !== 'question') continue
      const topicId = patch.topic ?? item.doc.data.question.topic
      const topic = catalog.find(entry => entry.kind === 'topic' && entry.id === topicId)
      const question = {
        ...item.doc.data.question,
        topic: topicId,
        ...(patch.difficulty ? { difficulty: patch.difficulty as typeof item.doc.data.question.difficulty } : {}),
        ...(patch.topic ? { tags: [] } : {}),
      }
      const next: Document = {
        ...item.doc,
        data: {
          ...item.doc.data, question,
          ...(patch.topic ? { objective: topic?.kind === 'topic' ? topic.data.objectives[0]?.id ?? '' : '', lessonId: undefined } : {}),
        },
      }
      const validation = validateDocument(next, catalog)
      if (validation.errors.length) { failures.push(`${item.doc.id}: ${validation.errors[0]}`); continue }
      try { await changeVersion(owner, item.row ? 'edit' : 'create', validation.document!, item.row); updated++ }
      catch (cause) { failures.push(`${item.doc.id}: ${cause instanceof Error ? cause.message : 'failed'}`) }
    }
    setRemote(await loadStudio())
    setNotice(`${updated} question${updated === 1 ? '' : 's'} updated${skipped ? `, ${skipped} skipped because they are published or archived` : ''}.`)
    if (failures.length) throw new Error(`${updated} updated, ${failures.length} could not be changed. ${failures.slice(0, 3).join('; ')}`)
  }
  const editingItem = itemId ? questionItems.find(item => item.doc.id === itemId) : undefined
  const editingQuestion = editingItem?.doc.kind === 'question' ? editingItem.doc : undefined
  function cancelEditor() {
    if (dirty && !window.confirm('Discard unsaved changes?')) return
    setDirty(false)
    navigate(adminHref('questions'))
  }
  async function operateQuestion(action: 'validate' | 'review' | 'publish' | 'archive' | 'restore') {
    const item = editingItem
    const document = editingQuestion
    if (!item?.row || !document) return
    await mutate(async () => {
      const validation = validateDocument(document, ['publish', 'restore'].includes(action) ? published : catalog)
      if (['validate', 'review', 'publish', 'restore'].includes(action) && validation.errors.length) throw new Error(validation.errors.join(' '))
      if (action === 'review' && document.data.question.language === 'c' && document.data.question.type === 'output' &&
        document.data.verification?.method !== 'gcc-c17') {
        throw new Error('Record controlled GCC C17 evidence before reviewing this output question.')
      }
      await changeVersion(owner, action, document, item.row, questionNote)
      setQuestionConfirm(undefined)
      setQuestionNote('')
    }, `${action[0].toUpperCase()}${action.slice(1)} recorded.`)
  }
  const duplicateState = (location.state as { duplicate?: Document } | null)?.duplicate
  const duplicateQuestion = duplicateState?.kind === 'question' ? duplicateState : undefined
  const title = section === 'questions' && action ? (action === 'new' ? 'Add questions' : 'Edit question')
    : section === 'quizzes' && action ? 'Quiz builder' : sectionTitles[section] ?? 'Page unavailable'
  return <div className={`studio-shell${collapsed ? ' is-collapsed' : ''}${navOpen ? ' nav-open' : ''}`} onClickCapture={event => {
    const target = event.target as Element
    const link = target.closest('a')
    if (dirty && link && new URL(link.href).origin === window.location.origin &&
      !window.confirm('Discard unsaved Studio edits?')) {
      event.preventDefault()
      event.stopPropagation()
    }
  }}>
    <meta name="robots" content="noindex, nofollow" />
    {navOpen && <div className="studio-scrim" aria-hidden="true" onClick={() => setNavOpen(false)} />}
    <aside id="studio-sidebar" className="studio-sidebar" inert={mobile && !navOpen} role={navOpen ? 'dialog' : undefined}
      aria-modal={navOpen || undefined} aria-label="Studio sidebar" onKeyDown={event => {
        if (!navOpen) return
        if (event.key === 'Escape') { event.preventDefault(); setNavOpen(false); return }
        if (event.key !== 'Tab') return
        const stops = [...event.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')]
          .filter(element => element.getClientRects().length > 0)
        if (stops.length === 0) return
        const index = stops.indexOf(event.target as HTMLElement)
        event.preventDefault()
        if (index === -1) { stops[0].focus(); return }
        const next = event.shiftKey ? (index - 1 + stops.length) % stops.length : (index + 1) % stops.length
        stops[next].focus()
      }}>
      <div className="studio-sidebar-top">
        <Link to={adminHref()} aria-label="Studio overview" className="studio-sidebar-brand">
          {collapsed ? <img className="brand-logo" src="/icon.svg" alt="" width={30} height={30} /> : <Brand />}
        </Link>
        <button type="button" className="icon-button studio-collapse" aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          aria-expanded={!collapsed} aria-controls="studio-navigation" onClick={() => setCollapsed(value => !value)}>
          {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
        </button>
        <button ref={drawerClose} type="button" className="icon-button studio-drawer-close" aria-label="Close navigation" onClick={() => setNavOpen(false)}>×</button>
      </div>
      <nav id="studio-navigation" aria-label="Studio navigation">
        {navGroups.map(group => <div className="studio-nav-group" key={group.label}>
          <p className="studio-nav-label">{group.label}</p>
          <ul>{group.items.map(({ key, label, Icon }) => <li key={key}>
            <NavLink end={key === 'overview'} to={key === 'overview' ? adminHref() : adminHref(key)} title={collapsed ? label : undefined} aria-label={label}>
              <Icon size={17} aria-hidden="true" /><span>{label}</span>
            </NavLink>
          </li>)}</ul>
        </div>)}
      </nav>
      <a className="studio-student-link" href="/"><ArrowLeft size={16} aria-hidden="true" /> Student workspace</a>
    </aside>
    <main ref={studioMain} className="studio-main" id="studio-main">
      <header className="studio-header">
        <div className="studio-header-title">
          <button ref={drawerTrigger} type="button" className="icon-button studio-menu-button" aria-label="Open Studio navigation" aria-expanded={navOpen}
            aria-controls="studio-sidebar" onClick={() => setNavOpen(value => !value)}><Menu size={18} /></button>
          <div>
            <nav className="studio-breadcrumbs" aria-label="Breadcrumb"><ol>
              <li><Link to={adminHref()}>Studio</Link></li>
              {section !== 'overview' && <li><Link to={adminHref(section)}>{sectionTitles[section] ?? section}</Link></li>}
              {action && <li aria-current="page">{action === 'new' ? 'New' : 'Edit'}</li>}
            </ol></nav>
            <h1>{title}</h1>
          </div>
        </div>
        <div className="studio-header-actions">
          <details className="studio-create-menu">
            <summary className="button primary"><Plus size={16} aria-hidden="true" /> Create</summary>
            <div className="studio-menu-popover">
              <Link to={adminHref('questions/new')}>Add questions</Link>
              <Link to={adminHref('quizzes/new')}>Create quiz</Link>
              <Link to={adminHref('daily?new=daily')}>Schedule daily quiz</Link>
              <Link to={adminHref('import')}>Import content</Link>
            </div>
          </details>
          <button className="button secondary" type="button" onClick={() => cycleTheme()}>Theme: {theme}</button>
          <details className="studio-account-menu">
            <summary aria-label="Administrator account menu"><span className="avatar" aria-hidden="true">{(email || 'A').slice(0, 2).toUpperCase()}</span>
              <span className="studio-account-email">{email || 'Administrator'}</span></summary>
            <div className="studio-menu-popover">
              <p className="studio-account-head"><UserRound size={16} aria-hidden="true" /><span>{email}</span></p>
              <a href="/#/account">Student account</a>
              <a href="/#/settings">Student preferences</a>
              <button type="button" onClick={() => void signOut()}><LogOut size={15} aria-hidden="true" /> Sign out</button>
            </div>
          </details>
        </div>
      </header>
      {notice && <p role="status" className="studio-notice">{notice}</p>}
      {error && <p className="error-text" role="alert">{error}</p>}
      {!remote || !library ? !error && <p role="status">Loading content catalog…</p> : <>
        {section === 'overview' && <Overview catalog={catalog} library={library} remote={remote} problems={validationProblems} />}
        {section === 'curriculum' && <CurriculumTree library={library} />}
        {section === 'daily' && <p className="muted">Choose a published quiz, save the schedule, then validate and review it. Publishing makes the assignment available only on its scheduled date in the selected timezone.</p>}

        {section === 'questions' && !action && <QuestionBank
          rows={remote.versions} library={library} catalog={catalog} busy={busy} compact={compact} onCompact={setCompact}
          onEdit={item => navigate(adminHref(`questions/edit/${encodeURIComponent(item.doc.id)}`))}
          onDuplicate={doc => navigate(adminHref('questions/new/manual'), { state: { duplicate: doc } })}
          onArchive={async item => { await archiveMany([item]) }}
          onBulkArchive={async items => { await archiveMany(items) }}
          onBulkPatch={async (items, patch) => { await patchMany(items, patch) }} />}

        {section === 'questions' && action === 'new' && !itemId && <AddQuestionsHub />}
        {section === 'questions' && action === 'new' && itemId === 'manual' && <QuestionEditor
          key={duplicateQuestion ? 'duplicate' : 'new'} owner={scope} initial={duplicateQuestion} copying={Boolean(duplicateQuestion)} catalog={catalog} busy={busy}
          onDirty={setDirty}
          onSave={async (doc, options) => {
            await saveQuestion(doc)
            if (!options.addAnother) navigate(adminHref(`questions/edit/${encodeURIComponent(doc.id)}`), { replace: true })
          }}
          onCancel={cancelEditor} />}
        {section === 'questions' && action === 'new' && itemId === 'paste' && <PasteQuestions catalog={catalog} busy={busy}
          onImport={documents => importDrafts(documents, { source: 'Pasted questions', total: documents.length, rejected: 0, unchanged: 0 })} />}
        {section === 'questions' && action === 'new' && itemId === 'import' && <ImportWizard catalog={catalog} bundled={library} rows={remote.versions}
          busy={busy} history={importHistory} onImport={(documents, meta) => importDrafts(documents, meta)} />}
        {section === 'questions' && action === 'edit' && itemId && !editingQuestion && <section className="studio-empty card">
          <h2>Question not found</h2><p>It may have been archived or renamed. Open the question bank to find the current version.</p>
          <Link className="button secondary" to={adminHref('questions')}>Back to question bank</Link>
        </section>}
        {section === 'questions' && action === 'edit' && editingQuestion && editingItem && (canEditVersion(editingItem.row)
          ? <>
            <QuestionEditor key={`${editingQuestion.id}/${editingItem.row?.sequence ?? 0}`} owner={scope} initial={editingQuestion}
              revision={`${editingQuestion.id}/${editingItem.row?.version ?? 0}/${editingItem.row?.sequence ?? 0}`}
              catalog={catalog} busy={busy} onDirty={setDirty}
              onSave={async doc => { await saveQuestion(doc, editingItem.row) }} onCancel={cancelEditor} />
            {editingItem.row && <section className="studio-editor card reading-card" aria-labelledby="question-lifecycle">
              <div className="question-editor-head"><div><span className="eyebrow accent-text">Publication</span>
                <h2 id="question-lifecycle">Review and publish</h2>
                <p>Version {editingItem.row.version} · {editingItem.row.state}. Publication always follows validation and review.</p></div></div>
              <div className="studio-actions">
                {editingItem.row.state === 'draft' && <button className="button secondary" disabled={busy} onClick={() => void operateQuestion('validate')}>Mark structurally validated</button>}
                {editingItem.row.state === 'validated' && <>
                  <label className="studio-wide-field">Educational review notes
                    <textarea rows={2} value={questionNote} onChange={event => setQuestionNote(event.target.value)} /></label>
                  <button className="button secondary" disabled={busy || questionNote.trim().length < 12} onClick={() => void operateQuestion('review')}>Record review</button>
                </>}
                {editingItem.row.state === 'reviewed' && <button className="button primary" disabled={busy} onClick={() => setQuestionConfirm('publish')}>Publish to learners</button>}
                {editingItem.row.state !== 'archived' && <button className="button secondary" disabled={busy} onClick={() => setQuestionConfirm('archive')}>Archive version</button>}
                {editingItem.row.state === 'archived' && editingItem.row.published_at && <button className="button secondary" disabled={busy} onClick={() => setQuestionConfirm('restore')}>Restore approved version</button>}
              </div>
            </section>}
            {questionConfirm && <Modal title={questionConfirm === 'publish' ? 'Publish this version to learners?' : `${questionConfirm === 'archive' ? 'Archive' : 'Restore'} this version?`}
              close={() => setQuestionConfirm(undefined)}>
              <p>{questionConfirm === 'publish'
                ? 'This creates an immutable published version. Learners see it on their next catalogue refresh; drafts never reach them.'
                : 'Historical versions and attempts are retained. Published student content changes on the next catalogue refresh.'}</p>
              <div className="studio-actions"><button className="button secondary" onClick={() => setQuestionConfirm(undefined)}>Cancel</button>
                <button className="button primary" disabled={busy} onClick={() => void operateQuestion(questionConfirm)}>Confirm {questionConfirm}</button></div>
            </Modal>}
          </>
          : <section className="studio-editor" aria-labelledby="locked-question-title">
            <header className="question-editor-head"><div><span className="eyebrow accent-text">Read only</span>
              <h2 id="locked-question-title">{editingQuestion.title}</h2>
              <p>Version {editingItem.row?.version} is {editingItem.row?.state}. Published and archived versions are immutable.</p></div></header>
            <StudioPreview doc={editingQuestion} catalog={catalog} />
            <div className="studio-action-bar">
              <button type="button" className="button secondary" onClick={cancelEditor}>Back to question bank</button>
              <button type="button" className="button primary" disabled={busy} onClick={() => void saveQuestion(editingQuestion)
                .then(() => navigate(adminHref(`questions/edit/${encodeURIComponent(editingQuestion.id)}`), { replace: true }))}>
                Create new working version</button>
            </div>
          </section>)}

        {sectionKinds[section] && section !== 'questions' && <ContentList owner={owner} scope={scope} key={section} kinds={sectionKinds[section]} library={library}
          rows={remote.versions} catalog={catalog} published={published} busy={busy} mutate={mutate} dirty={dirty} onDirty={setDirty}
          compact={compact} onCompact={setCompact} />}
        {section === 'history' && <ContentList owner={owner} scope={scope} key="history" kinds={[]} library={[]} rows={remote.versions}
          catalog={catalog} published={published} busy={busy} mutate={mutate} dirty={dirty} onDirty={setDirty} compact={compact} onCompact={setCompact} />}
        {section === 'validation' && <ValidationPage problems={validationProblems} />}
        {section === 'import' && <ImportWizard catalog={catalog} bundled={library} rows={remote.versions} busy={busy}
          history={importHistory} onImport={(documents, meta) => importDrafts(documents, meta)} />}
        {section === 'reports' && <ReportsPage owner={owner} reports={remote.reports} busy={busy} mutate={mutate} />}
        {section === 'gamification' && <GamificationAdmin />}
        {section === 'audit' && <AuditPage audit={remote.audit} />}
      </>}
    </main>
  </div>
}

type Mutate = (task: () => Promise<void | (() => void)>, success: string) => Promise<void>

function Overview({ catalog, library, remote, problems }: { catalog: Catalog; library: Catalog; remote: Remote; problems: ValidationProblem[] }) {
  const latest = useMemo(() => {
    const map = new Map<string, StudioRow>()
    for (const row of [...remote.versions].reverse()) map.set(`${row.kind}/${row.content_id}`, row)
    return [...map.values()]
  }, [remote.versions])
  const states = ['draft', 'validated', 'reviewed', 'published', 'archived'] as const
  const stats = [
    { label: 'Student courses', value: library.filter(item => item.kind === 'language' && hasCourse(item.id)).length, to: 'curriculum' },
    { label: 'Question bank items', value: catalog.filter(item => item.kind === 'question').length, to: 'questions' },
    { label: 'Archived Content', value: catalog.filter(item => item.kind === 'lesson').length, to: 'lessons' },
    { label: 'Practice sets', value: catalog.filter(item => item.kind === 'set').length, to: 'sets' },
  ]
  const secondary = [
    { label: 'Working courses', value: latest.filter(item => item.kind === 'language' && canEditVersion(item)).length, to: 'curriculum' },
    { label: 'Topics', value: catalog.filter(item => item.kind === 'topic').length, to: 'curriculum' },
    { label: 'Bundled practice sets', value: library.filter(item => item.kind === 'set').length, to: 'sets' },
    { label: 'Published quizzes', value: remote.versions.filter(item => item.kind === 'quiz' && item.state === 'published').length, to: 'quizzes' },
    { label: 'Working quizzes', value: remote.versions.filter(item => item.kind === 'quiz' && ['draft', 'validated', 'reviewed'].includes(item.state)).length, to: 'quizzes' },
    { label: 'Archived quizzes', value: remote.versions.filter(item => item.kind === 'quiz' && item.state === 'archived').length, to: 'quizzes' },
    { label: 'Validation issues', value: new Set(problems.filter(problem => problem.severity === 'error').map(problem => `${problem.row.kind}/${problem.row.content_id}`)).size, to: 'validation' },
    { label: 'Open reports', value: remote.reports.filter(item => !item.resolved_at).length, to: 'reports' },
  ]
  return <>
    <section aria-labelledby="content-overview"><div className="section-title"><h2 id="content-overview">Content totals</h2>
      <span className="muted">Real values from the current catalog</span></div>
      <dl className="studio-overview">{stats.map(stat => <div className="card reading-card" key={stat.label}>
        <dt><Link to={adminHref(stat.to)} aria-label={`Open ${stat.label} in Studio`}>{stat.label}</Link></dt><dd>{stat.value}</dd>
      </div>)}</dl>
    </section>
    <div className="studio-dashboard-grid">
      <section className="card reading-card" aria-labelledby="publishing-pipeline">
        <h2 id="publishing-pipeline">Publishing pipeline</h2>
        <p className="muted">The latest version of each content item, by publication state.</p>
        <ul className="studio-pipeline">{states.map(state => <li key={state}>
          <Link to={adminHref(`history?state=${state}`)}><span className={`status-dot ${state === 'published' ? 'complete' : state === 'reviewed' ? 'review' : state === 'draft' ? 'active' : ''}`} aria-hidden="true" />
            <span>{state}</span><strong>{latest.filter(row => row.state === state).length}</strong></Link>
        </li>)}</ul>
      </section>
      <section className="card reading-card" aria-labelledby="quick-actions">
        <h2 id="quick-actions">Quick actions</h2>
        <p>New content is always a draft until it passes review and publication.</p>
        <div className="studio-quick-actions">
          <Link className="button primary" to={adminHref('questions/new')}>Add questions</Link>
          <Link className="button secondary" to={adminHref('curriculum?new=language')}>Create course</Link>
          <Link className="button secondary" to={adminHref('quizzes/new')}>Create quiz</Link>
          <Link className="button secondary" to={adminHref('daily?new=daily')}>Schedule daily quiz</Link>
          <Link className="button secondary" to={adminHref('import')}>Import content</Link>
        </div>
      </section>
    </div>
    <section className="card reading-card" aria-labelledby="secondary-metrics">
      <h2 id="secondary-metrics">Curriculum and operations</h2>
      <dl className="studio-secondary-metrics">{secondary.map(metric => <div key={metric.label}>
        <dt><Link to={adminHref(metric.to)} aria-label={`Open ${metric.label} in Studio`}>{metric.label}</Link></dt><dd>{metric.value}</dd>
      </div>)}</dl>
    </section>
    <section className="card reading-card" aria-labelledby="recent-publishing">
      <h2 id="recent-publishing">Recent publishing activity</h2>
      {remote.audit.length ? <ul className="studio-activity">{remote.audit.slice(0, 8).map(entry => <li key={entry.id}>
        <span className="status-dot complete" aria-hidden="true" />
        <div><strong>{entry.operation}</strong> <span className="muted">{entry.kind} · {entry.content_id} · v{entry.version}</span>
          <small>{new Date(entry.at).toLocaleString()}{entry.actor_id ? ` · ${entry.actor_id.slice(0, 8)}…` : ' · system'}</small></div>
      </li>)}</ul> : <div className="studio-empty-inline"><p>No publishing activity has been recorded yet.</p>
        <Link className="text-link" to={adminHref('history')}>Open version history</Link></div>}
    </section>
  </>
}

function CurriculumTree({ library }: { library: Catalog }) {
  const courses = library.filter(item => item.kind === 'language')
  const count = (predicate: (item: Catalog[number]) => boolean) => library.filter(predicate).length
  return <section className="card reading-card curriculum-tree" aria-labelledby="curriculum-tree-title">
    <h2 id="curriculum-tree-title">Course and topic hierarchy</h2>
    <p>These are the courses bundled in student practice. Use Course and topic management to create a course or review a working version.</p>
    <div className="curriculum-courses">{courses.map(course => {
      const topics = library.filter((item): item is Extract<Catalog[number], { kind: 'topic' }> => item.kind === 'topic' && item.data.language === course.id)
      const courseLessons = count(item => item.kind === 'lesson' && item.data.language === course.id)
      const courseQuestions = count(item => item.kind === 'question' && item.data.question.language === course.id)
      const courseSets = count(item => item.kind === 'set' && item.data.language === course.id)
      return <details className="curriculum-course" key={course.id} open={course.id === 'c'}>
        <summary>
          <span className="curriculum-course-title"><strong>{course.title}</strong>
            <span className="muted">{topics.length} topics · {courseQuestions} questions · {courseLessons} lessons · {courseSets} practice sets</span></span>
          <span className="status-badge accent">Course</span>
        </summary>
        <ul>{topics.map(topic => {
          const questions = count(item => item.kind === 'question' && item.data.question.topic === topic.id)
          const lessons = count(item => item.kind === 'lesson' && item.data.topic === topic.id)
          const sets = count(item => item.kind === 'set' && item.data.topic === topic.id)
          return <li key={topic.id}>
            <div className="curriculum-topic-copy"><strong>{topic.title}</strong>
              <span className="muted">{questions} questions · {lessons} lessons · {sets} practice sets · order {topic.data.order}</span></div>
            <div className="curriculum-links">
              <Link to={adminHref(`questions?language=${course.id}&topic=${topic.id}`)}>Questions</Link>
              <Link to={adminHref(`lessons?language=${course.id}&topic=${topic.id}`)}>Archived Content</Link>
              <Link to={adminHref(`sets?language=${course.id}&topic=${topic.id}`)}>Sets</Link>
            </div>
          </li>
        })}</ul>
      </details>
    })}</div>
  </section>
}

function ValidationPage({ problems }: { problems: ValidationProblem[] }) {
  const [severity, setSeverity] = useState<'all' | 'error' | 'warning'>('all')
  const visible = problems.filter(problem => severity === 'all' || problem.severity === severity)
  return <section className="card reading-card" aria-labelledby="validation-title">
    <div className="section-title"><h2 id="validation-title">Structural checks</h2>
      <div className="segmented" role="group" aria-label="Filter by severity">
        {(['all', 'error', 'warning'] as const).map(value => <button key={value} type="button" aria-pressed={severity === value} onClick={() => setSeverity(value)}>{value === 'all' ? 'All' : value === 'error' ? 'Errors' : 'Warnings'}</button>)}
      </div>
    </div>
    <p>Schema, references and duplicate checks cannot verify educational correctness. C output questions require controlled C17 review evidence.</p>
    <p className="muted">Content validation issues are separate from student reports and application errors.</p>
    {visible.length ? <div className="studio-table"><table>
      <thead><tr><th scope="col">Severity</th><th scope="col">Affected content</th><th scope="col">Issue</th><th scope="col">What to do</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
      <tbody>{visible.map((problem, index) => <tr key={`${stableKey(problem.row)}/${index}`}>
        <td><span className={`status-badge ${problem.severity === 'error' ? 'bad' : 'warn'}`}>{problem.severity}</span></td>
        <th scope="row">{problem.row.kind} · {problem.row.content_id}<small>version {problem.row.version}</small></th>
        <td>{problem.message}</td><td>{problem.friendly.text}</td>
        <td><span className="status-badge">{problem.row.state}</span></td>
        <td><Link className="text-link" to={problem.row.kind === 'question'
          ? adminHref(`questions/edit/${encodeURIComponent(problem.row.content_id)}`)
          : adminHref(studioSectionFor(problem.row.kind))}>Open editor</Link></td>
      </tr>)}</tbody>
    </table></div> : <div className="studio-empty-inline"><p>{problems.length ? 'No issues match this filter.' : 'No structural failures in the current working versions.'}</p></div>}
  </section>
}

function ReportsPage({ owner, reports, busy, mutate }: {
  owner: string; reports: Remote['reports']; busy: boolean; mutate: Mutate
}) {
  const [filter, setFilter] = useState<'all' | 'open' | 'resolved'>('all')
  const [query, setQuery] = useState('')
  const visible = reports.filter(report => (filter === 'all' || (filter === 'open' ? !report.resolved_at : Boolean(report.resolved_at))) &&
    `${report.question_id} ${report.category} ${report.detail ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
  return <section className="card reading-card" aria-labelledby="reports-title">
    <div className="section-title"><h2 id="reports-title">Student question reports</h2><span className="status-badge accent">{reports.filter(report => !report.resolved_at).length} open</span></div>
    <div className="studio-filters">
      <label>Search reports<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <label>Status<select value={filter} onChange={event => setFilter(event.target.value as typeof filter)}>
        <option value="all">All reports</option><option value="open">Open</option><option value="resolved">Resolved</option>
      </select></label>
    </div>
    {visible.length ? <div className="roadmap">{visible.map(item => <article className="card reading-card report-card" key={item.id}>
      <div className="between"><h3>{item.question_id} · v{item.question_version}</h3>
        <span className={`status-badge ${item.resolved_at ? 'ok' : 'warn'}`}>{item.resolved_at ? 'Resolved' : 'Open'}</span></div>
      <p><strong>{item.category}</strong>{item.detail && `: ${item.detail}`}</p>
      <small>Received {new Date(item.created_at).toLocaleString()}</small>
      {!item.resolved_at && <button className="button secondary" disabled={busy}
        onClick={() => void mutate(() => resolveReport(owner, item.id), 'Report resolved.')}>Resolve report</button>}
    </article>)}</div> : <div className="studio-empty-inline"><p>{reports.length ? 'No reports match this filter.' : 'No question reports have been received.'}</p></div>}
  </section>
}

function AuditPage({ audit }: { audit: Remote['audit'] }) {
  const [query, setQuery] = useState('')
  const [operation, setOperation] = useState('')
  const operations = [...new Set(audit.map(entry => entry.operation))].sort()
  const visible = audit.filter(entry => (!operation || entry.operation === operation) &&
    `${entry.kind} ${entry.content_id} ${entry.operation} ${entry.actor_id ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
  return <section className="card reading-card" aria-labelledby="audit-heading">
    <h2 id="audit-heading">Publication audit log</h2>
    <p>Every create, edit, import, publish, archive and restore is recorded with its actor and affected version. Records cannot be edited from Studio.</p>
    <div className="studio-filters">
      <label>Search audit log<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
      <label>Action<select value={operation} onChange={event => setOperation(event.target.value)}>
        <option value="">All actions</option>{operations.map(value => <option key={value}>{value}</option>)}
      </select></label>
    </div>
    {visible.length ? <div className="studio-table"><table>
      <thead><tr><th scope="col">When</th><th scope="col">Actor</th><th scope="col">Action</th><th scope="col">Content</th><th scope="col">Version</th></tr></thead>
      <tbody>{visible.map(entry => <tr key={entry.id}>
        <td>{new Date(entry.at).toLocaleString()}</td>
        <td>{entry.actor_id ? `${entry.actor_id.slice(0, 8)}…` : 'system'}</td>
        <td><span className="status-badge">{entry.operation}</span></td><th scope="row">{entry.kind} · {entry.content_id}</th><td>{entry.version}</td>
      </tr>)}</tbody>
    </table></div> : <div className="studio-empty-inline"><p>{audit.length ? 'No audit records match this filter.' : 'No audit records yet.'}</p></div>}
  </section>
}

function ContentList({ owner, scope, kinds, library, rows, catalog, published, busy, mutate, dirty, onDirty, compact, onCompact }: {
  owner: string; scope: string; kinds: ContentKind[]; library: Catalog; rows: StudioRow[]; catalog: Catalog; published: Catalog; busy: boolean
  mutate: Mutate; dirty: boolean; onDirty: (dirty: boolean) => void; compact: boolean; onCompact: (value: boolean) => void
}) {
  const history = kinds.length === 0
  const navigate = useNavigate()
  const location = useLocation()
  const route = useParams()
  const quizzes = kinds.includes('quiz')
  const courses = kinds.includes('language')
  const schedules = kinds.includes('daily')
  const managed = courses || schedules
  const emptyLabel = !history && kinds.length === 1
    ? ({ question: 'questions', quiz: 'quizzes', daily: 'daily quizzes', set: 'practice sets', lesson: 'lessons',
        topic: 'topics', course: 'courses', language: 'languages', settings: 'settings' } as Record<ContentKind, string>)[kinds[0]]
    : 'content'
  const [search] = useSearchParams()
  const quizEditor = quizzes && (route.action === 'new' || route.action === 'edit' || search.get('new') === 'quiz')
  const newQuiz = quizEditor && route.action !== 'edit'
  const [query, setQuery] = useState(search.get('id') ?? '')
  const [filter, setFilter] = useState({ language: search.get('language') ?? '', topic: search.get('topic') ?? '', difficulty: '', type: '', state: search.get('state') ?? '' })
  const [page, setPage] = useState(0)
  const [selected, setSelected] = useState('')
  const [newKind, setNewKind] = useState<ContentKind>()
  const [duplicate, setDuplicate] = useState<Document>()
  const [note, setNote] = useState('')
  const [confirm, setConfirm] = useState<'publish' | 'archive' | 'restore'>()
  const [chosen, setChosen] = useState<Set<string>>(new Set())
  const heading = useRef<HTMLHeadingElement>(null)
  const firstFocus = useRef(true)
  useEffect(() => {
    const value = search.get('new')
    if (!quizzes && value && kinds.includes(value as ContentKind)) {
      setSelected(''); setNewKind(value as ContentKind); setDuplicate(undefined); setNote('')
    }
  }, [search, kinds, quizzes])
  useEffect(() => {
    // Do not steal focus on the initial route render; move it only when the editor target changes.
    if (firstFocus.current) { firstFocus.current = false; return }
    heading.current?.focus()
  }, [newKind, selected, route.action, route.id])
  const items = [
    ...rows.filter(row => history || kinds.includes(row.kind)).flatMap(row => {
      const doc = decodeStudioRow(row)
      return doc ? [{ doc, row, key: stableKey(row) }] : []
    }),
    ...library.filter(doc => kinds.includes(doc.kind)).map(doc => ({ doc, key: identity(doc), row: undefined as StudioRow | undefined })),
  ]
  const visible = items.filter(({ doc, row }) => {
    if (filter.state && (row?.state ?? 'published') !== filter.state) return false
    const q = doc.kind === 'question' ? doc.data.question : undefined
    const language = documentLanguage(doc)
    const topic = documentTopic(doc)
    return (schedules || filter.language === '' || language === filter.language) && (!filter.topic || topic === filter.topic) &&
      (!filter.difficulty || q?.difficulty === filter.difficulty) && (!filter.type || q?.type === filter.type) &&
      `${doc.id} ${doc.title} ${q?.question ?? ''}`.toLowerCase().includes(query.trim().toLowerCase())
  })
  const active = quizEditor
    ? items.find(item => item.doc.id === route.id && (!search.has('version') || String(item.row?.version) === search.get('version')))
    : items.find(item => item.key === selected)
  const chosenItems = items.filter(item => chosen.has(item.key))
  const row = active?.row
  const draftType = newQuiz ? 'quiz' : newKind ?? active?.doc.kind
  const draftKey = active ? `${active.key}/${row?.sequence ?? 0}` : 'new'
  const quizCopy = (location.state as { quizCopy?: Document } | null)?.quizCopy
  const canEdit = canEditVersion(row)
  const pageIndex = Math.min(page, Math.max(0, Math.ceil(visible.length / pageSize) - 1))
  const languageOptions = catalog.filter(item => item.kind === 'language').map(item => ({ id: item.id, title: item.title }))
  const topicOptions = catalog.filter(item => item.kind === 'topic' && (!filter.language || item.data.language === filter.language)).map(item => ({ id: item.id, title: item.title }))
  const showsTopic = kinds.some(kind => ['topic', 'lesson', 'question', 'set', 'quiz'].includes(kind))
  const discard = () => !dirty || window.confirm('Discard unsaved Studio edits?')
  const publishingWorkflow = active?.doc.kind === 'language' || active?.doc.kind === 'daily'
  const blocker = active?.doc.kind === 'language' && !hasCourse(active.doc.id)
    ? 'This course can be drafted and reviewed. Publication requires a registered student course with a verified question bank, practice and grading.'
    : undefined
  const problems = active && publishingWorkflow
    ? validateDocument(active.doc, active.doc.kind === 'daily' ? published : catalog).errors : []
  const publishReason = blocker ?? (dirty ? 'Save your changes before publishing.'
    : row?.state === 'draft' ? 'Validate the saved draft and record a review first.'
    : row?.state === 'validated' ? 'Record a review before publishing.'
    : problems.length ? 'Resolve the publication errors listed below.' : undefined)
  function selectItem(item: (typeof items)[number]) {
    if (selected === item.key || !discard()) return
    if (quizzes) openQuiz(item.doc.id, item.row?.version)
    else { setSelected(item.key); setNewKind(undefined); setDuplicate(undefined); setNote('') }
  }
  function operate(action: string) {
    if (!active || !row || !discard()) return
    void mutate(async () => {
      if (blocker && ['publish', 'restore'].includes(action)) throw new Error(blocker)
      const validation = validateDocument(active.doc, active.doc.kind === 'daily' || ['publish', 'restore'].includes(action) ? published : catalog)
      if (['validate', 'review', 'publish', 'restore'].includes(action) && validation.errors.length) throw new Error(validation.errors.join(' '))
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
    }, active.doc.kind === 'daily' && action === 'publish' ? 'Daily quiz schedule published.'
      : `${action[0].toUpperCase()}${action.slice(1)} recorded.`)
  }
  function openQuiz(id: string, version?: number) {
    navigate(adminHref(`quizzes/edit/${id}${version ? `?version=${version}` : ''}`))
  }
  return <>
    {quizEditor && <Link className="text-link" to={adminHref('quizzes')}>Back to quizzes</Link>}
    {quizEditor && !draftType && <p role="alert">This quiz version could not be found.</p>}
    {!quizEditor && <>
    {courses && <h2>Course and topic management</h2>}
    <div className="studio-filters">
      <label>Search content<input value={query} onChange={event => { setQuery(event.target.value); setPage(0) }} /></label>
      <label>Publication state<select value={filter.state} onChange={event => { setFilter({ ...filter, state: event.target.value }); setPage(0) }}>
        {['', 'draft', 'validated', 'reviewed', 'published', 'archived'].map(value => <option key={value} value={value}>{value || 'All states'}</option>)}
      </select></label>
      {!schedules && languageOptions.length > 1 && <label>Language<select value={filter.language} onChange={event => {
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
    <div className="studio-actions">
      {kinds.map(kind => <button className="button secondary" key={kind} onClick={() => {
        if (!discard()) return
        if (quizzes) navigate(adminHref('quizzes/new'))
        else { setSelected(''); setDuplicate(undefined); setNewKind(kind); setNote('') }
      }}>{kind === 'language' ? 'Create course' : kind === 'daily' ? 'Create daily quiz' : `Add ${kind === 'set' ? 'practice set' : kind}`}</button>)}
      <details className="studio-table-settings"><summary><Settings2 size={15} aria-hidden="true" /> Table settings</summary>
        <label className="density-control"><input type="checkbox" checked={compact} onChange={event => onCompact(event.target.checked)} /> Compact table rows</label>
      </details>
    </div>
    <div className={`studio-table card${compact ? ' is-compact' : ''}${managed ? ' studio-managed-table' : ''}`}><table>
      <thead><tr><th scope="col">Select</th><th scope="col">Content</th><th scope="col" className="studio-version-column">Version</th><th scope="col">State</th>
        {managed && <th scope="col" className="studio-actions-column">Actions</th>}</tr></thead>
      <tbody>{visible.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize).map(item => <tr key={item.key}>
        <td><input type="checkbox" aria-label={`Select ${item.doc.title}, ${item.row ? `version ${item.row.version}` : 'bundled'}`} checked={chosen.has(item.key)}
          onChange={event => setChosen(previous => {
            const next = new Set(previous)
            if (event.target.checked) next.add(item.key); else next.delete(item.key)
            return next
          })} /></td>
        <th scope="row"><button type="button" className="text-link" onClick={() => selectItem(item)}>{item.doc.title}</button>
          <small>{item.doc.id}</small>{item.doc.kind === 'daily' && <small>{item.doc.data.date} · {item.doc.data.timezone}</small>}
          {managed && <button type="button" className="button secondary studio-mobile-manage" onClick={() => selectItem(item)}
            aria-label={`Manage ${item.doc.title}, version ${item.row?.version ?? 1}`}>Manage</button>}</th>
        <td className="studio-version-column">{item.row?.version ?? 1}</td><td>{item.row?.state === 'published' && item.doc.kind === 'daily' ? 'Published schedule'
          : item.doc.kind === 'daily' && item.row?.state === 'draft' ? 'Draft schedule'
          : item.doc.kind === 'daily' && item.row?.state === 'validated' ? 'Schedule validated'
          : item.doc.kind === 'daily' && item.row?.state === 'reviewed' ? 'Ready to publish'
          : item.doc.kind === 'daily' && item.row?.state === 'archived' ? 'Archived schedule'
          : item.row?.state ?? 'Bundled'}</td>
        {managed && <td className="studio-actions-column"><button type="button" className="button secondary" onClick={() => selectItem(item)}
          aria-label={`Manage ${item.doc.title}, version ${item.row?.version ?? 1}`}>
          {item.doc.kind === 'daily'
            ? item.row?.state === 'draft' ? 'Edit schedule'
              : item.row?.state === 'validated' ? 'Review schedule'
              : item.row?.state === 'reviewed' ? 'Review & publish'
              : item.row?.state === 'published' ? 'Manage schedule' : 'Manage'
            : item.row?.state === 'draft' ? 'Edit draft' : item.row && canEditVersion(item.row) ? 'Review' : 'Manage'}
        </button></td>}
      </tr>)}</tbody>
    </table></div>
    {chosenItems.length > 0 && <div className="studio-actions">
      <span role="status">{chosenItems.length} selected</span>
      <button className="button secondary" disabled={busy} onClick={() => {
        const documents = chosenItems.map(item => item.doc)
        download({ version: 1, documents }, 'kidquill-selected.json')
      }}>Export selected</button>
      <button className="button quiet" onClick={() => setChosen(new Set())}>Clear selection</button>
    </div>}
    {!items.length
      ? <p>{schedules ? 'No daily quizzes yet. Create a schedule using an existing published quiz.' : `No ${emptyLabel} yet.`}</p>
      : !visible.length && <p>No content matches your filters.</p>}
    <div className="studio-actions">
      <button className="button secondary" disabled={!pageIndex} onClick={() => setPage(pageIndex - 1)}>Previous page</button>
      <span role="status">{visible.length} results · Page {pageIndex + 1} of {Math.max(1, Math.ceil(visible.length / pageSize))}</span>
      <button className="button secondary" disabled={(pageIndex + 1) * pageSize >= visible.length} onClick={() => setPage(pageIndex + 1)}>Next page</button>
    </div>
    </>}
    {draftType && <section className="card reading-card" aria-label="Content editor">
      <h2 ref={heading} tabIndex={-1}>{active ? active.doc.title : `New ${draftType === 'language' ? 'course' : draftType === 'daily' ? 'daily quiz' : draftType}`}</h2>
      {row && <p>Version {row.version} · {row.state}{row.published_at && ` · Approved ${new Date(row.published_at).toLocaleDateString()}`}{row.review_note && ` · ${row.review_note}`}</p>}
      {active && !row && active.doc.kind === 'language' && <p>Available in student practice as a bundled course. Studio can publish a metadata version; archiving it keeps the bundled course available.</p>}
      {history && row && <VersionComparison key={stableKey(row)} current={row} versions={rows} />}
      {canEdit ? <StudioEditor key={`${draftType}/${draftKey}/${location.key}`}
        kind={draftType} initial={active?.doc ?? (newQuiz ? quizCopy : duplicate)} lockedId={Boolean(active)} catalog={catalog} published={published} busy={busy} onDirty={onDirty}
        draftScope={scope} draftKey={draftKey}
        save={doc => void mutate(async () => {
          const updated = await changeVersion(owner, row ? 'edit' : 'create', doc, row)
          clearDraft(scope, draftType, draftKey)
          return () => {
            if (quizzes && !row) openQuiz(doc.id, updated.version)
            else { setSelected(stableKey(updated)); setNewKind(undefined); setDuplicate(undefined) }
          }
        }, 'Draft saved.')} /> : active && <StudioPreview doc={active.doc} catalog={catalog} />}
      {active && ['question', 'quiz'].includes(active.doc.kind) && <button className="button secondary" onClick={() => {
        if (!discard()) return
        const copy = { ...active.doc, id: '', title: `${active.doc.title} (copy)` }
        if (quizzes) navigate(adminHref('quizzes/new'), { state: { quizCopy: copy } })
        else { setDuplicate(copy); setSelected(''); setNewKind(active.doc.kind) }
      }}>Duplicate as draft</button>}
      {active && row && <div className="studio-actions">
        {publishingWorkflow && <div className="studio-publication-summary">
          <h3>{active.doc.kind === 'daily' ? 'Review and schedule' : 'Course publication'}</h3>
          {row.state === 'archived' ? <p className="muted">This version is archived. Restore an approved version to publish it again.</p>
            : <ol className="studio-publish-steps" aria-label="Publication progress">
              {['draft', 'validated', 'reviewed', 'published'].map((step, index) => {
                const order = ['draft', 'validated', 'reviewed', 'published']
                const current = order.indexOf(row.state)
                const state = index < current ? 'done' : index === current ? 'current' : 'todo'
                return <li key={step} data-state={state} aria-current={state === 'current' ? 'step' : undefined}>
                  <span aria-hidden="true">{state === 'done' ? '✓' : index + 1}</span>
                  <strong>{step === 'draft' ? 'Draft saved' : step === 'validated' ? 'Validated' : step === 'reviewed' ? 'Reviewed' : 'Published'}</strong>
                </li>
              })}
            </ol>}
          <p className="muted studio-publish-next" role="status">{publishReason ? `Next: ${publishReason}` : 'Ready to publish.'}</p>
          {problems.length > 0 && <ul>{problems.map(problem => <li key={problem}>{friendlyIssue(problem).text}</li>)}</ul>}
        </div>}
        {row.state === 'draft' && <button className="button secondary"
          disabled={busy || (publishingWorkflow && (dirty || problems.length > 0))}
          onClick={() => operate('validate')}>{active.doc.kind === 'daily' ? 'Validate schedule' : publishingWorkflow ? 'Validate course' : 'Mark structurally validated'}</button>}
        {row.state === 'validated' && <><label>Educational review notes<textarea rows={2} value={note} onChange={event => setNote(event.target.value)} /></label>
          <button className="button secondary" disabled={busy || note.trim().length < 12 || (publishingWorkflow && (dirty || problems.length > 0))}
            onClick={() => operate('review')}>{publishingWorkflow ? 'Submit review' : 'Record review'}</button></>}
        {(row.state === 'reviewed' || (publishingWorkflow && canEditVersion(row))) &&
          <button className="button primary" disabled={busy || (publishingWorkflow && Boolean(publishReason))} onClick={() => setConfirm('publish')}>
            {active.doc.kind === 'daily' ? 'Publish schedule' : publishingWorkflow ? 'Publish course' : 'Publish to learners'}
          </button>}
        {row.state !== 'archived' && <button className="button secondary" disabled={busy} onClick={() => setConfirm('archive')}>Archive version</button>}
        {row.state === 'archived' && row.published_at && <button className="button secondary" disabled={busy || Boolean(blocker) || problems.length > 0} onClick={() => setConfirm('restore')}>Restore approved version</button>}
        {['published', 'archived'].includes(row.state) && <button className="button secondary" disabled={busy} onClick={() => void mutate(async () => {
          const version = await changeVersion(owner, 'create', active.doc)
          return () => {
            if (quizzes) openQuiz(active.doc.id, version.version)
            else setSelected(stableKey(version))
          }
        }, 'Working version opened.')}>Create new working version</button>}
      </div>}
    </section>}
    {confirm && <Modal title={confirm === 'publish' ? 'Publish this version to learners?' : `${confirm === 'archive' ? 'Archive' : 'Restore'} this version?`}
      close={() => setConfirm(undefined)}>
      <p>{confirm === 'publish'
        ? active?.doc.kind === 'daily' ? `Students can start this daily assignment on ${active.doc.data.date} in ${active.doc.data.timezone}. The linked quiz remains available in the regular library.`
          : 'This creates an immutable published version. Learners see it on their next catalogue refresh; drafts never reach them. Historical attempts stay on their original version.'
        : 'Historical versions and attempts are retained. Published student content changes on the next catalogue refresh.'}</p>
      <div className="studio-actions"><button className="button secondary" onClick={() => setConfirm(undefined)}>Cancel</button>
        <button className="button primary" disabled={busy} onClick={() => operate(confirm)}>Confirm {confirm}</button></div>
    </Modal>}
  </>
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

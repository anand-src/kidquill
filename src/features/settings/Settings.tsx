import { useState } from 'react'
import { Download, Monitor, Moon, Sun, Trash2, Upload } from 'lucide-react'
import { Modal } from '../../components/ui'
import { defaults, useSettings } from '../../stores/settings'
import { play } from '../../services/audio'
import { exportLearning, restoreLearning, validateBackup } from '../../services/backup'
import { replaceLearning } from '../../services/database'
import { useWorkspace, workspaceScope } from '../../services/database/workspace'

export default function Settings() {
  const { preferences, update, warning } = useSettings()
  const scope = useWorkspace(s => s.scope)
  const [action, setAction] = useState<'import' | 'reset'>()
  const [backup, setBackup] = useState<Awaited<ReturnType<typeof validateBackup>>>()
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  async function download() {
    setBusy(true); setError(''); setStatus('')
    try {
      const snapshot = await exportLearning()
      if (workspaceScope() !== scope) return
      const url = URL.createObjectURL(new Blob([snapshot], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'kidquill-backup.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setStatus('Backup exported.')
    } catch { setError('Could not export progress.') }
    finally { setBusy(false) }
  }
  async function prepare(file: File) {
    setBusy(true); setError(''); setStatus('')
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error('File exceeds the 10 MB limit.')
      setBackup(await validateBackup(await file.text()))
      setAction('import')
    } catch { setError('This backup is invalid or incompatible. Your data was preserved.') }
    finally { setBusy(false) }
  }
  async function confirm() {
    setBusy(true); setError(''); setStatus('')
    try {
      if (action === 'import' && backup) { await restoreLearning(backup); setStatus('Backup restored.') }
      if (action === 'reset') {
        await replaceLearning({ sessions: [], bookmarks: [] })
        if (!workspaceScope()) update(defaults)
        setStatus('Learning data and preferences reset.')
      }
    } catch { setError('Could not update learning data.') }
    finally { setAction(undefined); setBackup(undefined); setBusy(false) }
  }
  return <div className="page-enter settings-page">
    <header className="page-heading"><span className="eyebrow accent-text">WORKSPACE PREFERENCES</span><h1>Settings</h1><p>Make Kidquill feel right for you.</p></header>
    <section className="card settings-card"><h2>Appearance</h2><p>Choose a theme or match your device.</p>
      <div className="segmented" role="group" aria-label="Appearance">
        {([{ label: 'Light', value: 'light', icon: Sun }, { label: 'Dark', value: 'dark', icon: Moon }, { label: 'System', value: 'system', icon: Monitor }] as const)
          .map(({ label, value, icon: Icon }) => <button key={value} aria-pressed={preferences.theme === value} onClick={() => { update({ theme: value }); play('click') }}><Icon size={17} /> {label}</button>)}
      </div>
      <div className="theme-preview" aria-hidden="true">
        <div className="theme-preview-card">
          <span className="theme-preview-mark">Kq</span>
          <div><strong>{preferences.theme === 'system' ? 'System theme' : `${preferences.theme[0].toUpperCase()}${preferences.theme.slice(1)} theme`}</strong>
            <small>{preferences.theme === 'system' ? 'Matches your device' : 'Saved on this device'}</small></div>
          <span className="button primary theme-preview-button">Start</span>
        </div>
      </div>
    </section>
    <section className="card settings-card"><h2>Sound & motion</h2><p>Adjust the feedback you hear and see.</p>
      <label className="settings-row sound-row"><span>Sound effects</span><input type="checkbox" checked={preferences.sound} onChange={e => { update({ sound: e.target.checked }); play('click') }} /></label>
      <label className="settings-row volume-row"><span>Sound volume <output>{Math.round(preferences.volume * 100)}%</output></span><input aria-label="Sound volume" type="range" min="0" max="100" value={Math.round(preferences.volume * 100)} onChange={e => update({ volume: Number(e.target.value) / 100 })} /></label>
      <label className="settings-row"><span>Animation preference</span><select value={preferences.motion} onChange={e => { update({ motion: e.target.value as typeof preferences.motion }); play('click') }}><option value="system">Follow system</option><option value="full">Full animations</option><option value="reduced">Reduced motion</option></select></label>
    </section>
    <section className="card settings-card"><h2>Learning data</h2><p>{scope ? 'Export the account data available on this device. Switch to guest mode to restore or reset a local backup.' : 'Your progress is stored in this browser. Export a copy before changing devices or clearing browser data.'}</p>
      <div className="data-buttons">
        <button className="button secondary" disabled={busy} onClick={() => { play('click'); void download() }}><Download size={17} /> Export backup</button>
        {!scope && <>
          <label className="button secondary upload-button"><Upload size={17} /> Import backup<input aria-label="Import backup" type="file" accept=".json,application/json" disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void prepare(file) }} /></label>
          <button className="button danger" disabled={busy} onClick={() => { play('click'); setAction('reset') }}><Trash2 size={17} /> Reset data</button>
        </>}
      </div>
    </section>
    <section className="card settings-card"><h2>Privacy</h2>
      <p>Guest progress stays in this browser. If you sign in, records created while signed in sync to the configured Kidquill Supabase project. Kidquill has no advertising trackers and makes no AI requests. Export a backup before clearing browser data, and delete your account from Account to remove cloud history.</p>
    </section>
    {status && <p role="status">{status}</p>}
    {error && <p role="alert" className="error-text">{error}</p>}
    {warning && <p role="alert">Browser storage is unavailable. Preferences may not persist.</p>}
    {action && <Modal title={action === 'reset' ? 'Reset learning data?' : 'Restore this backup?'} close={() => { if (!busy) setAction(undefined) }}>
      <p>{action === 'reset' ? 'This permanently clears all sessions, saved questions, and preferences on this browser.' : `This replaces your current learning data and preferences with ${backup?.sessions.length} sessions and ${backup?.bookmarks.length} saved questions from the backup.`}</p>
      <div className="dialog-actions"><button className="button secondary" disabled={busy} onClick={() => setAction(undefined)}>Cancel</button><button className={`button ${action === 'reset' ? 'danger' : 'primary'}`} disabled={busy} onClick={() => void confirm()}>{busy ? 'Working…' : action === 'reset' ? 'Reset learning data' : 'Restore backup'}</button></div>
    </Modal>}
  </div>
}

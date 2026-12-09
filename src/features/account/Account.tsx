import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Cloud, UserRound } from 'lucide-react'
import { Modal } from '../../components/ui'
import { googleEnabled } from '../../services/cloud/config'
import { friendlyAuthError, type AuthErrorLike } from '../auth/errors'
import { deleteAccount, emailAction, googleSignIn, initializeCloud, retrySync, signOut, updatePassword, useAccount, type EmailMode } from '../../services/cloud/account'
import { db, readAdaptiveRecords, readLearning, workspaceDatabase } from '../../services/database'
import { evidenceEnabled } from '../../services/database/evidence'
import { stageGuestLearning } from '../../services/cloud/replica'
import { workspaceScope } from '../../services/database/workspace'

const labels = { signin: 'Sign in', signup: 'Create account', recover: 'Send reset link', resend: 'Send confirmation link' }
const syncLabels = { connecting: 'Connecting', syncing: 'Syncing', synced: 'Up to date', offline: 'Offline', retrying: 'Connection needs attention' }

export default function Account() {
  const { ready, user, recovery, notice, sync, verification } = useAccount()
  const [mode, setMode] = useState<EmailMode>('signin')
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [dialog, setDialog] = useState<'transfer' | 'delete' | null>(null)
  const [guestCount, setGuestCount] = useState(0)
  const [confirmation, setConfirmation] = useState('')
  const scope = user?.scope
  useEffect(() => {
    void initializeCloud().catch(() => setError('The account connection could not open. Guest practice is available.'))
  }, [])
  useEffect(() => {
    if (!scope) return
    let active = true
    void Promise.all([readLearning(db), evidenceEnabled ? readAdaptiveRecords(db) : undefined]).then(([guest, evidence]) => {
      if (active) setGuestCount((evidenceEnabled ? guest.sessions.length + guest.lessons.length : guest.sessions.filter(isHostedPractice).length) +
        guest.bookmarks.filter(bookmark => isHostedBookmark(bookmark.questionId)).length + (evidence?.hints.length ?? 0) + (evidence?.postponements.length ?? 0))
    }).catch(() => {})
    return () => { active = false }
  }, [scope])
  async function perform(action: () => Promise<void>, message: string) {
    if (busy) return
    setError(''); setStatus(''); setBusy(true)
    try { await action() }
    catch (cause) { setError(friendlyAuthError(cause as AuthErrorLike, message)) }
    finally { setBusy(false) }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') ?? '').trim()
    const password = String(form.get('password') ?? '')
    void perform(async () => {
      if (recovery) await updatePassword(password)
      else setStatus(await emailAction(mode, email, password))
    }, recovery ? 'Could not update the password. Try a stronger password or request a new reset link.' :
      mode === 'signin' ? 'Could not sign in. Check your credentials, email verification and connection.' : 'Could not send the request. Check your connection and try again.')
  }
  function transfer() {
    if (!scope || workspaceScope() !== scope) return
    const database = workspaceDatabase(scope)
    void perform(async () => {
      const queued = await stageGuestLearning(database)
      setStatus(queued ? `${queued} ${queued === 1 ? 'record' : 'records'} queued. Your original guest records remain on this device.` : 'There are no new guest records to transfer.')
      setDialog(null)
      retrySync()
    }, 'Could not prepare the transfer. Guest records were not changed.')
  }
  if (!ready) return <p role="status">Opening the account connection. <Link className="text-link" to="/learn">Continue to Learn</Link></p>
  if (!user && verification) return <div className="page-enter account-page">
    <header className="page-heading"><span className="eyebrow accent-text">YOUR WORKSPACE</span><h1>Account</h1></header>
    <VerifyEmail />
  </div>
  return <div className="page-enter account-page">
    <header className="page-heading"><span className="eyebrow accent-text">YOUR WORKSPACE</span><h1>Account</h1><p>Practice as a guest or sign in to keep learning across devices.</p></header>
    {recovery || !user ? <section className="card settings-card">
      <h2>{recovery ? 'Set a new password' : mode === 'recover' ? 'Reset your password' : mode === 'resend' ? 'Resend confirmation' : labels[mode]}</h2>
      <form className="account-form" onSubmit={submit} key={recovery ? 'new' : mode}>
        {!recovery && <label>Email<input type="email" name="email" autoComplete="email" required maxLength={254} /></label>}
        {(recovery || mode === 'signin' || mode === 'signup') && <label>{recovery ? 'New password' : 'Password'}
          <input type="password" name="password" required minLength={mode === 'signin' && !recovery ? undefined : 8} maxLength={128}
            autoComplete={recovery || mode === 'signup' ? 'new-password' : 'current-password'} /></label>}
        <button className="button primary" disabled={busy}>{recovery ? 'Save new password' : labels[mode]}</button>
      </form>
      {!recovery && <div className="account-actions">
        {mode !== 'signin' && <button className="button quiet" disabled={busy} onClick={() => { setError(''); setStatus(''); setMode('signin') }}>Sign in instead</button>}
        {(mode === 'signin' || mode === 'signup') && <button className="button quiet" disabled={busy} onClick={() => { setError(''); setStatus(''); setMode('resend') }}>Resend confirmation</button>}
        {mode === 'signin' && <>
          <button className="button quiet" onClick={() => { setError(''); setMode('signup') }}>Create account</button>
          <button className="button quiet" onClick={() => { setError(''); setMode('recover') }}>Forgot password?</button>
          {googleEnabled && <button className="button secondary" disabled={busy} onClick={() => void perform(googleSignIn, 'Google sign-in could not start. You can still use email or practice as a guest.')}>Continue with Google</button>}
        </>}
      </div>}
      <Link className="text-link" to="/learn">Continue learning</Link>
    </section> : <>
      <section className="card settings-card">
        <h2 className="account-heading"><UserRound size={20} aria-hidden="true" /> Signed in</h2>
        <p className="account-identity">{user.email ?? 'Kidquill account'}</p>
        <p role="status"><Cloud size={17} aria-hidden="true" /> {sync ? syncLabels[sync.status] : 'Connecting'}
          {sync?.pending ? ` · ${sync.pending} pending` : ''}{sync?.last ? ` · Last synced ${new Date(sync.last).toLocaleString()}` : ''}</p>
        {sync?.conflicts ? <p role="status">The cloud copy was kept for {sync.conflicts} conflicting records. Guest records were not changed.</p> : null}
        <div className="account-actions"><button className="button secondary" onClick={retrySync}>Sync now</button>
          <button className="button quiet" disabled={busy} onClick={() => void perform(signOut, 'Could not complete sign-out. Reload Kidquill before continuing.')}>Sign out</button></div>
      </section>
      {guestCount > 0 && <section className="card settings-card"><h2>Transfer guest progress</h2>
        <p>This device has {guestCount} {guestCount === 1 ? 'transferable guest record' : 'transferable guest records'}. Copy only your own activity. Existing accepted answers are preserved.</p>
        <button className="button secondary" disabled={busy} onClick={() => setDialog('transfer')}>Review transfer</button>
      </section>}
      <section className="card settings-card"><h2>Account data</h2>
        <p>Export your copy from Settings before deleting your account. Deletion removes cloud history and requires an internet connection.</p>
        <div className="account-actions"><Link className="button secondary" to="/settings">Open backup settings</Link>
          <button className="button danger" disabled={busy} onClick={() => { setConfirmation(''); setDialog('delete') }}>Delete account</button></div>
      </section>
    </>}
    {(status || notice) && <p role="status">{status || notice}</p>}
    {error && <p role="alert" className="error-text">{error}</p>}
    {dialog && <Modal title={dialog === 'transfer' ? 'Copy guest progress?' : 'Permanently delete your account?'} close={() => { if (!busy) setDialog(null) }}>
      {dialog === 'transfer' ? <p>Only transfer records you created. The account copy will sync when online and the original guest records will stay here.</p> :
        <label className="account-form">Type DELETE to confirm<input value={confirmation} autoComplete="off" onChange={e => setConfirmation(e.target.value)} /></label>}
      {error && <p role="alert" className="error-text">{error}</p>}
      <div className="dialog-actions"><button className="button secondary" disabled={busy} onClick={() => setDialog(null)}>Cancel</button>
        {dialog === 'transfer' ? <button className="button primary" disabled={busy} onClick={transfer}>Copy my progress</button> :
          <button className="button danger" disabled={busy || confirmation !== 'DELETE'} onClick={() => void perform(deleteAccount, 'Deletion was not confirmed. Check the connection and try again.')}>Confirm deletion</button>}</div>
    </Modal>}
  </div>
}
import { isHostedBookmark, isHostedPractice } from '../../data/curriculum'
import VerifyEmail from '../auth/VerifyEmail'
